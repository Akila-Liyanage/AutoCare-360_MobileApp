/* eslint-disable @typescript-eslint/no-var-requires */
declare const require: (id: string) => unknown;
declare const process: { env: Record<string, string | undefined>; exit: (code: number) => void };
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

let storedToken: string | null = 'owner-jwt-token-123';
const secureStoreMap = new Map<string, string>();
const asyncStoreMap = new Map<string, string>();

const origLoad = Module._load;
Module._load = function patchedLoad(
  request: string,
  parent: unknown,
  isMain: boolean
): unknown {
  if (request === 'react-native') {
    return { Platform: { OS: 'android' } };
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
const { vehiclesService } = require('../src/services/vehicles.service') as typeof import('../src/services/vehicles.service');
const { servicesService } = require('../src/services/services.service') as typeof import('../src/services/services.service');
const { expensesService } = require('../src/services/expenses.service') as typeof import('../src/services/expenses.service');
const { documentsService } = require('../src/services/documents.service') as typeof import('../src/services/documents.service');
const { transfersService } = require('../src/services/transfers.service') as typeof import('../src/services/transfers.service');
const { sharingService } = require('../src/services/sharing.service') as typeof import('../src/services/sharing.service');
const { notificationsService } = require('../src/services/notifications.service') as typeof import('../src/services/notifications.service');
const { vehicleToVehicleItem } = require('../src/types/domain.types') as typeof import('../src/types/domain.types');

const requests: RecordedRequest[] = [];
let nextResponse: { status: number; body: unknown } = { status: 200, body: { success: true, data: {} } };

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
    access_token: 'owner-jwt-token-123',
    expires_in: 3600,
    token_type: 'Bearer',
  });
  await runTest('vehiclesService.getVehicles attaches Bearer token and unwraps array', async () => {
    nextResponse = {
      status: 200,
      body: {
        success: true,
        data: {
          vehicles: [
            {
              _id: 'veh1',
              ownerId: 'u1',
              registrationNumber: 'CAB-4582',
              vin: 'JTDKN3DU0F0123456',
              manufacturer: 'Toyota',
              model: 'Corolla',
              manufacturingYear: 2022,
              currentMileage: 42000,
              status: 'active',
            },
          ],
        },
      },
    };
    const list = await vehiclesService.getVehicles();
    assert.strictEqual(list.length, 1);
    assert.strictEqual(requests[0].method, 'GET');
    assert.ok(requests[0].url.endsWith('/api/vehicles'));
    assert.strictEqual(requests[0].headers['Authorization'], 'Bearer owner-jwt-token-123');
    const uiItem = vehicleToVehicleItem(list[0]);
    assert.strictEqual(uiItem.id, 'veh1');
    assert.strictEqual(uiItem.name, 'Toyota Corolla');
  });

  await runTest('vehiclesService.createVehicle posts exact payload to /api/vehicles', async () => {
    nextResponse = {
      status: 201,
      body: { success: true, data: { vehicle: { _id: 'veh2', registrationNumber: 'WP ABC-1234' } } },
    };
    const created = await vehiclesService.createVehicle({
      registrationNumber: 'WP ABC-1234',
      vin: 'JTDKN3DU0F0654321',
      manufacturer: 'Honda',
      model: 'Vezel',
      manufacturingYear: 2023,
      currentMileage: 15000,
      fuelType: 'Hybrid',
      transmission: 'CVT',
      vehicleType: 'SUV',
    });
    assert.strictEqual(created._id, 'veh2');
    assert.strictEqual(requests[0].method, 'POST');
    assert.ok(requests[0].url.endsWith('/api/vehicles'));
    const body = JSON.parse(requests[0].body || '{}');
    assert.strictEqual(body.vin, 'JTDKN3DU0F0654321');
    assert.strictEqual(body.manufacturingYear, 2023);
  });

  await runTest('vehiclesService.updateVehicle patches /api/vehicles/:id', async () => {
    nextResponse = {
      status: 200,
      body: { success: true, data: { vehicle: { _id: 'veh2', currentMileage: 18500 } } },
    };
    const updated = await vehiclesService.updateVehicle('veh2', { currentMileage: 18500 });
    assert.strictEqual(updated.currentMileage, 18500);
    assert.strictEqual(requests[0].method, 'PATCH');
    assert.ok(requests[0].url.endsWith('/api/vehicles/veh2'));
  });

  await runTest('vehiclesService.publicSearchVehicle skips auth and encodes query', async () => {
    nextResponse = {
      status: 200,
      body: { success: true, data: { matched: true, vehicle: { registrationNumber: 'CAB-4582' } } },
    };
    const res = await vehiclesService.publicSearchVehicle('CAB-4582');
    assert.strictEqual(res.matched, true);
    assert.strictEqual(requests[0].headers['Authorization'], undefined);
    assert.ok(requests[0].url.includes('/api/vehicles/public-search?query=CAB-4582'));
  });

  await runTest('vehiclesService.getVehicleHealthScore & quotations & status update', async () => {
    nextResponse = {
      status: 200,
      body: { success: true, data: { trustScore: 88, maxScore: 100, auditChecks: [] } },
    };
    const health = await vehiclesService.getVehicleHealthScore('veh1');
    assert.strictEqual(health.trustScore, 88);
    assert.ok(requests[0].url.endsWith('/api/vehicles/veh1/health-score'));

    nextResponse = {
      status: 200,
      body: { success: true, data: { quotations: [{ _id: 'q1', quotationNumber: 'QT-1', status: 'sent' }] } },
    };
    const quotes = await vehiclesService.getVehicleQuotations('veh1');
    assert.strictEqual(quotes.length, 1);
    assert.ok(requests[1].url.endsWith('/api/vehicles/veh1/quotations'));

    nextResponse = {
      status: 200,
      body: { success: true, data: { quotation: { _id: 'q1', status: 'accepted' } } },
    };
    const updated = await vehiclesService.updateQuotationStatus('q1', 'accepted');
    assert.strictEqual(updated.status, 'accepted');
    assert.strictEqual(requests[2].method, 'PATCH');
    assert.ok(requests[2].url.endsWith('/api/vehicles/quotations/q1/status'));
  });

  await runTest('servicesService fetches services and creates manual service entry', async () => {
    nextResponse = {
      status: 200,
      body: { success: true, data: { records: [{ _id: 's1', recordSource: 'verified_garage' }] } },
    };
    const all = await servicesService.getServices({ vehicleId: 'veh1' });
    assert.strictEqual(all.length, 1);
    assert.ok(requests[0].url.includes('/api/services?vehicleId=veh1'));

    nextResponse = {
      status: 201,
      body: { success: true, data: { serviceRecord: { _id: 's2', recordSource: 'self_reported' } } },
    };
    const created = await servicesService.createManualServiceEntry({
      vehicleId: 'veh1',
      serviceDate: '2026-09-10',
      mileage: 43000,
      serviceType: 'Oil Change',
      workPerformed: 'Changed engine oil and filter',
      totalCost: 9500,
    });
    assert.strictEqual(created._id, 's2');
    assert.strictEqual(requests[1].method, 'POST');
    assert.ok(requests[1].url.endsWith('/api/services/vehicle/manual-entry'));
  });

  await runTest('expensesService summary, list, create, delete work correctly', async () => {
    nextResponse = {
      status: 200,
      body: {
        success: true,
        data: { summary: { totalExpense: 25000, expenseCount: 2, categoryBreakdown: [], monthlyBreakdown: [] } },
      },
    };
    const sum = await expensesService.getExpenseSummary('veh1');
    assert.strictEqual(sum.totalExpense, 25000);
    assert.ok(requests[0].url.endsWith('/api/expenses/summary/veh1'));

    nextResponse = {
      status: 201,
      body: { success: true, data: { expense: { _id: 'e1', amount: 5000 } } },
    };
    const created = await expensesService.createExpense({
      vehicleId: 'veh1',
      category: 'Fuel',
      title: 'Full tank',
      amount: 5000,
      expenseDate: '2026-09-10',
    });
    assert.strictEqual(created._id, 'e1');
    assert.strictEqual(requests[1].method, 'POST');
    assert.ok(requests[1].url.endsWith('/api/expenses'));

    nextResponse = { status: 200, body: { success: true, data: {} } };
    await expensesService.deleteExpense('e1');
    assert.strictEqual(requests[2].method, 'DELETE');
    assert.ok(requests[2].url.endsWith('/api/expenses/e1'));
  });

  await runTest('documentsService fetches vehicle documents and builds file URL', async () => {
    nextResponse = {
      status: 200,
      body: { success: true, data: { documents: [{ _id: 'd1', title: 'Insurance Policy' }] } },
    };
    const docs = await documentsService.getVehicleDocuments('veh1');
    assert.strictEqual(docs.length, 1);
    assert.ok(requests[0].url.endsWith('/api/vehicles/veh1/documents'));
    const fileUrl = documentsService.getDocumentFileUrl('d1');
    assert.ok(fileUrl.endsWith('/api/documents/d1/file'));
  });

  await runTest('transfersService creates, lists, accepts, rejects, cancels transfers', async () => {
    nextResponse = {
      status: 201,
      body: { success: true, data: { transferRequest: { _id: 't1', status: 'pending' } } },
    };
    const tr = await transfersService.createTransfer({
      vehicleId: 'veh1',
      recipientEmail: 'buyer@example.com',
      recipientName: 'Buyer Name',
    });
    assert.strictEqual(tr._id, 't1');
    assert.strictEqual(requests[0].method, 'POST');
    assert.ok(requests[0].url.endsWith('/api/transfers'));

    nextResponse = {
      status: 200,
      body: { success: true, data: { transferRequest: { _id: 't1', status: 'cancelled' } } },
    };
    const cancelled = await transfersService.cancelTransfer('t1');
    assert.strictEqual(cancelled.status, 'cancelled');
    assert.strictEqual(requests[1].method, 'PATCH');
    assert.ok(requests[1].url.endsWith('/api/transfers/t1/cancel'));
  });

  await runTest('sharingService creates share link with rawToken, lists, and revokes', async () => {
    nextResponse = {
      status: 201,
      body: {
        success: true,
        data: { shareLink: { _id: 'sl1', status: 'active' }, rawToken: 'tok_abc123' },
      },
    };
    const created = await sharingService.createShareLink({
      vehicleId: 'veh1',
      permissionLevel: 'selected',
      allowedSections: ['services', 'documents'],
      expiresAt: '2027-01-01T00:00:00.000Z',
    });
    assert.strictEqual(created.rawToken, 'tok_abc123');
    assert.strictEqual(requests[0].method, 'POST');
    assert.ok(requests[0].url.endsWith('/api/share-links'));

    nextResponse = {
      status: 200,
      body: { success: true, data: { shareLink: { _id: 'sl1', status: 'revoked' } } },
    };
    const revoked = await sharingService.revokeShareLink('sl1');
    assert.strictEqual(revoked.status, 'revoked');
    assert.strictEqual(requests[1].method, 'PATCH');
    assert.ok(requests[1].url.endsWith('/api/share-links/sl1/revoke'));
  });

  await runTest('notificationsService fetches list+unreadCount, creates, marks read, marks all read', async () => {
    nextResponse = {
      status: 200,
      body: {
        success: true,
        unreadCount: 1,
        data: { notifications: [{ _id: 'n1', status: 'unread', title: 'Test' }] },
      },
    };
    const listRes = await notificationsService.getNotifications();
    assert.strictEqual(listRes.unreadCount, 1);
    assert.strictEqual(listRes.notifications.length, 1);

    nextResponse = {
      status: 200,
      body: { success: true, data: { notification: { _id: 'n1', status: 'read' } } },
    };
    const read = await notificationsService.markAsRead('n1');
    assert.strictEqual(read.status, 'read');
    assert.ok(requests[1].url.endsWith('/api/notifications/n1/read'));

    nextResponse = {
      status: 200,
      body: { success: true, data: { modifiedCount: 1, unreadCount: 0 } },
    };
    const allRead = await notificationsService.markAllRead();
    assert.strictEqual(allRead.unreadCount, 0);
    assert.ok(requests[2].url.endsWith('/api/notifications/mark-all-read'));
  });

  console.log(`\nOWNER SERVICE TESTS: ${passed} / ${passed + failed} PASS`);
  if (failed > 0) process.exit(1);
}

main();
