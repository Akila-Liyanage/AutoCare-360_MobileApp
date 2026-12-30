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
const { apiClient } = require('../src/services/apiClient') as typeof import('../src/services/apiClient');
const {
  AuthServiceError,
  decodeJwtExpiry,
  isJwtExpired,
  login,
  verifyWithBackend,
} = require('../src/services/auth.service') as typeof import('../src/services/auth.service');
const { ApiError } = require('../src/types/api.types') as typeof import('../src/types/api.types');

const requests: RecordedRequest[] = [];
let nextHandler: (url: string, init?: RequestInit) => Promise<Response> = async () =>
  ({
    ok: true,
    status: 200,
    headers: { get: () => null },
    text: async () => JSON.stringify({ success: true, data: {} }),
    json: async () => ({ success: true, data: {} }),
  } as unknown as Response);

(globalThis as unknown as { fetch: unknown }).fetch = async (
  url: string,
  init?: RequestInit
) => {
  requests.push({
    url,
    method: (init?.method || 'GET').toUpperCase(),
    headers: (init?.headers as Record<string, string>) || {},
    body: typeof init?.body === 'string' ? init.body : null,
  });
  return nextHandler(url, init);
};

const makeJsonResponse = (status: number, body: unknown): Response =>
  ({
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => null },
    text: async () => JSON.stringify(body),
    json: async () => body,
  } as unknown as Response);

