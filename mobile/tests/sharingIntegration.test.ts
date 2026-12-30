/* eslint-disable @typescript-eslint/no-var-requires */
declare const require: (id: string) => unknown;
declare const process: {
  env: Record<string, string | undefined>;
  exit: (code: number) => void;
};
process.env.EXPO_PUBLIC_API_BASE_URL = 'http://localhost:5000';

interface RecordedRequest {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | null;
}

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

const { storage } = require('../src/utils/storage') as typeof import('../src/utils/storage');
const { sharingService } = require('../src/services/sharing.service') as typeof import('../src/services/sharing.service');
const {
  buildCreateShareLinkPayload,
  formatAllowedSectionsSummary,
  formatPermissionLevelLabel,
  formatShareAccessId,
  mapShareApiErrorMessage,
  resolveEffectiveShareStatus,
} = require('../src/utils/sharing') as typeof import('../src/utils/sharing');
const { ApiError } = require('../src/types/api.types') as typeof import('../src/types/api.types');

const requests: RecordedRequest[] = [];
let nextResponse: { status: number; body: unknown } = {
  status: 200,
  body: { success: true, data: {} },
};

(globalThis as unknown as { fetch: unknown }).fetch = async (
  url: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string }
) => {
  requests.push({
    url,
    method: (init?.method || 'GET').toUpperCase(),
    headers: init?.headers || {},
    body: typeof init?.body === 'string' ? init.body : null,
  });
  return {
    ok: nextResponse.status >= 200 && nextResponse.status < 300,
    status: nextResponse.status,
    json: async () => nextResponse.body,
    text: async () => JSON.stringify(nextResponse.body),
  };
};

let passed = 0;
let failed = 0;

