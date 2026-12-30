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
  if (request === 'react') {
    class MockComponent {
      props: unknown;
      state: unknown;
      constructor(props: unknown) {
        this.props = props;
      }
      setState(next: unknown) {
        this.state = { ...(this.state as Record<string, unknown>), ...(next as Record<string, unknown>) };
      }
    }
    return {
      __esModule: true,
      default: { Component: MockComponent },
      Component: MockComponent,
      createContext: () => ({ Provider: 'Provider' }),
      useContext: () => null,
      useState: (init: unknown) => [init, () => {}],
      useEffect: () => {},
      useRef: (init: unknown) => ({ current: init }),
    };
  }
  if (request === 'react-native') {
    return {
      Platform: { OS: 'ios' },
      StyleSheet: { create: (s: unknown) => s },
      View: 'View',
      Text: 'Text',
      Image: 'Image',
      TouchableOpacity: 'TouchableOpacity',
    };
  }
  if (request === 'react-native-safe-area-context') {
    return { SafeAreaView: 'SafeAreaView' };
  }
  if (request === '@expo/vector-icons') {
    return { Ionicons: 'Ionicons' };
  }
  if (request === '../../assets/autocare-logo.png') {
    return 1;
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
  ok: (value: unknown, msg?: string) => void;
};

const {
  resolveAppEnv,
  resolveApiBaseUrl,
  resolveWebBaseUrl,
  isPrivateOrLoopbackHost,
  isTrustedApiUrl,
} = require('../src/constants/config') as typeof import('../src/constants/config');
const {
  createApiClient,
  buildApiUrl,
  sanitizeDiagnosticMessage,
} = require('../src/services/apiClient') as typeof import('../src/services/apiClient');
const { decodeJwtExpiry, isJwtExpired } = require('../src/services/auth.service') as typeof import('../src/services/auth.service');
const { createSessionEpochGuard } = require('../src/context/AuthContext') as typeof import('../src/context/AuthContext');
const { parseServiceImportQrPayload } = require('../src/utils/qr') as typeof import('../src/utils/qr');
const { AppErrorBoundary } = require('../src/components/AppErrorBoundary') as typeof import('../src/components/AppErrorBoundary');
const { ApiError } = require('../src/types/api.types') as typeof import('../src/types/api.types');

