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
  ok: (value: unknown, msg?: string) => void;
};

const { storage } = require('../src/utils/storage') as typeof import('../src/utils/storage');
const { adminService } = require('../src/services/admin.service') as typeof import('../src/services/admin.service');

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
    access_token: 'admin-jwt-token-001',
    expires_in: 3600,
    token_type: 'Bearer',
  });

  await runTest('adminService.getStats attaches Bearer token and unwraps counts', async () => {
    nextResponse = {
      status: 200,
      body: {
        success: true,
        data: {
          users: { total: 42, owners: 30, garages: 10, pendingGarages: 3 },
          vehicles: { total: 55 },
          serviceRecords: { total: 120 },
          auditLogs: { total: 310 },
        },
      },
    };
    const stats = await adminService.getStats();
    assert.strictEqual(requests[0].method, 'GET');
    assert.strictEqual(requests[0].url, 'http://localhost:5000/api/admin/stats');
    assert.strictEqual(requests[0].headers.Authorization, 'Bearer admin-jwt-token-001');
    assert.strictEqual(stats.users.total, 42);
    assert.strictEqual(stats.users.pendingGarages, 3);
    assert.strictEqual(stats.vehicles.total, 55);
  });

  await runTest('adminService.getUserAnalytics unwraps overview and cityStats', async () => {
    nextResponse = {
      status: 200,
      body: {
        success: true,
        data: {
          overview: {
            totalUsers: 42,
            totalOwners: 30,
            totalGarages: 10,
            totalAdmins: 2,
            activeUsers: 36,
            pendingUsers: 3,
            suspendedUsers: 3,
            totalVehicles: 55,
            avgVehiclesPerOwner: '1.8',
            activityRate: '86%',
            growthRate: 'Live',
          },
          cityStats: [{ city: 'Colombo', count: 20 }],
        },
      },
    };
    const analytics = await adminService.getUserAnalytics();
    assert.strictEqual(requests[0].url, 'http://localhost:5000/api/admin/user-analytics');
    assert.strictEqual(analytics.overview.activeUsers, 36);
    assert.strictEqual(analytics.cityStats.length, 1);
  });

  await runTest('adminService.getUsers passes role, status, search, page, limit query params', async () => {
    nextResponse = {
      status: 200,
      body: {
        success: true,
        total: 1,
        page: 1,
        totalPages: 1,
        data: {
          users: [
            { _id: 'u1', fullName: 'Kasun', email: 'kasun@test.lk', role: 'owner', status: 'active' },
          ],
        },
      },
    };
    const res = await adminService.getUsers({
      role: 'owner',
      status: 'active',
      search: 'Kasun',
      page: 1,
      limit: 25,
    });
    assert.ok(requests[0].url.includes('/api/admin/users?'));
    assert.ok(requests[0].url.includes('role=owner'));
    assert.ok(requests[0].url.includes('status=active'));
    assert.ok(requests[0].url.includes('search=Kasun'));
    assert.strictEqual(res.users.length, 1);
    assert.strictEqual(res.total, 1);
  });

  await runTest('adminService.createUser posts payload to /api/admin/users', async () => {
    nextResponse = {
      status: 201,
      body: {
        success: true,
        data: {
          user: {
            _id: 'u-new',
            fullName: 'Test Owner',
            email: 'new@test.lk',
            role: 'owner',
            status: 'active',
          },
        },
      },
    };
    const created = await adminService.createUser({
      fullName: 'Test Owner',
      email: 'new@test.lk',
      phone: '0771234567',
      password: 'Password123!',
      role: 'owner',
    });
    assert.strictEqual(requests[0].method, 'POST');
    assert.strictEqual(requests[0].url, 'http://localhost:5000/api/admin/users');
    assert.strictEqual(created._id, 'u-new');
  });

  await runTest('adminService.updateUserStatus patches /api/admin/users/:id/status', async () => {
    nextResponse = {
      status: 200,
      body: {
        success: true,
        data: {
          user: { _id: 'u1', fullName: 'Kasun', email: 'kasun@test.lk', role: 'owner', status: 'suspended' },
        },
      },
    };
    const updated = await adminService.updateUserStatus('u1', 'suspended', 'Policy check');
    assert.strictEqual(requests[0].method, 'PATCH');
    assert.strictEqual(requests[0].url, 'http://localhost:5000/api/admin/users/u1/status');
    assert.strictEqual(updated.status, 'suspended');
  });

  await runTest('adminService.updateUserRole patches /api/admin/users/:id/role', async () => {
    nextResponse = {
      status: 200,
      body: {
        success: true,
        data: {
          user: { _id: 'u1', fullName: 'Kasun', email: 'kasun@test.lk', role: 'garage', status: 'active' },
        },
      },
    };
    const updated = await adminService.updateUserRole('u1', 'garage');
    assert.strictEqual(requests[0].method, 'PATCH');
    assert.strictEqual(requests[0].url, 'http://localhost:5000/api/admin/users/u1/role');
    assert.strictEqual(updated.role, 'garage');
  });

  await runTest('adminService.deleteUser sends DELETE /api/admin/users/:id', async () => {
    nextResponse = {
      status: 200,
      body: { success: true, message: 'User removed.' },
    };
    const res = await adminService.deleteUser('u1');
    assert.strictEqual(requests[0].method, 'DELETE');
    assert.strictEqual(requests[0].url, 'http://localhost:5000/api/admin/users/u1');
    assert.strictEqual(res.message, 'User removed.');
  });

  await runTest('adminService.getGarages, verifyGarage, and updateGarageStatus hit /api/admin/garages/*', async () => {
    nextResponse = {
      status: 200,
      body: {
        success: true,
        count: 1,
        data: {
          garages: [
            {
              _id: 'g1',
              fullName: 'Pending Workshop',
              workshopName: 'Pending Workshop',
              email: 'g1@test.lk',
              role: 'garage',
              status: 'pending',
            },
          ],
        },
      },
    };
    const list = await adminService.getGarages({ status: 'pending' });
    assert.ok(requests[0].url.includes('/api/admin/garages?status=pending'));
    assert.strictEqual(list.length, 1);

    nextResponse = {
      status: 200,
      body: {
        success: true,
        data: { garage: { _id: 'g1', fullName: 'Pending Workshop', email: 'g1@test.lk', role: 'garage', status: 'active' } },
      },
    };
    const verified = await adminService.verifyGarage('g1');
    assert.strictEqual(requests[1].method, 'PATCH');
    assert.strictEqual(requests[1].url, 'http://localhost:5000/api/admin/garages/g1/verify');
    assert.strictEqual(verified.status, 'active');

    nextResponse = {
      status: 200,
      body: {
        success: true,
        data: {
          garage: {
            _id: 'g1',
            fullName: 'Pending Workshop',
            email: 'g1@test.lk',
            role: 'garage',
            status: 'suspended',
            rejectionReason: 'Incomplete BR document',
          },
        },
      },
    };
    const suspended = await adminService.updateGarageStatus(
      'g1',
      'suspended',
      'Incomplete BR document'
    );
    assert.strictEqual(requests[2].method, 'PATCH');
    assert.strictEqual(requests[2].url, 'http://localhost:5000/api/admin/garages/g1/status');
    assert.ok(requests[2].body?.includes('rejectionReason'));
    assert.strictEqual(suspended.status, 'suspended');
  });

  await runTest('adminService.getAuditLogs passes action + pagination and unwraps logs', async () => {
    nextResponse = {
      status: 200,
      body: {
        success: true,
        total: 1,
        page: 1,
        totalPages: 1,
        data: {
          logs: [
            {
              _id: 'al1',
              action: 'ADMIN_VERIFY_GARAGE',
              actorName: 'System Admin',
              actorRole: 'admin',
              createdAt: '2026-10-01T10:00:00Z',
            },
          ],
        },
      },
    };
    const res = await adminService.getAuditLogs({
      action: 'ADMIN_VERIFY_GARAGE',
      page: 1,
      limit: 30,
    });
    assert.ok(requests[0].url.includes('/api/admin/audit-logs?'));
    assert.ok(requests[0].url.includes('action=ADMIN_VERIFY_GARAGE'));
    assert.strictEqual(res.logs.length, 1);
    assert.strictEqual(res.total, 1);
  });

  console.log(`\nADMIN_SERVICES_TESTS: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