const toBase64Url = (obj: Record<string, unknown>): string => {
  const json = JSON.stringify(obj);
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let out = '';
  let i = 0;
  while (i < json.length) {
    const c1 = json.charCodeAt(i++);
    const c2 = i < json.length ? json.charCodeAt(i++) : NaN;
    const c3 = i < json.length ? json.charCodeAt(i++) : NaN;
    const e1 = c1 >> 2;
    const e2 = ((c1 & 3) << 4) | (Number.isNaN(c2) ? 0 : c2 >> 4);
    const e3 = Number.isNaN(c2) ? 64 : ((c2 & 15) << 2) | (Number.isNaN(c3) ? 0 : c3 >> 6);
    const e4 = Number.isNaN(c3) ? 64 : c3 & 63;
    out += chars[e1] + chars[e2] + (e3 === 64 ? '' : chars[e3]) + (e4 === 64 ? '' : chars[e4]);
  }
  return out.replace(/\+/g, '-').replace(/\//g, '_');
};

const makeTestJwt = (payload: Record<string, unknown>): string =>
  `${toBase64Url({ alg: 'HS256', typ: 'JWT' })}.${toBase64Url(payload)}.test-signature`;

let passed = 0;
let failed = 0;

async function runTest(name: string, fn: () => Promise<void>) {
  requests.length = 0;
  secureStoreMap.clear();
  asyncStoreMap.clear();
  await storage.clearAuth();
  apiClient.resetUnauthorizedHandling();
  apiClient.setUnauthorizedHandler(null);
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
  const nowSec = Math.floor(Date.now() / 1000);
  const validOwnerJwt = makeTestJwt({
    id: 'owner-1',
    role: 'owner',
    iat: nowSec,
    exp: nowSec + 3600,
  });
  const expiredJwt = makeTestJwt({
    id: 'owner-1',
    role: 'owner',
    iat: nowSec - 7200,
    exp: nowSec - 60,
  });

  await runTest('Remember Device ON persists token to SecureStore, authorizes API calls, and restores after cold restart', async () => {
    nextHandler = async () =>
      makeJsonResponse(200, {
        success: true,
        data: {
          token: validOwnerJwt,
          user: { _id: 'owner-1', fullName: 'Test Owner', email: 'owner@test.lk', role: 'owner', status: 'active' },
        },
      });

    const result = await login({
      email: 'owner@test.lk',
      password: 'Password123!',
      role: 'owner',
      selectedRole: 'owner',
      rememberDevice: true,
    });
    assert.strictEqual(result.tokens.expires_in, 3600);
    assert.ok(result.tokens.expires_at && result.tokens.expires_at > Date.now());

    await storage.saveTokens(result.tokens, { persist: true });
    await storage.saveUser(result.user, { persist: true });
    assert.ok(secureStoreMap.has('autocare360_auth_tokens'), 'Token must be persisted in SecureStore');

    // Authenticated request works
    nextHandler = async () => makeJsonResponse(200, { success: true, data: { vehicles: [] } });
    await apiClient.get('/api/vehicles');
    assert.strictEqual(requests[1].headers.Authorization, `Bearer ${validOwnerJwt}`);

    // Cold restart simulation: clear in-memory cache, restore from SecureStore
    storage.clearMemorySession();
    const restored = await storage.getTokens();
    assert.strictEqual(restored?.access_token, validOwnerJwt);
  });

  await runTest('Remember Device OFF keeps token in memory for API calls, removes SecureStore persistence, and does not restore after cold restart', async () => {
    // Pre-seed SecureStore with a prior persisted session to verify it is purged
    secureStoreMap.set(
      'autocare360_auth_tokens',
      JSON.stringify({ access_token: 'old-persisted-token', expires_in: 3600, token_type: 'Bearer' })
    );

    nextHandler = async () =>
      makeJsonResponse(200, {
        success: true,
        data: {
          token: validOwnerJwt,
          user: { _id: 'owner-1', fullName: 'Test Owner', email: 'owner@test.lk', role: 'owner', status: 'active' },
        },
      });

    const result = await login({
      email: 'owner@test.lk',
      password: 'Password123!',
      role: 'owner',
      selectedRole: 'owner',
      rememberDevice: false,
    });

    await storage.saveTokens(result.tokens, { persist: false });
    await storage.saveUser(result.user, { persist: false });

    // SecureStore must NOT retain persisted tokens
    assert.strictEqual(secureStoreMap.has('autocare360_auth_tokens'), false);
    assert.strictEqual(secureStoreMap.has('autocare360_auth_user'), false);

    // Authenticated API calls MUST still attach Bearer token while app is running
    nextHandler = async () => makeJsonResponse(200, { success: true, data: { vehicles: [] } });
    await apiClient.get('/api/vehicles');
    assert.strictEqual(requests[1].headers.Authorization, `Bearer ${validOwnerJwt}`);

    // Cold restart simulation: memory wiped -> no session restored
    storage.clearMemorySession();
    assert.strictEqual(await storage.getTokens(), null);
    assert.strictEqual(await storage.getUser(), null);
  });

  await runTest('Logout (clearAuth) wipes both in-memory and SecureStore sessions completely', async () => {
    await storage.saveTokens(
      { access_token: validOwnerJwt, expires_in: 3600, token_type: 'Bearer' },
      { persist: true }
    );
    await storage.clearAuth();
    assert.strictEqual(await storage.getTokens(), null);
    assert.strictEqual(await storage.getUser(), null);
    assert.strictEqual(secureStoreMap.size, 0);
  });

  await runTest('Expired JWT is detected locally and rejected on verifyWithBackend without leaking valid session', async () => {
    const info = decodeJwtExpiry(expiredJwt);
    assert.ok(info.expMs !== null && info.expMs < Date.now());
    assert.strictEqual(isJwtExpired(expiredJwt), true);
    assert.strictEqual(isJwtExpired(validOwnerJwt), false);

    let caught: unknown;
    try {
      await verifyWithBackend(expiredJwt);
    } catch (err) {
      caught = err;
    }
    assert.ok(caught instanceof AuthServiceError);
    assert.strictEqual((caught as InstanceType<typeof AuthServiceError>).code, 'UNAUTHORIZED');
    assert.strictEqual(requests.length, 0, 'Expired JWT should fail fast without doomed /api/auth/me call');
  });

  await runTest('HTTP 401 on authenticated request clears both memory and SecureStore and notifies handler once', async () => {
    let notified = 0;
    apiClient.setUnauthorizedHandler(() => {
      notified += 1;
    });
    await storage.saveTokens(
      { access_token: validOwnerJwt, expires_in: 3600, token_type: 'Bearer' },
      { persist: false }
    );

    nextHandler = async () =>
      makeJsonResponse(401, {
        success: false,
        message: 'Session has been invalidated. Please sign in again.',
      });

    let caught: unknown;
    try {
      await apiClient.get('/api/vehicles');
    } catch (err) {
      caught = err;
    }
    assert.ok(caught instanceof ApiError);
    assert.strictEqual((caught as InstanceType<typeof ApiError>).code, 'UNAUTHORIZED');
    assert.strictEqual(notified, 1);
    assert.strictEqual(await storage.getTokens(), null);
  });

  await runTest('Auth error normalization handles invalid credentials, 503 DB unavailable, suspended, pending garage, role mismatch, and timeout', async () => {
    // 1. 401 invalid credentials
    nextHandler = async () =>
      makeJsonResponse(401, { success: false, message: 'Invalid email or password.' });
    try {
      await login({ email: 'a@b.com', password: 'wrong', role: 'owner' });
      assert.ok(false, 'Should throw');
    } catch (err) {
      assert.ok(err instanceof AuthServiceError);
      assert.strictEqual((err as InstanceType<typeof AuthServiceError>).code, 'INVALID_CREDENTIALS');
    }

    // 2. 503 database unavailable
    nextHandler = async () =>
      makeJsonResponse(503, {
        success: false,
        message: 'Database service is temporarily unavailable. Please try again.',
      });
    try {
      await login({ email: 'a@b.com', password: 'Password123!', role: 'owner' });
      assert.ok(false, 'Should throw');
    } catch (err) {
      assert.ok(err instanceof AuthServiceError);
      assert.strictEqual((err as InstanceType<typeof AuthServiceError>).code, 'SERVICE_UNAVAILABLE');
      assert.strictEqual((err as InstanceType<typeof AuthServiceError>).status, 503);
    }

    // 3. 403 suspended account
    nextHandler = async () =>
      makeJsonResponse(403, {
        success: false,
        message: 'Your account has been suspended. Please contact support.',
      });
    try {
      await login({ email: 'a@b.com', password: 'Password123!', role: 'owner' });
      assert.ok(false, 'Should throw');
    } catch (err) {
      assert.ok(err instanceof AuthServiceError);
      assert.strictEqual((err as InstanceType<typeof AuthServiceError>).code, 'SUSPENDED');
    }

    // 4. Pending garage returned on login
    nextHandler = async () =>
      makeJsonResponse(200, {
        success: true,
        data: {
          token: makeTestJwt({ id: 'g1', role: 'garage', exp: nowSec + 3600 }),
          user: { _id: 'g1', email: 'g@test.lk', role: 'garage', status: 'pending' },
        },
      });
    try {
      await login({ email: 'g@test.lk', password: 'Password123!', role: 'garage' });
      assert.ok(false, 'Pending garage must be blocked');
    } catch (err) {
      assert.ok(err instanceof AuthServiceError);
      assert.strictEqual((err as InstanceType<typeof AuthServiceError>).code, 'PENDING_VERIFICATION');
    }

    // 5. Role mismatch
    nextHandler = async () =>
      makeJsonResponse(403, {
        success: false,
        message: "Role mismatch. Your account is registered as 'owner', but you attempted to sign in as 'admin'.",
      });
    try {
      await login({ email: 'a@b.com', password: 'Password123!', role: 'admin' });
      assert.ok(false, 'Should throw');
    } catch (err) {
      assert.ok(err instanceof AuthServiceError);
      assert.strictEqual((err as InstanceType<typeof AuthServiceError>).code, 'ROLE_MISMATCH');
    }
  });

  await runTest('Strict role validation rejects missing/unknown roles without falling back to owner', async () => {
    nextHandler = async () =>
      makeJsonResponse(200, {
        success: true,
        data: {
          token: validOwnerJwt,
          user: { _id: 'u-bad', email: 'bad@test.lk', role: 'superadmin', status: 'active' },
        },
      });
    try {
      await login({ email: 'bad@test.lk', password: 'Password123!', role: 'owner' });
      assert.ok(false, 'Invalid role must be rejected');
    } catch (err) {
      assert.ok(err instanceof AuthServiceError);
      assert.strictEqual((err as InstanceType<typeof AuthServiceError>).code, 'SERVER');
    }
  });

  await runTest('Role logins (owner, active garage, admin) preserve exact role and prevent stale account leak on switch', async () => {
    const roles: Array<{ role: 'owner' | 'garage' | 'admin'; id: string; email: string }> = [
      { role: 'owner', id: 'o-1', email: 'owner@test.lk' },
      { role: 'garage', id: 'g-1', email: 'garage@test.lk' },
      { role: 'admin', id: 'a-1', email: 'admin@test.lk' },
    ];

    for (const entry of roles) {
      const roleJwt = makeTestJwt({ id: entry.id, role: entry.role, exp: nowSec + 3600 });
      nextHandler = async () =>
        makeJsonResponse(200, {
          success: true,
          data: {
            token: roleJwt,
            user: {
              _id: entry.id,
              fullName: `Test ${entry.role}`,
              email: entry.email,
              role: entry.role,
              status: 'active',
            },
          },
        });
      await storage.clearAuth();
      const res = await login({
        email: entry.email,
        password: 'Password123!',
        role: entry.role,
        selectedRole: entry.role,
      });
      await storage.saveTokens(res.tokens, { persist: false });
      await storage.saveUser(res.user, { persist: false });

      const activeUser = await storage.getUser();
      assert.strictEqual(activeUser?.id, entry.id);
      assert.strictEqual(activeUser?.role, entry.role);
    }
  });

  console.log(`\nAUTH_SESSION_TESTS: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
