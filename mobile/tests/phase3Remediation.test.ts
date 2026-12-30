/* eslint-disable @typescript-eslint/no-var-requires */
declare const require: (id: string) => unknown;
declare const process: {
  cwd: () => string;
  env: Record<string, string | undefined>;
  exit: (code: number) => void;
};
process.env.EXPO_PUBLIC_API_BASE_URL = 'http://localhost:5000';
process.env.EXPO_PUBLIC_WEB_BASE_URL = 'http://localhost:5173';
process.env.EXPO_PUBLIC_APP_ENV = 'development';

const fs = require('fs') as {
  readFileSync: (filePath: string, encoding: string) => string;
};
const path = require('path') as {
  resolve: (...segments: string[]) => string;
  join: (...segments: string[]) => string;
};
const Module = require('module') as {
  _load: (request: string, parent: unknown, isMain: boolean) => unknown;
};

const secureStoreMap = new Map<string, string>();
const asyncStoreMap = new Map<string, string>();

const origLoad = Module._load;
Module._load = function patchedLoad(
  request: string,
  parent: unknown,
  isMain: boolean
): unknown {
  if (request === 'react-native') {
    return { Platform: { OS: 'ios' } };
  }
  if (request === '@react-native-async-storage/async-storage') {
    return {
      __esModule: true,
      default: {
        getItem: async (k: string) => asyncStoreMap.get(k) ?? null,
        setItem: async (k: string, v: string) => {
          asyncStoreMap.set(k, v);
        },
        removeItem: async (k: string) => {
          asyncStoreMap.delete(k);
        },
        multiRemove: async (keys: string[]) => {
          for (const k of keys) asyncStoreMap.delete(k);
        },
      },
    };
  }
  if (request === 'expo-secure-store') {
    return {
      isAvailableAsync: async () => true,
      getItemAsync: async (k: string) => secureStoreMap.get(k) ?? null,
      setItemAsync: async (k: string, v: string) => {
        secureStoreMap.set(k, v);
      },
      deleteItemAsync: async (k: string) => {
        secureStoreMap.delete(k);
      },
    };
  }
  return origLoad(request, parent, isMain);
};

const assert = require('assert') as {
  strictEqual: (actual: unknown, expected: unknown, msg?: string) => void;
  deepStrictEqual: (actual: unknown, expected: unknown, msg?: string) => void;
  ok: (value: unknown, msg?: string) => void;
};

const { resolveWebBaseUrl } = require('../src/constants/config') as typeof import('../src/constants/config');
const { resolvePublicShareUrl } = require('../src/services/sharing.service') as typeof import('../src/services/sharing.service');
const {
  createSingleFlightShareSubmitter,
  parseRecordScopeSelection,
  SERVER_ENFORCED_SHARE_PROTECTIONS,
  UNSUPPORTED_SHARE_CONTROLS,
} = require('../src/utils/sharing') as typeof import('../src/utils/sharing');
const { ApiError } = require('../src/types/api.types') as typeof import('../src/types/api.types');

const SCREENS_DIR = path.resolve(process.cwd(), 'src/screens');
const readScreenSource = (filename: string): string =>
  fs.readFileSync(path.join(SCREENS_DIR, filename), 'utf8');

let passed = 0;
let failed = 0;

async function runTest(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    passed++;
    console.log(`PASS: ${name}`);
  } catch (err) {
    failed++;
    console.error(`FAIL: ${name}`, err);
  }
}

