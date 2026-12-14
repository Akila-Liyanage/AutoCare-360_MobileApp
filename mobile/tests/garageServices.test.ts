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
const { garageService } = require('../src/services/garage.service') as typeof import('../src/services/garage.service');
const { vehiclesService } = require('../src/services/vehicles.service') as typeof import('../src/services/vehicles.service');
const { servicesService } = require('../src/services/services.service') as typeof import('../src/services/services.service');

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
    access_token: 'garage-jwt-token-999',
    expires_in: 3600,
    token_type: 'Bearer',
  });

  await runTest('garageService.getDashboardStats attaches Bearer token and unwraps kpis + recentEntries', async () => {
    nextResponse = {
      status: 200,
      body: {
        success: true,
        data: {
          kpis: [{ id: 'total', label: 'Services Completed', value: '12' }],
          recentEntries: [{ _id: 'sr1', id: 'sr1', serviceType: 'Oil Swap' }],
          garageProfile: { name: 'Colombo Auto Care', city: 'Colombo' },
        },
      },
    };
    const stats = await garageService.getDashboardStats();
    assert.strictEqual(requests[0].method, 'GET');
    assert.strictEqual(requests[0].url, 'http://localhost:5000/api/garage/dashboard-stats');
    assert.strictEqual(requests[0].headers.Authorization, 'Bearer garage-jwt-token-999');
    assert.strictEqual(stats.kpis.length, 1);
    assert.strictEqual(stats.recentEntries.length, 1);
    assert.strictEqual(stats.garageProfile?.name, 'Colombo Auto Care');
  });

  await runTest('garageService.getMyRecords unwraps data.records', async () => {
    nextResponse = {
      status: 200,
      body: {
        success: true,
        count: 1,
        data: { records: [{ _id: 'sr-1', serviceType: 'Brake Service', mileage: 45000 }] },
      },
    };
    const records = await garageService.getMyRecords();
    assert.strictEqual(requests[0].url, 'http://localhost:5000/api/garage/my-records');
    assert.strictEqual(records.length, 1);
    assert.strictEqual(records[0]._id, 'sr-1');
  });

  await runTest('garageService.getProfile and updateProfile use /api/garage/profile', async () => {
    nextResponse = {
      status: 200,
      body: {
        success: true,
        data: {
          profile: {
            id: 'g1',
            fullName: 'Colombo Workshop',
            workshopName: 'Colombo Workshop',
            email: 'garage@test.com',
            phone: '0771234567',
            status: 'active',
            accreditationNumber: 'ACC-01',
            businessRegNumber: 'BR-01',
            city: 'Colombo',
          },
        },
      },
    };
    const profile = await garageService.getProfile();
    assert.strictEqual(requests[0].method, 'GET');
    assert.strictEqual(requests[0].url, 'http://localhost:5000/api/garage/profile');
    assert.strictEqual(profile.workshopName, 'Colombo Workshop');

    nextResponse = {
      status: 200,
      body: {
        success: true,
        data: { user: { ...profile, city: 'Kandy' } },
      },
    };
    const updated = await garageService.updateProfile({ city: 'Kandy' });
    assert.strictEqual(requests[1].method, 'PUT');
    assert.strictEqual(requests[1].url, 'http://localhost:5000/api/garage/profile');
    assert.strictEqual(updated.city, 'Kandy');
  });

  await runTest('garageService.getCustomerVehicles unwraps vehicles + stats', async () => {
    nextResponse = {
      status: 200,
      body: {
        success: true,
        count: 1,
        data: [{ _id: 'v1', registrationNumber: 'WP CAB-1001', manufacturer: 'Toyota', model: 'Prius', currentMileage: 55000 }],
        vehicles: [{ _id: 'v1', registrationNumber: 'WP CAB-1001', manufacturer: 'Toyota', model: 'Prius', currentMileage: 55000 }],
        stats: { vehiclesServiced: 1, verifiedVehicles: 1, pendingOwnerLink: 0, serviceDue: 0 },
      },
    };
    const res = await garageService.getCustomerVehicles();
    assert.strictEqual(requests[0].url, 'http://localhost:5000/api/garage/customer-vehicles');
    assert.strictEqual(res.vehicles.length, 1);
    assert.strictEqual(res.stats?.vehiclesServiced, 1);
  });

  await runTest('vehiclesService.lookupVehicle sends encoded query param to /api/vehicles/lookup', async () => {
    nextResponse = {
      status: 200,
      body: {
        success: true,
        data: {
          vehicle: {
            _id: 'v2',
            registrationNumber: 'WP CAB-2002',
            manufacturer: 'Honda',
            model: 'Fit',
            currentMileage: 32000,
          },
        },
      },
    };
    const found = await vehiclesService.lookupVehicle('WP CAB-2002');
    assert.strictEqual(requests[0].method, 'GET');
    assert.ok(requests[0].url.includes('/api/vehicles/lookup?query=WP'));
    assert.strictEqual(found?.registrationNumber, 'WP CAB-2002');
  });

  await runTest('servicesService.createServiceRecord and updateServiceRecord hit /api/services', async () => {
    nextResponse = {
      status: 201,
      body: {
        success: true,
        data: {
          serviceRecord: {
            _id: 'sr-new',
            vehicleId: 'v1',
            serviceDate: '2026-10-01',
            mileage: 56000,
            serviceType: 'Periodic Service',
            workPerformed: 'Oil and filter swap',
            labourCost: 5000,
            partsCost: 12000,
            totalCost: 17000,
            verificationStatus: 'verified',
          },
        },
      },
    };
    const created = await servicesService.createServiceRecord({
      vehicleId: 'v1',
      serviceDate: '2026-10-01',
      mileage: 56000,
      serviceType: 'Periodic Service',
      workPerformed: 'Oil and filter swap',
      labourCost: 5000,
      partsCost: 12000,
    });
    assert.strictEqual(requests[0].method, 'POST');
    assert.strictEqual(requests[0].url, 'http://localhost:5000/api/services');
    assert.strictEqual(created._id, 'sr-new');

    nextResponse = {
      status: 200,
      body: {
        success: true,
        data: { serviceRecord: { ...created, notes: 'Checked brakes too' } },
      },
    };
    const patched = await servicesService.updateServiceRecord('sr-new', {
      notes: 'Checked brakes too',
    });
    assert.strictEqual(requests[1].method, 'PATCH');
    assert.strictEqual(requests[1].url, 'http://localhost:5000/api/services/sr-new');
    assert.strictEqual(patched.notes, 'Checked brakes too');
  });

  await runTest('garageService quotations CRUD (list, create, updateStatus)', async () => {
    nextResponse = {
      status: 201,
      body: {
        success: true,
        data: {
          quotation: {
            _id: 'q1',
            garageId: 'g1',
            vehicleId: 'v1',
            quotationNumber: 'QT-2026-0001',
            items: [{ description: 'Oil', quantity: 1, unitPrice: 12000, total: 12000 }],
            totalAmount: 12000,
            status: 'sent',
          },
        },
      },
    };
    const q = await garageService.createQuotation({
      vehicleId: 'v1',
      items: [{ description: 'Oil', quantity: 1, unitPrice: 12000, total: 12000 }],
      status: 'sent',
    });
    assert.strictEqual(requests[0].method, 'POST');
    assert.strictEqual(requests[0].url, 'http://localhost:5000/api/garage/quotations');
    assert.strictEqual(q.quotationNumber, 'QT-2026-0001');

    nextResponse = {
      status: 200,
      body: { success: true, data: { quotations: [q] } },
    };
    const list = await garageService.getQuotations();
    assert.strictEqual(requests[1].url, 'http://localhost:5000/api/garage/quotations');
    assert.strictEqual(list.length, 1);

    nextResponse = {
      status: 200,
      body: { success: true, data: { quotation: { ...q, status: 'cancelled' } } },
    };
    const cancelled = await garageService.updateQuotationStatus('q1', 'cancelled');
    assert.strictEqual(requests[2].method, 'PATCH');
    assert.strictEqual(
      requests[2].url,
      'http://localhost:5000/api/garage/quotations/q1/status'
    );
    assert.strictEqual(cancelled.status, 'cancelled');
  });

  await runTest('garageService invoices + service-import token generation', async () => {
    nextResponse = {
      status: 201,
      body: {
        success: true,
        data: {
          invoice: {
            _id: 'inv1',
            garageId: 'g1',
            vehicleId: 'v1',
            invoiceNumber: 'INV-2026-0001',
            items: [{ description: 'Service', quantity: 1, unitPrice: 15000, total: 15000 }],
            labourCost: 5000,
            partsCost: 10000,
            totalAmount: 15000,
          },
        },
      },
    };
    const inv = await garageService.createInvoice({
      vehicleId: 'v1',
      items: [{ description: 'Service', quantity: 1, unitPrice: 15000, total: 15000 }],
      labourCost: 5000,
      partsCost: 10000,
      totalAmount: 15000,
      serviceDate: '2026-10-01',
      mileage: 56000,
      serviceType: 'Periodic Service',
      workPerformed: 'Full service completed',
    });
    assert.strictEqual(requests[0].method, 'POST');
    assert.strictEqual(requests[0].url, 'http://localhost:5000/api/garage/invoices');
    assert.strictEqual(inv.invoiceNumber, 'INV-2026-0001');

    nextResponse = {
      status: 201,
      body: {
        success: true,
        data: {
          token: 'srv-imp-abc123',
          expiresAt: '2026-10-08T00:00:00.000Z',
          invoiceId: 'inv1',
        },
      },
    };
    const tok = await garageService.createServiceImportToken('inv1');
    assert.strictEqual(requests[1].method, 'POST');
    assert.strictEqual(requests[1].url, 'http://localhost:5000/api/service-import/tokens');
    assert.strictEqual(tok.token, 'srv-imp-abc123');
    assert.strictEqual(tok.invoiceId, 'inv1');
  });

  await runTest('garageService expenses and documents', async () => {
    nextResponse = {
      status: 201,
      body: {
        success: true,
        data: {
          expense: {
            _id: 'ge1',
            category: 'Parts & Inventory',
            title: 'Oil filter stock',
            amount: 25000,
            expenseDate: '2026-10-01',
          },
        },
      },
    };
    const createdExp = await garageService.createExpense({
      expenseDate: '2026-10-01',
      category: 'Parts & Inventory',
      title: 'Oil filter stock',
      amount: 25000,
    });
    assert.strictEqual(requests[0].method, 'POST');
    assert.strictEqual(requests[0].url, 'http://localhost:5000/api/garage/expenses');
    assert.strictEqual(createdExp._id, 'ge1');

    nextResponse = {
      status: 200,
      body: { success: true, data: { expenses: [createdExp] } },
    };
    const expenses = await garageService.getExpenses();
    assert.strictEqual(expenses.length, 1);

    nextResponse = {
      status: 200,
      body: {
        success: true,
        data: {
          documents: [
            { id: 'doc1', title: 'Invoice INV-1', type: 'invoice', fileUrl: '/uploads/inv.pdf' },
          ],
        },
      },
    };
    const docs = await garageService.getDocuments();
    assert.strictEqual(requests[2].url, 'http://localhost:5000/api/garage/documents');
    assert.strictEqual(docs.length, 1);
  });

  console.log(`\nGARAGE_SERVICES_TESTS: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
