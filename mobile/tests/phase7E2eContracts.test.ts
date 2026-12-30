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
  readdirSync: (dirPath: string) => string[];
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
  ok: (value: unknown, msg?: string) => void;
};

const { storage } = require('../src/utils/storage') as typeof import('../src/utils/storage');
const { garageService } = require('../src/services/garage.service') as typeof import('../src/services/garage.service');
const { serviceImportService } = require('../src/services/serviceImport.service') as typeof import('../src/services/serviceImport.service');
const { sharingService, resolvePublicShareUrl } = require('../src/services/sharing.service') as typeof import('../src/services/sharing.service');
const { transfersService } = require('../src/services/transfers.service') as typeof import('../src/services/transfers.service');
const { adminService } = require('../src/services/admin.service') as typeof import('../src/services/admin.service');
const { vehiclesService } = require('../src/services/vehicles.service') as typeof import('../src/services/vehicles.service');
const { expensesService } = require('../src/services/expenses.service') as typeof import('../src/services/expenses.service');
const { buildServiceImportQrPayload, parseServiceImportQrPayload } = require('../src/utils/qr') as typeof import('../src/utils/qr');
const { ApiError } = require('../src/types/api.types') as typeof import('../src/types/api.types');

interface FetchLogEntry {
  url: string;
  method: string;
  hasAuthHeader: boolean;
}

const fetchLog: FetchLogEntry[] = [];
let responder: (
  url: string,
  init?: RequestInit
) => { status: number; body: unknown } = () => ({
  status: 200,
  body: { success: true, data: {} },
});