async function runTest(name: string, fn: () => Promise<void>) {
  requests.length = 0;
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
  await storage.saveTokens({
    access_token: 'owner-session-jwt-phase3',
    expires_in: 3600,
    token_type: 'Bearer',
  });

  await runTest(
    'buildCreateShareLinkPayload enforces canonical sections and future expiresAt',
    async () => {
      const payload = buildCreateShareLinkPayload({
        vehicleId: '65f100000000000000000001',
        recipientName: '  Colombo Insurance  ',
        recipientEmail: ' INSPECTOR@EXAMPLE.COM ',
        purpose: 'Insurance inspection',
        permissionLevel: 'selected',
        allowedSections: ['services', 'services', 'documents'],
        expiresIn: '48 hours',
        maxViews: 5,
      });

      assert.strictEqual(payload.vehicleId, '65f100000000000000000001');
      assert.strictEqual(payload.recipientName, 'Colombo Insurance');
      assert.strictEqual(payload.recipientEmail, 'inspector@example.com');
      assert.strictEqual(payload.permissionLevel, 'selected');
      assert.deepStrictEqual(payload.allowedSections, ['services', 'documents']);
      assert.strictEqual(payload.maxViews, 5);
      assert.ok(new Date(payload.expiresAt).getTime() > Date.now());

      const fullPayload = buildCreateShareLinkPayload({
        vehicleId: '65f100000000000000000001',
        permissionLevel: 'full',
        allowedSections: ['services'],
        expiresIn: '7 days',
      });
      assert.strictEqual(fullPayload.allowedSections, undefined);
    }
  );

  await runTest(
    'sharing helpers format access IDs, labels, and effective status accurately',
    async () => {
      assert.strictEqual(
        formatShareAccessId('65f1000000000000ab12cd34'),
        'ACC-AB12CD34'
      );
      assert.strictEqual(formatPermissionLevelLabel('selected'), 'Selected records');
      assert.strictEqual(formatPermissionLevelLabel('limited'), 'Limited view');
      assert.strictEqual(formatPermissionLevelLabel('full'), 'Full read-only');
      assert.strictEqual(
        formatAllowedSectionsSummary('selected', ['services', 'documents']),
        'Service history · Verified documents'
      );

      const now = Date.now();
      assert.strictEqual(
        resolveEffectiveShareStatus(
          { status: 'active', expiresAt: new Date(now + 60_000).toISOString() },
          now
        ),
        'active'
      );
      assert.strictEqual(
        resolveEffectiveShareStatus(
          { status: 'active', expiresAt: new Date(now - 60_000).toISOString() },
          now
        ),
        'expired'
      );
      assert.strictEqual(
        resolveEffectiveShareStatus(
          { status: 'revoked', expiresAt: new Date(now + 60_000).toISOString() },
          now
        ),
        'revoked'
      );
    }
  );

  await runTest(
    'Access Permissions creates real backend ShareLink via POST /api/share-links',
    async () => {
      const futureIso = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
      nextResponse = {
        status: 201,
        body: {
          success: true,
          data: {
            shareLink: {
              _id: '65f10000000000000000aa01',
              vehicleId: '65f100000000000000000001',
              recipientName: 'Verifier',
              recipientEmail: 'verifier@example.com',
              purpose: 'Access permission',
              permissionLevel: 'selected',
              allowedSections: ['services', 'documents'],
              expiresAt: futureIso,
              status: 'active',
              viewCount: 0,
            },
            rawToken: 'a'.repeat(64),
          },
        },
      };

      const payload = buildCreateShareLinkPayload({
        vehicleId: '65f100000000000000000001',
        recipientName: 'Verifier',
        recipientEmail: 'verifier@example.com',
        purpose: 'Access permission',
        permissionLevel: 'selected',
        allowedSections: ['services', 'documents'],
        expiresIn: '48 hours',
      });

      const created = await sharingService.createShareLink(payload);
      assert.strictEqual(requests.length, 1);
      assert.strictEqual(requests[0].method, 'POST');
      assert.strictEqual(requests[0].url, 'http://localhost:5000/api/share-links');
      assert.strictEqual(
        requests[0].headers.Authorization,
        'Bearer owner-session-jwt-phase3'
      );
      assert.strictEqual(created.shareLink._id, '65f10000000000000000aa01');
      assert.strictEqual(created.rawToken.length, 64);
    }
  );

  await runTest(
    'Protected Viewing revokes share link via PATCH /api/share-links/:id/revoke',
    async () => {
      nextResponse = {
        status: 200,
        body: {
          success: true,
          data: {
            shareLink: {
              _id: '65f10000000000000000aa01',
              vehicleId: '65f100000000000000000001',
              permissionLevel: 'selected',
              allowedSections: ['services'],
              expiresAt: new Date(Date.now() + 3600_000).toISOString(),
              status: 'revoked',
              revokedAt: new Date().toISOString(),
              viewCount: 1,
            },
          },
        },
      };

      const revoked = await sharingService.revokeShareLink(
        '65f10000000000000000aa01'
      );
      assert.strictEqual(requests[0].method, 'PATCH');
      assert.strictEqual(
        requests[0].url,
        'http://localhost:5000/api/share-links/65f10000000000000000aa01/revoke'
      );
      assert.strictEqual(revoked.status, 'revoked');
    }
  );

  await runTest(
    'Protected Passport Viewer fetches public endpoint without Bearer auth and parses server payload',
    async () => {
      const token = 'b'.repeat(64);
      nextResponse = {
        status: 200,
        body: {
          success: true,
          data: {
            shareSession: {
              id: '65f10000000000000000aa02',
              permissionLevel: 'selected',
              allowedSections: ['services'],
              recipientName: 'External Inspector',
              purpose: 'Insurance inspection',
              expiresAt: new Date(Date.now() + 3600_000).toISOString(),
              viewCount: 1,
            },
            vehicle: {
              _id: '65f100000000000000000001',
              registrationNumber: 'WP CAB-9999',
              manufacturer: 'Honda',
              model: 'Civic',
              currentMileage: 42000,
            },
            serviceRecords: [
              {
                _id: 'srv1',
                serviceDate: '2026-08-01T00:00:00.000Z',
                mileage: 42000,
                serviceType: 'Periodic Maintenance',
                garageName: 'Verified Auto Care',
              },
            ],
            documents: [],
            watermark: {
              recipientName: 'External Inspector',
              accessId: 'ACC-0000AA02',
              timestamp: new Date().toISOString(),
              expiresAt: new Date(Date.now() + 3600_000).toISOString(),
              purpose: 'Insurance inspection',
            },
            protection: {
              allowDownload: false,
              allowPrint: false,
              allowCopy: false,
              allowExport: false,
              watermarkRequired: true,
            },
            healthAssessment: {
              trustScore: 95,
              trustLevel: 'Excellent',
              odometerIntegrity: 'Verified Monotonic (No Rollback)',
              anomalyDetected: false,
              verifiedChecks: '16 of 19 source checks verified',
            },
          },
        },
      };

      const pub = await sharingService.getPublicShareLink(token);
      assert.strictEqual(requests[0].method, 'GET');
      assert.strictEqual(
        requests[0].url,
        `http://localhost:5000/api/share-links/public/${token}`
      );
      assert.strictEqual(requests[0].headers.Authorization, undefined);
      assert.strictEqual(pub.vehicle?.registrationNumber, 'WP CAB-9999');
      assert.strictEqual(pub.serviceRecords?.length, 1);
      assert.strictEqual(pub.watermark?.accessId, 'ACC-0000AA02');
      assert.strictEqual(pub.protection?.allowDownload, false);
    }
  );

  await runTest(
    'Server-enforced 403 revoked, 410 expired, 404 invalid, 400 validation, and 503 DB unavailable errors normalize cleanly',
    async () => {
      const cases: Array<{ status: number; message: string; expectSubstr: string }> = [
        {
          status: 403,
          message: 'This share link has been revoked by the vehicle owner.',
          expectSubstr: 'revoked',
        },
        {
          status: 410,
          message: 'This secure share link has expired and is no longer accessible.',
          expectSubstr: 'expired',
        },
        {
          status: 404,
          message: 'Invalid share link or token not found.',
          expectSubstr: 'Invalid share link',
        },
        {
          status: 400,
          message: 'Invalid allowedSections value. Supported sections are: services, documents.',
          expectSubstr: 'allowedSections',
        },
        {
          status: 503,
          message: 'Database service unavailable',
          expectSubstr: 'temporarily unavailable',
        },
      ];

      for (const tc of cases) {
        nextResponse = {
          status: tc.status,
          body: { success: false, message: tc.message },
        };
        let caught: unknown = null;
        try {
          await sharingService.getPublicShareLink('c'.repeat(64));
        } catch (err) {
          caught = err;
        }
        assert.ok(caught instanceof ApiError, `Expected ApiError for status ${tc.status}`);
        assert.strictEqual((caught as InstanceType<typeof ApiError>).status, tc.status);
        const mapped = mapShareApiErrorMessage(caught);
        assert.ok(
          mapped.toLowerCase().includes(tc.expectSubstr.toLowerCase()),
          `Expected "${mapped}" to include "${tc.expectSubstr}"`
        );
      }
    }
  );

  await runTest(
    'Cross-owner vehicle share attempt returns 403 without creating link',
    async () => {
      nextResponse = {
        status: 403,
        body: {
          success: false,
          message:
            'Access denied. You can only create share links for vehicles you currently own.',
        },
      };
      let caught: unknown = null;
      try {
        await sharingService.createShareLink(
          buildCreateShareLinkPayload({
            vehicleId: '65f100000000000000009999',
            permissionLevel: 'limited',
            expiresIn: '24 hours',
          })
        );
      } catch (err) {
        caught = err;
      }
      assert.ok(caught instanceof ApiError);
      assert.strictEqual((caught as InstanceType<typeof ApiError>).status, 403);
      assert.ok(
        mapShareApiErrorMessage(caught).includes('vehicles you currently own')
      );
    }
  );

  console.log(`\nSharing Integration Test Summary: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