async function main() {
  await runTest(
    'BUG-01: resolvePublicShareUrl generates human-readable Web /shared/vehicle/:token URL (not raw JSON API)',
    async () => {
      const token = 'a1b2c3d4'.repeat(8);
      const devRes = resolvePublicShareUrl(token, {
        webBaseUrl: 'http://192.168.1.9:5173/',
        isProduction: false,
      });
      assert.strictEqual(devRes.error, null);
      assert.strictEqual(
        devRes.url,
        `http://192.168.1.9:5173/shared/vehicle/${token}`
      );
      assert.ok(
        !String(devRes.url).includes('/api/share-links/public/'),
        'Must never emit raw backend JSON API URL for external sharing'
      );
    }
  );

  await runTest(
    'BUG-01: resolveWebBaseUrl & resolvePublicShareUrl reject missing, placeholder, invalid, and non-HTTPS production URLs',
    async () => {
      const token = 'f'.repeat(64);

      const missing = resolvePublicShareUrl(token, {
        webBaseUrl: '',
        isProduction: false,
      });
      assert.strictEqual(missing.url, null);
      assert.ok(missing.error && missing.error.includes('EXPO_PUBLIC_WEB_BASE_URL'));

      const placeholder = resolveWebBaseUrl('http://YOUR_LAN_IP:5173', {
        isProduction: false,
      });
      assert.strictEqual(placeholder.configured, false);
      assert.strictEqual(placeholder.url, '');

      const invalid = resolveWebBaseUrl('javascript:alert(1)', {
        isProduction: false,
      });
      assert.strictEqual(invalid.configured, false);

      const httpInProd = resolvePublicShareUrl(token, {
        webBaseUrl: 'http://autocare360.example.com',
        isProduction: true,
      });
      assert.strictEqual(httpInProd.url, null);
      assert.ok(httpInProd.error && httpInProd.error.includes('HTTPS'));

      const httpsInProd = resolvePublicShareUrl(token, {
        webBaseUrl: 'https://autocare360.example.com/',
        isProduction: true,
      });
      assert.strictEqual(httpsInProd.error, null);
      assert.strictEqual(
        httpsInProd.url,
        `https://autocare360.example.com/shared/vehicle/${token}`
      );
    }
  );

  await runTest(
    'BUG-02: unsupported OTP/viewer-name/download controls are declared unavailable and never falsely claimed',
    async () => {
      const ids = UNSUPPORTED_SHARE_CONTROLS.map((c) => c.id);
      assert.deepStrictEqual(ids, [
        'requireViewerName',
        'requireOtp',
        'allowDownload',
      ]);
      assert.ok(SERVER_ENFORCED_SHARE_PROTECTIONS.length >= 3);

      const protectionScreenSrc = readScreenSource('SecureLinkProtectionScreen.tsx');
      assert.ok(
        protectionScreenSrc.includes('UNSUPPORTED_SHARE_CONTROLS'),
        'SecureLinkProtectionScreen must render honest unavailable controls'
      );
      assert.ok(
        !protectionScreenSrc.includes('setRequireOtp'),
        'Unsupported OTP switch setter must not exist'
      );
      assert.ok(
        !protectionScreenSrc.includes('setAllowDownload'),
        'Unsupported Allow Download switch setter must not exist'
      );
    }
  );

  await runTest(
    'BUG-02: parseRecordScopeSelection maps canonical sharing scopes accurately',
    async () => {
      assert.deepStrictEqual(
        parseRecordScopeSelection('Service history & verified documents'),
        { permissionLevel: 'selected', allowedSections: ['services', 'documents'] }
      );
      assert.deepStrictEqual(
        parseRecordScopeSelection('Service history only'),
        { permissionLevel: 'selected', allowedSections: ['services'] }
      );
      assert.deepStrictEqual(
        parseRecordScopeSelection('Verified documents only'),
        { permissionLevel: 'selected', allowedSections: ['documents'] }
      );
      assert.deepStrictEqual(
        parseRecordScopeSelection('Full read-only passport'),
        { permissionLevel: 'full' }
      );
    }
  );

  await runTest(
    'BUG-03: stale Phase F placeholder messages removed from QrReady, SecureSharingHub, and SourcesUpdates',
    async () => {
      for (const file of [
        'QrReadyScreen.tsx',
        'SecureSharingHubScreen.tsx',
        'SourcesUpdatesScreen.tsx',
      ]) {
        const src = readScreenSource(file);
        assert.ok(
          !/phase\s*f/i.test(src),
          `${file} must not contain stale Phase F development text`
        );
      }
      const qrReadySrc = readScreenSource('QrReadyScreen.tsx');
      assert.ok(
        qrReadySrc.includes('toDataURL') && qrReadySrc.includes('Sharing.shareAsync'),
        'QrReadyScreen must support real QR PNG export via installed SVG + File + Sharing APIs'
      );
    }
  );

  await runTest(
    'BUG-04: single-flight submitter blocks rapid duplicate POSTs and warns safely on TIMEOUT without auto-retry',
    async () => {
      const submitter = createSingleFlightShareSubmitter<{ id: string }>();
      let callCount = 0;
      let releaseFirst!: () => void;

      const firstPromise = submitter.submit(
        () =>
          new Promise<{ id: string }>((resolve) => {
            callCount += 1;
            releaseFirst = () => resolve({ id: 'link-1' });
          })
      );

      // Concurrent rapid second tap while first is still in flight
      const secondOutcome = await submitter.submit(async () => {
        callCount += 1;
        return { id: 'link-2' };
      });
      assert.strictEqual(secondOutcome.status, 'skipped_in_flight');
      assert.strictEqual(callCount, 1);

      releaseFirst();
      const firstOutcome = await firstPromise;
      assert.strictEqual(firstOutcome.status, 'created');
      assert.strictEqual(firstOutcome.data?.id, 'link-1');

      // Timeout produces timeout_ambiguous instead of silent retry
      const timeoutOutcome = await submitter.submit(async () => {
        throw new ApiError('Timed out', 'TIMEOUT', 0);
      });
      assert.strictEqual(timeoutOutcome.status, 'timeout_ambiguous');
      assert.strictEqual(submitter.didLastRequestTimeOut(), true);
      assert.ok(
        timeoutOutcome.errorMessage?.includes('Check Secure Sharing Hub')
      );
    }
  );

  await runTest(
    'BUG-04: SecureLinkReadyScreen and QrReadyScreen never auto-POST createShareLink on mount',
    async () => {
      for (const file of ['SecureLinkReadyScreen.tsx', 'QrReadyScreen.tsx']) {
        const src = readScreenSource(file);
        assert.ok(
          !src.includes('createShareLink'),
          `${file} must be a display/manage screen and never auto-POST createShareLink on mount`
        );
      }
    }
  );

  await runTest(
    'BUG-05: all 9 remediated screens use live NotificationBellButton with zero static notificationDot badges',
    async () => {
      const screens = [
        'AddVehicleScreen.tsx',
        'CreateNotificationScreen.tsx',
        'EditProfileScreen.tsx',
        'ItemizedExpenseLedgerScreen.tsx',
        'QrReadyScreen.tsx',
        'SecureLinkProtectionScreen.tsx',
        'SecureLinkReadyScreen.tsx',
        'SecureSharingHubScreen.tsx',
        'TransferVehicleRecordsScreen.tsx',
      ];
      for (const file of screens) {
        const src = readScreenSource(file);
        assert.ok(
          src.includes('NotificationBellButton'),
          `${file} must use shared NotificationBellButton`
        );
        assert.ok(
          !src.includes('styles.notificationDot'),
          `${file} must not render static styles.notificationDot`
        );
      }
    }
  );

  console.log(`\nPhase 3 Remediation Test Summary: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