(globalThis as { fetch: unknown }).fetch = async (
  url: string,
  init?: RequestInit
) => {
  const headers = (init?.headers || {}) as Record<string, string>;
  const hasAuthHeader = Object.keys(headers).some(
    (k) => k.toLowerCase() === 'authorization'
  );
  fetchLog.push({
    url,
    method: (init?.method || 'GET').toUpperCase(),
    hasAuthHeader,
  });
  const res = responder(url, init);
  return {
    ok: res.status >= 200 && res.status < 300,
    status: res.status,
    headers: { get: () => 'application/json' },
    text: async () => JSON.stringify(res.body),
    json: async () => res.body,
  };
};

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
  await storage.saveTokens({
    access_token: 'qa-mock-token',
    expires_in: 3600,
    token_type: 'Bearer',
  });

  await runTest(
    'Phase 7 Batch H: Garage Invoice -> QR Token -> Owner Scan Parse -> Preview -> Confirm -> 409 Duplicate Rejection',
    async () => {
      fetchLog.length = 0;
      const token64 = 'abcdef0123456789'.repeat(4);
      let confirmedOnce = false;

      responder = (url, init) => {
        if (init?.method === 'POST' && url.endsWith('/api/garage/invoices')) {
          return {
            status: 201,
            body: {
              success: true,
              data: {
                invoice: {
                  _id: 'inv-qa-1',
                  invoiceNumber: 'INV-QA-2026-001',
                  totalAmount: 24500,
                  status: 'issued',
                },
              },
            },
          };
        }
        if (init?.method === 'POST' && url.endsWith('/api/service-import/tokens')) {
          return {
            status: 201,
            body: {
              success: true,
              data: {
                token: token64,
                expiresAt: '2026-12-31T23:59:59.000Z',
                invoiceNumber: 'INV-QA-2026-001',
              },
            },
          };
        }
        if (
          init?.method === 'GET' &&
          url.endsWith(`/api/service-import/preview/${token64}`)
        ) {
          return {
            status: 200,
            body: {
              success: true,
              data: {
                tokenStatus: 'valid',
                garage: { workshopName: 'QA Verified Garage' },
                invoice: {
                  invoiceNumber: 'INV-QA-2026-001',
                  totalAmount: 24500,
                },
                vehicle: { registrationNumber: 'QA-1234' },
              },
            },
          };
        }
        if (init?.method === 'POST' && url.endsWith('/api/service-import/confirm')) {
          if (confirmedOnce) {
            return {
              status: 409,
              body: {
                success: false,
                message: 'This service record has already been imported.',
              },
            };
          }
          confirmedOnce = true;
          return {
            status: 201,
            body: {
              success: true,
              data: {
                serviceRecord: { _id: 'srv-qa-1', totalCost: 24500 },
                expenseSynced: true,
              },
            },
          };
        }
        return { status: 404, body: { success: false, message: 'Not found' } };
      };

      const invoice = await garageService.createInvoice({
        vehicleId: 'veh-qa-1',
        serviceDate: '2026-12-30',
        mileage: 45000,
        serviceType: 'Full Service',
        workPerformed: 'Oil & Filter replacement',
        notes: 'QA Owner A invoice',
        items: [{ description: 'Oil & Filter', quantity: 1, unitPrice: 24500, total: 24500 }],
      });
      assert.strictEqual(invoice._id, 'inv-qa-1');

      const qrToken = await garageService.createServiceImportToken(invoice._id);
      assert.strictEqual(qrToken.token, token64);

      const qrPayload = buildServiceImportQrPayload(qrToken.token);
      const parsed = parseServiceImportQrPayload(qrPayload);
      assert.strictEqual(parsed.valid, true);
      if (parsed.valid) {
        assert.strictEqual(parsed.token, token64);
      }

      const preview = await serviceImportService.previewServiceImport(token64);
      assert.strictEqual(preview.invoice?.invoiceNumber, 'INV-QA-2026-001');

      await serviceImportService.confirmServiceImport(token64);

      let dupErr: unknown = null;
      try {
        await serviceImportService.confirmServiceImport(token64);
      } catch (e) {
        dupErr = e;
      }
      assert.ok(dupErr instanceof ApiError);
      assert.strictEqual((dupErr as InstanceType<typeof ApiError>).status, 409);
    }
  );

  await runTest(
    'Phase 7 Batch I: Share Link Creation -> Web Viewer URL -> Unauthenticated Public Read -> Revoke -> 403 Denial',
    async () => {
      fetchLog.length = 0;
      const rawToken = '1234567890abcdef'.repeat(4);
      let revoked = false;

      responder = (url, init) => {
        if (init?.method === 'POST' && url.endsWith('/api/share-links')) {
          return {
            status: 201,
            body: {
              success: true,
              data: {
                rawToken,
                shareLink: {
                  _id: 'sl-qa-1',
                  vehicleId: 'veh-qa-1',
                  permissionLevel: 'limited',
                  allowedSections: ['vehicle_specs', 'services'],
                  status: 'active',
                  viewCount: 0,
                  maxViews: 3,
                  expiresAt: '2027-01-31T00:00:00.000Z',
                },
              },
            },
          };
        }
        if (
          init?.method === 'GET' &&
          url.endsWith(`/api/share-links/public/${rawToken}`)
        ) {
          if (revoked) {
            return {
              status: 403,
              body: {
                success: false,
                message: 'This share link has been revoked by the vehicle owner.',
              },
            };
          }
          return {
            status: 200,
            body: {
              success: true,
              data: {
                shareSession: {
                  permissionLevel: 'limited',
                  allowedSections: ['vehicle_specs', 'services'],
                  viewCount: 1,
                  maxViews: 3,
                },
                vehicle: { registrationNumber: 'QA-1234' },
              },
            },
          };
        }
        if (
          init?.method === 'PATCH' &&
          url.endsWith('/api/share-links/sl-qa-1/revoke')
        ) {
          revoked = true;
          return {
            status: 200,
            body: {
              success: true,
              data: { shareLink: { _id: 'sl-qa-1', status: 'revoked' } },
            },
          };
        }
        return { status: 404, body: { success: false, message: 'Not found' } };
      };

      const created = await sharingService.createShareLink({
        vehicleId: 'veh-qa-1',
        permissionLevel: 'limited',
        allowedSections: ['services', 'documents'],
        expiresAt: '2027-01-31T00:00:00.000Z',
        maxViews: 3,
      });
      const webUrl = resolvePublicShareUrl(created.rawToken, {
        webBaseUrl: 'http://192.168.1.9:5173',
        isProduction: false,
      });
      assert.strictEqual(webUrl.url, `http://192.168.1.9:5173/shared/vehicle/${rawToken}`);

      const publicRead = await sharingService.getPublicShareLink(rawToken);
      assert.strictEqual(publicRead.shareSession?.permissionLevel, 'limited');
      const publicCall = fetchLog.find((c) => c.url.includes('/api/share-links/public/'));
      assert.strictEqual(
        publicCall?.hasAuthHeader,
        false,
        'Public share viewer must NOT attach Bearer token'
      );

      await sharingService.revokeShareLink('sl-qa-1');
      let deniedErr: unknown = null;
      try {
        await sharingService.getPublicShareLink(rawToken);
      } catch (e) {
        deniedErr = e;
      }
      assert.ok(deniedErr instanceof ApiError);
      assert.strictEqual((deniedErr as InstanceType<typeof ApiError>).status, 403);
    }
  );

  await runTest(
    'Phase 7 Batch D8: Ownership Transfer Create -> Outgoing/Incoming -> Accept Lifecycle',
    async () => {
      responder = (url, init) => {
        if (init?.method === 'POST' && url.endsWith('/api/transfers')) {
          return {
            status: 201,
            body: {
              success: true,
              data: {
                transferRequest: {
                  _id: 'tr-qa-1',
                  status: 'pending',
                  recipientEmail: 'ownerb@qa.example',
                },
              },
            },
          };
        }
        if (init?.method === 'GET' && url.endsWith('/api/transfers/outgoing')) {
          return {
            status: 200,
            body: {
              success: true,
              data: { transfers: [{ _id: 'tr-qa-1', status: 'pending' }] },
            },
          };
        }
        if (init?.method === 'PATCH' && url.endsWith('/api/transfers/tr-qa-1/accept')) {
          return {
            status: 200,
            body: {
              success: true,
              data: {
                transferRequest: { _id: 'tr-qa-1', status: 'accepted' },
              },
            },
          };
        }
        return { status: 404, body: { success: false, message: 'Not found' } };
      };

      const created = await transfersService.createTransfer({
        vehicleId: 'veh-qa-1',
        recipientEmail: 'ownerb@qa.example',
        notes: 'QA controlled transfer test',
      });
      assert.strictEqual(created.status, 'pending');

      const outgoing = await transfersService.getOutgoingTransfers();
      assert.strictEqual(outgoing.length, 1);

      const accepted = await transfersService.acceptTransfer('tr-qa-1');
      assert.strictEqual(accepted.transferRequest.status, 'accepted');
    }
  );

  await runTest(
    'Phase 7 Batch J & N: Cross-role 403 BOLA rejection & non-idempotent POST never auto-retries on 503',
    async () => {
      fetchLog.length = 0;
      responder = (url, init) => {
        if (url.includes('/api/admin/stats')) {
          return {
            status: 403,
            body: { success: false, message: 'Forbidden. Role owner is not authorized.' },
          };
        }
        if (url.includes('/api/vehicles/owner-a-vehicle')) {
          return {
            status: 403,
            body: { success: false, message: 'Access denied to this vehicle.' },
          };
        }
        if (init?.method === 'POST' && url.endsWith('/api/expenses')) {
          return {
            status: 503,
            body: { success: false, message: 'Database temporarily unavailable.' },
          };
        }
        return { status: 404, body: { success: false, message: 'Not found' } };
      };

      let adminErr: unknown = null;
      try {
        await adminService.getStats();
      } catch (e) {
        adminErr = e;
      }
      assert.ok(adminErr instanceof ApiError);
      assert.strictEqual((adminErr as InstanceType<typeof ApiError>).status, 403);

      let bolaErr: unknown = null;
      try {
        await vehiclesService.getVehicleById('owner-a-vehicle');
      } catch (e) {
        bolaErr = e;
      }
      assert.ok(bolaErr instanceof ApiError);
      assert.strictEqual((bolaErr as InstanceType<typeof ApiError>).status, 403);

      let postErr: unknown = null;
      try {
        await expensesService.createExpense({
          vehicleId: 'veh-qa-1',
          category: 'Fuel',
          title: 'Transient 503 test',
          amount: 5000,
          expenseDate: '2026-12-30',
        });
      } catch (e) {
        postErr = e;
      }
      assert.ok(postErr instanceof ApiError);
      assert.strictEqual((postErr as InstanceType<typeof ApiError>).status, 503);
      const expensePostAttempts = fetchLog.filter(
        (c) => c.method === 'POST' && c.url.endsWith('/api/expenses')
      ).length;
      assert.strictEqual(
        expensePostAttempts,
        1,
        'Non-idempotent POST must NEVER auto-retry on 503'
      );
      // Valid session token must remain intact during transient 503 outage
      const stillStored = await storage.getTokens();
      assert.strictEqual(stillStored?.access_token, 'qa-mock-token');
    }
  );

  await runTest(
    'Phase 7 Route Completeness: All 72 active screens are wired in App.tsx or AuthStack.tsx and legacy DashboardScreen is preserved',
    () => {
      const root = process.cwd();
      const screensDir = path.resolve(root, 'src/screens');
      const screenFiles = fs
        .readdirSync(screensDir)
        .filter((f) => f.endsWith('.tsx'))
        .sort();
      const navText =
        fs.readFileSync(path.resolve(root, 'App.tsx'), 'utf8') +
        '\n' +
        fs.readFileSync(path.resolve(root, 'src/navigation/AuthStack.tsx'), 'utf8');

      assert.strictEqual(screenFiles.length, 73);
      const unreferenced: string[] = [];
      for (const file of screenFiles) {
        const base = file.replace(/\.tsx$/, '');
        if (!new RegExp(`\\b${base}\\b`).test(navText)) {
          unreferenced.push(base);
        }
      }
      assert.strictEqual(unreferenced.length, 1);
      assert.strictEqual(unreferenced[0], 'DashboardScreen');
    }
  );

  console.log(`\nPhase 7 E2E Contract Tests: ${passed} passed, ${failed} failed`);
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
