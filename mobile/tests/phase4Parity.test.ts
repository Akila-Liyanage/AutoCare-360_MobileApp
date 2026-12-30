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
const writtenTempFiles = new Map<string, string>();
const deletedTempFiles: string[] = [];
const sharedTempFiles: Array<{ uri: string; mimeType?: string }> = [];
let shouldThrowOnShare = false;

class MockExpoFile {
  uri: string;
  exists = false;
  constructor(_base: unknown, filename: string) {
    this.uri = `file:///mock-cache/${filename}`;
  }
  write(content: string) {
    this.exists = true;
    writtenTempFiles.set(this.uri, content);
  }
  delete() {
    this.exists = false;
    deletedTempFiles.push(this.uri);
  }
}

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
  if (request === 'expo-file-system') {
    return {
      File: MockExpoFile,
      Paths: { cache: 'file:///mock-cache' },
    };
  }
  if (request === 'expo-sharing') {
    return {
      isAvailableAsync: async () => true,
      shareAsync: async (uri: string, opts?: { mimeType?: string }) => {
        sharedTempFiles.push({ uri, mimeType: opts?.mimeType });
        if (shouldThrowOnShare) {
          throw new Error('User cancelled share sheet');
        }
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
  sanitizeCsvCell,
  buildExpensesCsv,
  exportExpensesCsvFile,
  buildHealthSummaryReportText,
  exportHealthSummaryTextFile,
} = require('../src/utils/csvExport') as typeof import('../src/utils/csvExport');
const { expensesService } = require('../src/services/expenses.service') as typeof import('../src/services/expenses.service');
const { documentsService } = require('../src/services/documents.service') as typeof import('../src/services/documents.service');
const { notificationsService } = require('../src/services/notifications.service') as typeof import('../src/services/notifications.service');
const { garageService } = require('../src/services/garage.service') as typeof import('../src/services/garage.service');
const { updateProfileOnBackend } = require('../src/services/auth.service') as typeof import('../src/services/auth.service');
const { ApiError } = require('../src/types/api.types') as typeof import('../src/types/api.types');
const { storage } = require('../src/utils/storage') as typeof import('../src/utils/storage');

interface MockFetchCall {
  url: string;
  method: string;
  body?: string;
}

const fetchCalls: MockFetchCall[] = [];
let mockFetchResponder: (url: string, init?: RequestInit) => {
  status: number;
  body: unknown;
} = () => ({ status: 200, body: { success: true, data: {} } });

(globalThis as { fetch: unknown }).fetch = async (
  url: string,
  init?: RequestInit
) => {
  const method = (init?.method || 'GET').toUpperCase();
  const body = typeof init?.body === 'string' ? init.body : undefined;
  fetchCalls.push({ url, method, body });
  const res = mockFetchResponder(url, init);
  return {
    ok: res.status >= 200 && res.status < 300,
    status: res.status,
    headers: {
      get: (name: string) =>
        name.toLowerCase() === 'content-type' ? 'application/json' : null,
    },
    text: async () => JSON.stringify(res.body),
    json: async () => res.body,
  };
};

const readSource = (relativePath: string): string =>
  fs.readFileSync(path.resolve(process.cwd(), relativePath), 'utf8');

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
  await storage.saveTokens({
    access_token: 'mock-phase4-jwt-token',
    expires_in: 3600,
    token_type: 'Bearer',
  });

  await runTest(
    'Batch B: sanitizeCsvCell escapes RFC 4180 quotes/commas and neutralizes formula injection while preserving numbers',
    async () => {
      assert.strictEqual(sanitizeCsvCell(12500.5), '12500.5');
      assert.strictEqual(sanitizeCsvCell(-42), '-42');
      assert.strictEqual(sanitizeCsvCell("=CMD|' /C calc'!A0"), "'=CMD|' /C calc'!A0");
      assert.strictEqual(sanitizeCsvCell('+SUM(A1:A5)'), "'+SUM(A1:A5)");
      assert.strictEqual(sanitizeCsvCell('-1+1'), "'-1+1");
      assert.strictEqual(
        sanitizeCsvCell('@HYPERLINK("http://evil")'),
        `"'@HYPERLINK(""http://evil"")"`
      );
      assert.strictEqual(sanitizeCsvCell('\t=2+2'), "'\t=2+2");
      assert.strictEqual(sanitizeCsvCell('Fuel, "Super 95"'), '"Fuel, ""Super 95"""');
      assert.strictEqual(sanitizeCsvCell('Line 1\nLine 2'), '"Line 1\nLine 2"');
      assert.strictEqual(sanitizeCsvCell(null), '');
    }
  );

  await runTest(
    'Batch B: buildExpensesCsv emits UTF-8 BOM, CRLF rows, and sanitized fields',
    async () => {
      const built = buildExpensesCsv([
        {
          _id: 'exp-1',
          vehicleId: {
            _id: 'veh-1',
            manufacturer: 'Toyota',
            model: 'Prius',
            manufacturingYear: 2019,
            registrationNumber: 'CAB-1234',
          },
          category: 'Maintenance',
          title: 'Front brake pads',
          amount: 18500,
          expenseDate: '2026-04-01T00:00:00.000Z',
          vendor: '=AutoCare, Garage',
          notes: 'Brake pads "front"',
          source: 'service_record',
          createdAt: '2026-04-01T00:00:00.000Z',
        },
      ]);
      assert.strictEqual(built.rowCount, 1);
      assert.ok(built.filename.endsWith('.csv'));
      assert.ok(
        built.csv.startsWith('\uFEFF'),
        'CSV should start with UTF-8 BOM for Excel compatibility'
      );
      const lines = built.csv.slice(1).trim().split('\r\n');
      assert.strictEqual(lines.length, 2);
      assert.ok(
        lines[0].startsWith(
          'Date,Vehicle,Category,Title,Description,Vendor,Payment Method,Amount,Currency,Record Source'
        )
      );
      assert.ok(lines[1].includes(`"'=AutoCare, Garage"`));
      assert.ok(lines[1].includes('18500'));
      assert.ok(lines[1].includes('Verified Service'));
      assert.ok(lines[1].includes('"Brake pads ""front"""'));
    }
  );

  await runTest(
    'Batch B: exportExpensesCsvFile writes temp file, invokes Sharing.shareAsync, and cleans up temp file even on error',
    async () => {
      writtenTempFiles.clear();
      deletedTempFiles.length = 0;
      sharedTempFiles.length = 0;
      shouldThrowOnShare = true;

      const res = await exportExpensesCsvFile([
        {
          _id: 'exp-2',
          vehicleId: 'veh-1',
          category: 'Fuel',
          title: '95 Octane refill',
          amount: 5000,
          expenseDate: '2026-04-02T00:00:00.000Z',
          source: 'manual',
        },
      ]);
      shouldThrowOnShare = false;

      assert.strictEqual(res.exported, false, 'Share errors should return exported: false');
      assert.strictEqual(sharedTempFiles.length, 1);
      assert.strictEqual(sharedTempFiles[0].mimeType, 'text/csv');
      assert.strictEqual(
        deletedTempFiles.length,
        1,
        'Temp CSV file must be cleaned up in finally block'
      );
      assert.strictEqual(deletedTempFiles[0], sharedTempFiles[0].uri);
    }
  );

  await runTest(
    'Batch B: expensesService.updateExpense and deleteExpense hit PATCH/DELETE /api/expenses/:id and surface 403 for service-linked records',
    async () => {
      fetchCalls.length = 0;
      mockFetchResponder = (url, init) => {
        if (init?.method === 'PATCH' && url.endsWith('/api/expenses/exp-manual')) {
          return {
            status: 200,
            body: {
              success: true,
              data: {
                expense: {
                  _id: 'exp-manual',
                  vehicleId: 'veh-1',
                  category: 'Fuel',
                  title: 'Fuel refill',
                  amount: 9200,
                  expenseDate: '2026-04-03T00:00:00.000Z',
                  source: 'manual',
                },
              },
            },
          };
        }
        if (init?.method === 'DELETE' && url.endsWith('/api/expenses/exp-srv')) {
          return {
            status: 403,
            body: {
              success: false,
              message:
                'Expenses generated from verified service records cannot be deleted directly.',
            },
          };
        }
        return { status: 404, body: { success: false, message: 'Not found' } };
      };

      const updated = await expensesService.updateExpense('exp-manual', {
        amount: 9200,
        category: 'Fuel',
      });
      assert.strictEqual(updated.amount, 9200);
      assert.strictEqual(fetchCalls[0].method, 'PATCH');

      let caught: unknown = null;
      try {
        await expensesService.deleteExpense('exp-srv');
      } catch (err) {
        caught = err;
      }
      assert.ok(caught instanceof ApiError);
      assert.strictEqual((caught as InstanceType<typeof ApiError>).status, 403);
    }
  );

  await runTest(
    'Batch C: documentsService.updateVehicleDocument and deleteVehicleDocument hit PATCH/DELETE /api/documents/:id',
    async () => {
      fetchCalls.length = 0;
      mockFetchResponder = (url, init) => {
        if (init?.method === 'PATCH' && url.endsWith('/api/documents/doc-1')) {
          return {
            status: 200,
            body: {
              success: true,
              data: {
                document: {
                  _id: 'doc-1',
                  vehicleId: 'veh-1',
                  documentType: 'insurance',
                  title: 'Comprehensive Policy 2026',
                  fileName: 'policy.pdf',
                  fileUrl: '/uploads/documents/policy.pdf',
                  verificationStatus: 'pending',
                  source: 'owner_upload',
                },
              },
            },
          };
        }
        if (init?.method === 'DELETE' && url.endsWith('/api/documents/doc-1')) {
          return { status: 200, body: { success: true, message: 'Deleted' } };
        }
        return { status: 404, body: { success: false, message: 'Not found' } };
      };

      const updated = await documentsService.updateVehicleDocument('doc-1', {
        title: 'Comprehensive Policy 2026',
        documentType: 'insurance',
        expiryDate: '2027-04-01',
      });
      assert.strictEqual(updated.title, 'Comprehensive Policy 2026');
      assert.strictEqual(fetchCalls[0].method, 'PATCH');

      await documentsService.deleteVehicleDocument('doc-1');
      assert.strictEqual(fetchCalls[1].method, 'DELETE');
      assert.ok(fetchCalls[1].url.endsWith('/api/documents/doc-1'));
    }
  );

  await runTest(
    'Batch D: notificationsService drafts CRUD hits POST/GET/PATCH/DELETE /api/notifications/drafts',
    async () => {
      fetchCalls.length = 0;
      mockFetchResponder = (url, init) => {
        if (init?.method === 'POST' && url.endsWith('/api/notifications/drafts')) {
          return {
            status: 201,
            body: {
              success: true,
              data: {
                draft: {
                  _id: 'draft-1',
                  title: 'Service reminder',
                  message: 'Check oil',
                  type: 'service_reminder',
                  priority: 'medium',
                  deliveryStatus: 'draft',
                },
              },
            },
          };
        }
        if (init?.method === 'GET' && url.endsWith('/api/notifications/drafts')) {
          return {
            status: 200,
            body: {
              success: true,
              data: {
                drafts: [
                  {
                    _id: 'draft-1',
                    title: 'Service reminder',
                    message: 'Check oil',
                    type: 'service_reminder',
                    priority: 'medium',
                    deliveryStatus: 'draft',
                  },
                ],
              },
            },
          };
        }
        if (
          init?.method === 'PATCH' &&
          url.endsWith('/api/notifications/drafts/draft-1')
        ) {
          return {
            status: 200,
            body: {
              success: true,
              data: {
                draft: {
                  _id: 'draft-1',
                  title: 'Service reminder updated',
                  message: 'Check oil and filters',
                  type: 'service_reminder',
                  priority: 'high',
                  deliveryStatus: 'draft',
                },
              },
            },
          };
        }
        if (
          init?.method === 'DELETE' &&
          url.endsWith('/api/notifications/drafts/draft-1')
        ) {
          return { status: 200, body: { success: true, message: 'Draft deleted' } };
        }
        return { status: 404, body: { success: false, message: 'Not found' } };
      };

      const created = await notificationsService.createDraft({
        title: 'Service reminder',
        message: 'Check oil',
        type: 'service_reminder',
        priority: 'medium',
      });
      assert.strictEqual(created._id, 'draft-1');

      const list = await notificationsService.getDrafts();
      assert.strictEqual(list.length, 1);

      const updated = await notificationsService.updateDraft('draft-1', {
        title: 'Service reminder updated',
        priority: 'high',
      });
      assert.strictEqual(updated.priority, 'high');

      await notificationsService.deleteDraft('draft-1');
      assert.strictEqual(
        fetchCalls.map((c) => c.method).join(','),
        'POST,GET,PATCH,DELETE'
      );
    }
  );

  await runTest(
    'Batch E: updateProfileOnBackend supports removing avatar via empty profileImage',
    async () => {
      fetchCalls.length = 0;
      mockFetchResponder = (url, init) => {
        if (init?.method === 'PATCH' && url.endsWith('/api/auth/profile')) {
          const parsed = JSON.parse(String(init.body || '{}')) as {
            profileImage?: string;
          };
          return {
            status: 200,
            body: {
              success: true,
              data: {
                user: {
                  id: 'usr-1',
                  fullName: 'Owner Test',
                  email: 'owner@example.com',
                  role: 'owner',
                  status: 'active',
                  profileImage: parsed.profileImage ?? '',
                },
              },
            },
          };
        }
        return { status: 404, body: { success: false, message: 'Not found' } };
      };

      const updated = await updateProfileOnBackend('mock-phase4-jwt-token', {
        profileImage: '',
      });
      assert.strictEqual(updated.profileImage, undefined);
      assert.strictEqual(fetchCalls[0].method, 'PATCH');
      assert.ok(fetchCalls[0].body?.includes('"profileImage":""'));
    }
  );

  await runTest(
    'Batch F: garageService.getShareLinks, revokeShareLink (including 403 non-creator), and getAuditLogs',
    async () => {
      fetchCalls.length = 0;
      mockFetchResponder = (url, init) => {
        if (init?.method === 'GET' && url.endsWith('/api/garage/share-links')) {
          return {
            status: 200,
            body: {
              success: true,
              data: {
                shareLinks: [
                  {
                    _id: 'sl-1',
                    vehicleId: {
                      _id: 'v1',
                      manufacturer: 'Honda',
                      model: 'Vezel',
                      manufacturingYear: 2020,
                      registrationNumber: 'CBE-8899',
                    },
                    permissionLevel: 'basic_passport',
                    allowedSections: ['vehicle_specs', 'trust_score'],
                    status: 'active',
                    viewCount: 2,
                    maxViews: 5,
                    expiresAt: '2027-01-01T00:00:00.000Z',
                    createdAt: '2026-04-01T00:00:00.000Z',
                  },
                ],
              },
            },
          };
        }
        if (
          init?.method === 'PATCH' &&
          url.endsWith('/api/garage/share-links/sl-other/revoke')
        ) {
          return {
            status: 403,
            body: {
              success: false,
              message: 'Only the creator of this share link can revoke it.',
            },
          };
        }
        if (init?.method === 'GET' && url.endsWith('/api/garage/audit-logs')) {
          return {
            status: 200,
            body: {
              success: true,
              data: {
                logs: [
                  {
                    _id: 'al-1',
                    action: 'SERVICE_RECORD_CREATED',
                    details: 'Logged full service',
                    timestamp: '2026-04-01T10:00:00.000Z',
                  },
                ],
              },
            },
          };
        }
        return { status: 404, body: { success: false, message: 'Not found' } };
      };

      const links = await garageService.getShareLinks();
      assert.strictEqual(links.length, 1);
      assert.strictEqual(links[0]._id, 'sl-1');

      let revokeErr: unknown = null;
      try {
        await garageService.revokeShareLink('sl-other');
      } catch (err) {
        revokeErr = err;
      }
      assert.ok(revokeErr instanceof ApiError);
      assert.strictEqual((revokeErr as InstanceType<typeof ApiError>).status, 403);

      const logs = await garageService.getAuditLogs();
      assert.strictEqual(logs.length, 1);
      assert.strictEqual(logs[0].action, 'SERVICE_RECORD_CREATED');
    }
  );

  await runTest(
    'Batch G: Admin notifications service supports list, markAsRead, markAsUnread, markAllRead, and dismiss',
    async () => {
      fetchCalls.length = 0;
      mockFetchResponder = (url, init) => {
        if (init?.method === 'GET' && url.includes('/api/notifications')) {
          return {
            status: 200,
            body: {
              success: true,
              data: {
                notifications: [
                  {
                    _id: 'n-1',
                    title: 'Pending garage review',
                    message: 'Workshop XYZ applied',
                    type: 'garage_verification',
                    priority: 'high',
                    status: 'unread',
                    createdAt: '2026-04-01T00:00:00.000Z',
                  },
                ],
              },
              unreadCount: 1,
            },
          };
        }
        if (init?.method === 'PATCH' && url.endsWith('/api/notifications/n-1/read')) {
          return {
            status: 200,
            body: {
              success: true,
              data: { notification: { _id: 'n-1', status: 'read' } },
            },
          };
        }
        if (init?.method === 'PATCH' && url.endsWith('/api/notifications/n-1/unread')) {
          return {
            status: 200,
            body: {
              success: true,
              data: { notification: { _id: 'n-1', status: 'unread' } },
            },
          };
        }
        if (init?.method === 'PATCH' && url.endsWith('/api/notifications/mark-all-read')) {
          return {
            status: 200,
            body: {
              success: true,
              data: { modifiedCount: 1, unreadCount: 0 },
            },
          };
        }
        if (init?.method === 'PATCH' && url.endsWith('/api/notifications/n-1/dismiss')) {
          return {
            status: 200,
            body: {
              success: true,
              data: { notification: { _id: 'n-1', status: 'dismissed' } },
            },
          };
        }
        return { status: 404, body: { success: false, message: 'Not found' } };
      };

      const feed = await notificationsService.getNotifications({ status: 'unread' });
      assert.strictEqual(feed.notifications.length, 1);
      assert.strictEqual(feed.unreadCount, 1);

      await notificationsService.markAsRead('n-1');
      await notificationsService.markAsUnread('n-1');
      await notificationsService.markAllRead();
      await notificationsService.dismissNotification('n-1');
      assert.strictEqual(fetchCalls.length, 5);
    }
  );

  await runTest(
    'Batch H: buildHealthSummaryReportText & exportHealthSummaryTextFile generate real plain-text report and clean up temp file',
    async () => {
      writtenTempFiles.clear();
      deletedTempFiles.length = 0;
      sharedTempFiles.length = 0;

      const health = {
        vehicleId: 'veh-1',
        registrationNumber: 'CAB-1234',
        model: 'Toyota Prius',
        trustScore: 88,
        maxScore: 100,
        ratingCategory: 'Verified Healthy',
        passportConfidence: 84,
        passportConfidenceStatus: 'High Confidence',
        confidenceBreakdown: {
          identityScore: 22,
          odometerScore: 21,
          maintenanceScore: 22,
          complianceScore: 19,
          maxScorePerCategory: 25,
        },
        metrics: {
          currentMileage: 54000,
          totalServiceRecords: 6,
          verifiedRecordsCount: 5,
          selfReportedCount: 1,
          serviceConsistency: 'Consistent',
          mileageAnomalyDetected: false,
          serviceOverdue: false,
          lastServiceDate: '2026-02-15T00:00:00.000Z',
        },
        auditChecks: [
          {
            name: 'Mileage continuity',
            passed: true,
            impact: 20,
            message: 'Odometer readings are monotonically increasing.',
          },
        ],
        aiPrediction: {
          nextServiceRecommendedMileage: 59000,
          kmRemainingToService: 5000,
          recommendedWork: 'Standard 5,000 km interval check',
          confidenceLevel: 'High',
        },
        generatedAt: '2026-04-04T00:00:00.000Z',
      };

      const built = buildHealthSummaryReportText({
        vehicleLabel: '2019 Toyota Prius',
        registration: 'CAB-1234',
        health,
        auditEntriesCount: 14,
      });
      assert.ok(built.filename.endsWith('.txt'));
      assert.ok(built.content.includes('AUTOCARE 360 — VEHICLE HEALTH & TRUST SUMMARY'));
      assert.ok(built.content.includes('Trust Score: 88 / 100'));
      assert.ok(built.content.includes('[PASS] Mileage continuity'));
      assert.ok(built.content.includes('Plain-text summary generated'));

      const exported = await exportHealthSummaryTextFile({
        vehicleLabel: '2019 Toyota Prius',
        registration: 'CAB-1234',
        health,
        auditEntriesCount: 14,
      });
      assert.strictEqual(exported.exported, true);
      assert.ok(exported.filename?.endsWith('.txt'));
      assert.strictEqual(sharedTempFiles.length, 1);
      assert.strictEqual(sharedTempFiles[0].mimeType, 'text/plain');
      assert.strictEqual(deletedTempFiles.length, 1);
    }
  );

  await runTest(
    'Static Parity Audit: All 5 new Phase 4 screens & editExpense wired; SMS removed; Security settings honest; OCR deferred',
    async () => {
      const appSrc = readSource('App.tsx');
      const ownerDrawer = readSource('src/components/OwnerMenuDrawer.tsx');
      const garageDrawer = readSource('src/components/GarageMenuDrawer.tsx');
      const adminDrawer = readSource('src/components/AdminMenuDrawer.tsx');
      const createNotif = readSource('src/screens/CreateNotificationScreen.tsx');
      const profileSrc = readSource('src/screens/ProfileScreen.tsx');
      const ocrSrc = readSource('src/screens/GarageOcrReviewScreen.tsx');

      for (const route of [
        "'editExpense'",
        "'vehicleDocuments'",
        "'garageDocuments'",
        "'garageSharing'",
        "'garageAuditLogs'",
        "'adminNotifications'",
      ]) {
        assert.ok(appSrc.includes(route), `App.tsx must wire route ${route}`);
      }

      assert.ok(ownerDrawer.includes("'vehicleDocuments'"));
      assert.ok(garageDrawer.includes("'garageDocuments'"));
      assert.ok(garageDrawer.includes("'garageSharing'"));
      assert.ok(garageDrawer.includes("'garageAuditLogs'"));
      assert.ok(adminDrawer.includes("'adminNotifications'"));

      assert.ok(
        !createNotif.includes("'SMS + in-app'"),
        'CreateNotificationScreen must not offer unsupported SMS channel'
      );
      assert.ok(
        createNotif.includes('notificationsService.getDrafts'),
        'CreateNotificationScreen must load real backend drafts'
      );

      assert.ok(
        profileSrc.includes('Not supported by server'),
        'ProfileScreen security panel must honestly label unsupported 2FA/trusted devices'
      );
      assert.ok(
        profileSrc.includes('Password &amp; Session Security'),
        'ProfileScreen Security settings button must open real inline security panel'
      );

      assert.ok(
        ocrSrc.includes('Automated OCR extraction is not yet available'),
        'OCR must remain explicitly deferred per Phase 4 scope'
      );
    }
  );

  console.log(`\nPhase 4 Parity Tests: ${passed} passed, ${failed} failed`);
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