const readFile = (rel: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');

let passed = 0;
let failed = 0;

async function runTest(name: string, fn: () => Promise<void> | void) {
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
    'Batch F: Production API and Web URLs enforce HTTPS and fail fast when missing, placeholder, HTTP, or private/loopback',
    () => {
      assert.strictEqual(resolveAppEnv('production'), 'production');
      assert.strictEqual(resolveAppEnv('preview'), 'preview');
      assert.strictEqual(resolveAppEnv('development'), 'development');

      // Missing production URLs
      const missingApi = resolveApiBaseUrl('', { appEnv: 'production', allowDevFallback: false });
      assert.strictEqual(missingApi.configured, false);
      assert.strictEqual(missingApi.url, '');
      assert.ok(missingApi.error);

      const missingWeb = resolveWebBaseUrl('', { appEnv: 'production' });
      assert.strictEqual(missingWeb.configured, false);
      assert.ok(missingWeb.error);

      // Plaintext HTTP rejected in production
      const httpApi = resolveApiBaseUrl('http://api.autocare-prod.example', {
        appEnv: 'production',
        allowDevFallback: false,
      });
      assert.strictEqual(httpApi.configured, false);
      assert.ok(httpApi.error?.includes('HTTPS'));

      const httpWeb = resolveWebBaseUrl('http://app.autocare-prod.example', {
        appEnv: 'production',
      });
      assert.strictEqual(httpWeb.configured, false);

      // Private LAN & loopback addresses rejected in production even over HTTPS
      for (const badHost of [
        'https://localhost:5000',
        'https://127.0.0.1:5000',
        'https://192.168.1.9:5000',
        'https://10.0.2.2:5000',
        'https://172.20.10.3:5000',
      ]) {
        const res = resolveApiBaseUrl(badHost, {
          appEnv: 'production',
          allowDevFallback: false,
        });
        assert.strictEqual(res.configured, false, `Must reject ${badHost} in production`);
      }
      assert.strictEqual(isPrivateOrLoopbackHost('192.168.1.9'), true);
      assert.strictEqual(isPrivateOrLoopbackHost('172.16.0.1'), true);
      assert.strictEqual(isPrivateOrLoopbackHost('172.32.0.1'), false);

      // Valid HTTPS production URL accepted and /api stripped cleanly
      const validProdApi = resolveApiBaseUrl('https://api.autocare.example/api/', {
        appEnv: 'production',
        allowDevFallback: false,
      });
      assert.strictEqual(validProdApi.configured, true);
      assert.strictEqual(validProdApi.url, 'https://api.autocare.example');
      assert.strictEqual(
        buildApiUrl(validProdApi.url, '/api/vehicles'),
        'https://api.autocare.example/api/vehicles'
      );
    }
  );

  await runTest(
    'Batch F: Embedded URL credentials, query strings, fragments, and invalid schemes are rejected in all environments',
    () => {
      for (const badUrl of [
        'https://user:pass@api.autocare.example',
        'http://admin@192.168.1.9:5000',
        'https://api.autocare.example?token=abc',
        'https://api.autocare.example#section',
        'javascript:alert(1)',
        'ftp://api.autocare.example',
        'https://YOUR_API_ORIGIN',
      ]) {
        const res = resolveApiBaseUrl(badUrl, {
          appEnv: 'development',
          allowDevFallback: false,
        });
        assert.strictEqual(res.configured, false, `Must reject malformed/unsafe URL: ${badUrl}`);
      }

      // Local development HTTP LAN origins remain supported
      const devApi = resolveApiBaseUrl('http://192.168.1.9:5000/', {
        appEnv: 'development',
      });
      assert.strictEqual(devApi.configured, true);
      assert.strictEqual(devApi.url, 'http://192.168.1.9:5000');

      const devWeb = resolveWebBaseUrl('http://192.168.1.9:5173/', {
        appEnv: 'development',
      });
      assert.strictEqual(devWeb.configured, true);
      assert.strictEqual(devWeb.url, 'http://192.168.1.9:5173');
    }
  );

  await runTest(
    'Batch C & F: apiClient blocks Bearer credential transmission to untrusted external origins and supports AbortSignal cancellation',
    async () => {
      assert.strictEqual(
        isTrustedApiUrl('https://api.autocare.example/api/vehicles', 'https://api.autocare.example'),
        true
      );
      assert.strictEqual(
        isTrustedApiUrl('https://evil.example/api/vehicles', 'https://api.autocare.example'),
        false
      );
      assert.strictEqual(
        isTrustedApiUrl('http://api.autocare.example/api/vehicles', 'https://api.autocare.example'),
        false
      );

      let fetchCalled = false;
      const client = createApiClient({
        getBaseUrl: () => ({ url: 'https://api.autocare.example', configured: true }),
        getAccessToken: async () => 'secret-jwt-token',
        fetchFn: (async () => {
          fetchCalled = true;
          throw new Error('Should not have reached fetch');
        }) as unknown as typeof fetch,
      });

      let originErr: unknown = null;
      try {
        await client.get('https://evil.example/steal');
      } catch (err) {
        originErr = err;
      }
      assert.ok(originErr instanceof ApiError);
      assert.strictEqual((originErr as InstanceType<typeof ApiError>).code, 'CONFIG');
      assert.strictEqual(fetchCalled, false, 'Untrusted origin request must be blocked before fetch');

      // Caller AbortSignal cancellation test
      const abortController = new AbortController();
      abortController.abort();
      let cancelErr: unknown = null;
      try {
        await client.get('/api/vehicles', { signal: abortController.signal });
      } catch (err) {
        cancelErr = err;
      }
      assert.ok(cancelErr instanceof ApiError);
      assert.strictEqual((cancelErr as InstanceType<typeof ApiError>).code, 'NETWORK');
    }
  );

  await runTest(
    'Batch B: Concurrent 401 responses trigger global session invalidation once and malformed/expired JWTs are rejected',
    async () => {
      let unauthorizedInvocations = 0;
      let clearCalls = 0;
      const client = createApiClient({
        getBaseUrl: () => ({ url: 'http://localhost:5000', configured: true }),
        getAccessToken: async () => 'expired-or-revoked-token',
        clearStoredAuth: async () => {
          clearCalls += 1;
        },
        fetchFn: (async () => ({
          ok: false,
          status: 401,
          headers: { get: () => 'application/json' },
          text: async () => JSON.stringify({ success: false, message: 'Token expired' }),
        })) as unknown as typeof fetch,
      });
      client.setUnauthorizedHandler(() => {
        unauthorizedInvocations += 1;
      });

      const results = await Promise.allSettled([
        client.get('/api/vehicles'),
        client.get('/api/notifications'),
        client.get('/api/expenses'),
      ]);
      assert.strictEqual(results.every((r) => r.status === 'rejected'), true);
      assert.strictEqual(unauthorizedInvocations, 1, 'Global 401 handler must fire once across concurrent 401s');
      assert.strictEqual(clearCalls, 1);

      // Malformed JWTs safely return null expiry instead of crashing
      assert.strictEqual(decodeJwtExpiry('not-a-jwt').expMs, null);
      assert.strictEqual(decodeJwtExpiry('a.!!!invalid-b64!!!.c').expMs, null);
      assert.strictEqual(isJwtExpired('not-a-jwt'), false);

      // Expired JWT detected cleanly (base64url of {"exp":1000})
      const pastExpPayload = 'eyJleHAiOjEwMDB9';
      assert.strictEqual(isJwtExpired(`hdr.${pastExpPayload}.sig`, Date.now()), true);
    }
  );

  await runTest(
    'Batch B: Session epoch guard discards late in-flight async responses after logout or account switch',
    () => {
      const guard = createSessionEpochGuard();
      const requestEpoch = guard.current();
      assert.strictEqual(guard.isCurrent(requestEpoch), true);

      // Simulate logout occurring while profile update / verify request is still in flight
      guard.advance();
      assert.strictEqual(
        guard.isCurrent(requestEpoch),
        false,
        'Late response from pre-logout epoch must be discarded'
      );

      // Simulate new account login
      const nextAccountEpoch = guard.advance();
      assert.strictEqual(guard.isCurrent(nextAccountEpoch), true);
      assert.strictEqual(guard.isCurrent(requestEpoch), false);
    }
  );

  await runTest(
    'Batch D & H: sanitizeDiagnosticMessage & AppErrorBoundary redact JWTs, Bearer headers, 64-hex tokens, and passwords',
    () => {
      const hex64 = 'a1b2c3d4'.repeat(8);
      const dirty = new Error(
        `Request failed with Bearer secretToken123 eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NSJ9.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c token=${hex64} password=MySecret99!`
      );
      const clean = sanitizeDiagnosticMessage(dirty);
      assert.ok(!clean.includes('secretToken123'), 'Must redact Bearer token');
      assert.ok(!clean.includes('eyJhbGciOiJIUzI1NiJ9'), 'Must redact JWT');
      assert.ok(!clean.includes(hex64), 'Must redact 64-hex share/import token');
      assert.ok(!clean.includes('MySecret99!'), 'Must redact password');

      const boundaryState = AppErrorBoundary.getDerivedStateFromError(dirty);
      assert.strictEqual(boundaryState.hasError, true);
      assert.ok(boundaryState.sanitizedSummary && !boundaryState.sanitizedSummary.includes('MySecret99!'));
    }
  );

  await runTest(
    'Batch E & K: Deep-link / QR parser strictly rejects unsafe schemes and arbitrary URLs while preserving valid formats',
    () => {
      const validToken = '0123456789abcdef'.repeat(4);
      for (const unsafe of [
        'javascript:alert(1)',
        'data:text/html,<script>alert(1)</script>',
        'file:///etc/passwd',
        `https://evil.example/phish?x=${validToken}`,
        `autocare360://admin/delete?token=${validToken}`,
        'x'.repeat(600),
      ]) {
        const res = parseServiceImportQrPayload(unsafe);
        assert.strictEqual(res.valid, false, `Must reject unsafe QR/deep-link: ${unsafe.slice(0, 40)}`);
      }

      const validCustom = parseServiceImportQrPayload(`autocare360://service-import/${validToken}`);
      assert.strictEqual(validCustom.valid, true);
      const validWeb = parseServiceImportQrPayload(
        `https://app.autocare.example/service-history?importToken=${validToken}`
      );
      assert.strictEqual(validWeb.valid, true);
    }
  );

  await runTest(
    'Batch E, H & J: Protected viewer clears stale state on error, DocumentPreviewModal cleans up cache files, and eas.json separates profiles cleanly',
    () => {
      const viewerSrc = readFile('src/screens/ProtectedPassportViewerScreen.tsx');
      assert.ok(
        viewerSrc.includes('setLiveSession(null)') &&
          viewerSrc.includes('setPreviewVehicle(null)') &&
          viewerSrc.includes('setPreviewDocuments([])'),
        'ProtectedPassportViewerScreen must clear cached private data on token change or denial'
      );

      const docModalSrc = readFile('src/components/DocumentPreviewModal.tsx');
      assert.ok(
        docModalSrc.includes('cleanupDownloadedFile') &&
          docModalSrc.includes('file.delete()') &&
          docModalSrc.includes('isTrustedApiUrl'),
        'DocumentPreviewModal must clean up cached private files and verify trusted API origin'
      );

      const appSrc = readFile('App.tsx');
      assert.ok(appSrc.includes('<AppErrorBoundary>'), 'App.tsx must wrap root navigator in AppErrorBoundary');

      const easJson = JSON.parse(readFile('eas.json')) as {
        build: Record<string, { env?: Record<string, string>; android?: { buildType?: string } }>;
      };
      assert.strictEqual(easJson.build.development.env?.EXPO_PUBLIC_APP_ENV, 'development');
      assert.strictEqual(easJson.build.preview.env?.EXPO_PUBLIC_APP_ENV, 'preview');
      assert.strictEqual(easJson.build.preview.android?.buildType, 'apk');
      assert.strictEqual(easJson.build.production.env?.EXPO_PUBLIC_APP_ENV, 'production');
      assert.strictEqual(easJson.build.production.android?.buildType, 'app-bundle');
    }
  );

  await runTest(
    'Phase 6.1: Release bundles (__DEV__=false) cannot bypass HTTPS via EXPO_PUBLIC_APP_ENV=development; preview builds reject HTTP/LAN',
    () => {
      const g = globalThis as { __DEV__?: boolean };
      const prevDev = g.__DEV__;
      try {
        g.__DEV__ = false;
        // Attempt to downgrade a compiled release bundle to development must still resolve to production
        assert.strictEqual(resolveAppEnv('development'), 'production');
        const blockedReleaseHttp = resolveApiBaseUrl('http://192.168.1.9:5000', {
          allowDevFallback: false,
        });
        assert.strictEqual(blockedReleaseHttp.configured, false);

        // Preview builds strictly enforce HTTPS and reject private LAN hosts
        assert.strictEqual(resolveAppEnv('preview'), 'preview');
        const previewHttp = resolveApiBaseUrl('http://staging.autocare.example', {
          appEnv: 'preview',
          allowDevFallback: false,
        });
        assert.strictEqual(previewHttp.configured, false);
        const previewLan = resolveWebBaseUrl('https://192.168.1.9:5173', {
          appEnv: 'preview',
        });
        assert.strictEqual(previewLan.configured, false);
        const previewValid = resolveApiBaseUrl('https://staging.autocare.example', {
          appEnv: 'preview',
          allowDevFallback: false,
        });
        assert.strictEqual(previewValid.configured, true);
      } finally {
        if (prevDev === undefined) {
          delete g.__DEV__;
        } else {
          g.__DEV__ = prevDev;
        }
      }

      // Path traversal and embedded creds rejected on isTrustedApiUrl
      assert.strictEqual(
        isTrustedApiUrl('https://api.autocare.example/api/../admin', 'https://api.autocare.example'),
        false
      );
      assert.strictEqual(
        isTrustedApiUrl('https://user:pass@api.autocare.example/api/vehicles', 'https://api.autocare.example'),
        false
      );
    }
  );

  await runTest(
    'Phase 6.1: Stale 401 response from superseded Account A token never invalidates Account B active session',
    async () => {
      let activeToken = 'account-a-token';
      let unauthorizedCount = 0;
      let clearedCount = 0;
      let releaseAccountARequest!: () => void;

      const client = createApiClient({
        getBaseUrl: () => ({ url: 'http://localhost:5000', configured: true }),
        getAccessToken: async () => activeToken,
        clearStoredAuth: async () => {
          clearedCount += 1;
        },
        fetchFn: (async () => {
          await new Promise<void>((resolve) => {
            releaseAccountARequest = resolve;
          });
          return {
            ok: false,
            status: 401,
            headers: { get: () => 'application/json' },
            text: async () => JSON.stringify({ success: false, message: 'Old token expired' }),
          };
        }) as unknown as typeof fetch,
      });

      client.setUnauthorizedHandler(() => {
        unauthorizedCount += 1;
      });

      // Start request with Account A token
      const inflightA = client.get('/api/vehicles');
      // Allow microtask to attach Account A token before switching to Account B
      await Promise.resolve();
      await Promise.resolve();
      activeToken = 'account-b-token';
      releaseAccountARequest();

      let errCaught: unknown = null;
      try {
        await inflightA;
      } catch (e) {
        errCaught = e;
      }
      assert.ok(errCaught instanceof ApiError);
      assert.strictEqual(
        unauthorizedCount,
        0,
        'Late 401 from Account A must NOT log out newly authenticated Account B'
      );
      assert.strictEqual(clearedCount, 0, 'Must NOT wipe Account B storage on stale Account A 401');
    }
  );

  await runTest(
    'Phase 6.1: Out-of-order viewer guard, late document download cleanup, and zero EXPO_PUBLIC_DEV_* references',
    () => {
      const viewerSrc = readFile('src/screens/ProtectedPassportViewerScreen.tsx');
      assert.ok(
        viewerSrc.includes('loadSeqRef') && viewerSrc.includes('if (seq !== loadSeqRef.current) return'),
        'ProtectedPassportViewerScreen must discard out-of-order share token responses'
      );

      const docModalSrc = readFile('src/components/DocumentPreviewModal.tsx');
      assert.ok(
        docModalSrc.includes('downloadSeqRef') &&
          docModalSrc.includes('isMountedRef') &&
          docModalSrc.includes('deleteTempFileSafely(saved)') &&
          docModalSrc.includes('latestTokens?.access_token !== accessToken'),
        'DocumentPreviewModal must delete private temp files if modal closes, unmounts, or user logs out mid-download'
      );

      const envExample = readFile('.env.example');
      assert.ok(!envExample.includes('EXPO_PUBLIC_DEV_'), '.env.example must not list obsolete dev credential vars');
    }
  );

  console.log(`\nPhase 6 Security & Hardening Tests: ${passed} passed, ${failed} failed`);
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
