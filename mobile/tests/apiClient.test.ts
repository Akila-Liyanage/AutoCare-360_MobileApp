/* eslint-disable @typescript-eslint/no-var-requires */
declare const require: (id: string) => any;
declare const process: { exit: (code?: number) => never };

// Patch React Native / Expo native modules before importing apiClient & auth.service in Node
const NodeModule = require('module');
const origLoad = NodeModule._load;
NodeModule._load = function patchedLoad(
  request: string,
  parent: unknown,
  isMain: boolean
) {
  if (request === 'react-native') {
    return { Platform: { OS: 'ios' } };
  }
  if (request === '@react-native-async-storage/async-storage') {
    return {
      default: {
        getItem: async () => null,
        setItem: async () => undefined,
        multiRemove: async () => undefined,
      },
    };
  }
  if (request === 'expo-secure-store') {
    return {
      isAvailableAsync: async () => true,
      getItemAsync: async () => null,
      setItemAsync: async () => undefined,
      deleteItemAsync: async () => undefined,
    };
  }
  return origLoad.apply(this, [request, parent, isMain]);
};

import type { ApiError as ApiErrorType } from '../src/types/api.types';

const { buildApiUrl, createApiClient } = require('../src/services/apiClient') as typeof import('../src/services/apiClient');
const { ApiError } = require('../src/types/api.types') as typeof import('../src/types/api.types');

const assertEqual = <T>(actual: T, expected: T, message?: string) => {
  if (actual !== expected) {
    throw new Error(
      `${message || 'Assertion failed'}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`
    );
  }
};

const assertDeepEqual = (actual: unknown, expected: unknown, message?: string) => {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(
      `${message || 'Deep assertion failed'}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`
    );
  }
};

const assertRejectsApiError = async (
  fn: () => Promise<unknown>,
  validate: (err: ApiErrorType) => void
) => {
  let caught: unknown;
  try {
    await fn();
  } catch (err) {
    caught = err;
  }
  if (!(caught instanceof ApiError)) {
    throw new Error(`Expected ApiError, got ${String(caught)}`);
  }
  validate(caught);
};

const makeMockResponse = (
  status: number,
  body: unknown = undefined,
  headersMap: Record<string, string> = {}
): Response => {
  const rawText =
    body === undefined
      ? ''
      : typeof body === 'string'
      ? body
      : JSON.stringify(body);
  const lowerHeaders = Object.fromEntries(
    Object.entries(headersMap).map(([k, v]) => [k.toLowerCase(), v])
  );

  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (key: string) => lowerHeaders[key.toLowerCase()] ?? null,
    },
    text: async () => rawText,
    json: async () => JSON.parse(rawText),
    blob: async () => rawText as any,
  } as unknown as Response;
};

let passed = 0;
let total = 0;

async function test(name: string, fn: () => Promise<void> | void) {
  total += 1;
  try {
    await fn();
    passed += 1;
    console.log(`PASS [${passed}]: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name}`, err);
    throw err;
  }
}

async function run() {
  // 1. GET request + Bearer token attached
  await test('GET request attaches Bearer token and parses JSON', async () => {
    let seenUrl = '';
    let seenInit: RequestInit | undefined;
    const client = createApiClient({
      getBaseUrl: () => ({ url: 'http://api.test:5000', configured: true }),
      getAccessToken: async () => 'jwt-abc-123',
      fetchFn: (async (url: string, init?: RequestInit) => {
        seenUrl = url;
        seenInit = init;
        return makeMockResponse(200, { success: true, data: { ok: true } });
      }) as typeof fetch,
    });

    const data = await client.get<{ success: boolean; data: { ok: boolean } }>(
      '/api/vehicles'
    );
    assertEqual(seenUrl, 'http://api.test:5000/api/vehicles');
    assertEqual(seenInit?.method, 'GET');
    assertEqual(
      (seenInit?.headers as Record<string, string>).Authorization,
      'Bearer jwt-abc-123'
    );
    assertEqual(data.data.ok, true);
  });

  // 2. POST JSON request
  await test('POST JSON request serializes body and sets application/json', async () => {
    let seenInit: RequestInit | undefined;
    const client = createApiClient({
      getBaseUrl: () => ({ url: 'http://api.test:5000', configured: true }),
      getAccessToken: async () => 'jwt-post',
      fetchFn: (async (_url: string, init?: RequestInit) => {
        seenInit = init;
        return makeMockResponse(201, { success: true, id: 'veh-1' });
      }) as typeof fetch,
    });

    const res = await client.post<{ success: boolean; id: string }>(
      '/api/vehicles',
      { registrationNumber: 'WP ABC-1234', mileage: 85000 }
    );
    assertEqual(seenInit?.method, 'POST');
    assertEqual(
      (seenInit?.headers as Record<string, string>)['Content-Type'],
      'application/json'
    );
    assertEqual(
      seenInit?.body,
      JSON.stringify({ registrationNumber: 'WP ABC-1234', mileage: 85000 })
    );
    assertEqual(res.id, 'veh-1');
  });

  // 3. PUT / PATCH / DELETE methods
  await test('PUT, PATCH, and DELETE methods work properly', async () => {
    const methods: string[] = [];
    const client = createApiClient({
      getBaseUrl: () => ({ url: 'http://api.test:5000', configured: true }),
      getAccessToken: async () => 'jwt-crud',
      fetchFn: (async (_url: string, init?: RequestInit) => {
        methods.push(String(init?.method));
        return makeMockResponse(200, { ok: true });
      }) as typeof fetch,
    });

    await client.put('/api/garage/profile', { workshopName: 'Workshop' });
    await client.patch('/api/auth/profile', { fullName: 'Owner' });
    await client.delete('/api/notifications/123');
    assertDeepEqual(methods, ['PUT', 'PATCH', 'DELETE']);
  });

  // 4. Public request omits Authorization header
  await test('Public request (skipAuth: true) omits Authorization header', async () => {
    let tokenReadCount = 0;
    let seenHeaders: Record<string, string> = {};
    const client = createApiClient({
      getBaseUrl: () => ({ url: 'http://api.test:5000', configured: true }),
      getAccessToken: async () => {
        tokenReadCount += 1;
        return 'secret-token';
      },
      fetchFn: (async (_url: string, init?: RequestInit) => {
        seenHeaders = (init?.headers as Record<string, string>) || {};
        return makeMockResponse(200, { success: true });
      }) as typeof fetch,
    });

    await client.post(
      '/api/auth/login',
      { email: 'a@b.com', password: 'Password1!' },
      { skipAuth: true }
    );
    assertEqual(tokenReadCount, 0);
    assertEqual(seenHeaders.Authorization, undefined);
  });

  // 5. FormData does not force JSON Content-Type and preserves Bearer token
  await test('FormData request omits manual Content-Type and preserves Bearer auth', async () => {
    let seenHeaders: Record<string, string> = {};
    let seenBody: unknown;
    const client = createApiClient({
      getBaseUrl: () => ({ url: 'http://api.test:5000', configured: true }),
      getAccessToken: async () => 'jwt-upload',
      fetchFn: (async (_url: string, init?: RequestInit) => {
        seenHeaders = (init?.headers as Record<string, string>) || {};
        seenBody = init?.body;
        return makeMockResponse(200, { success: true });
      }) as typeof fetch,
    });

    const fd = new FormData();
    fd.append('title', 'Service Invoice');
    await client.post('/api/documents', fd, {
      headers: { 'Content-Type': 'application/json' },
    });

    assertEqual(seenBody, fd);
    assertEqual(seenHeaders['Content-Type'], undefined);
    assertEqual(seenHeaders.Authorization, 'Bearer jwt-upload');
  });

  // 6. Query parameter encoding
  await test('Query parameters are safely URL-encoded and omit null/undefined', () => {
    const url = buildApiUrl('http://api.test:5000/', '/api/expenses', {
      page: 2,
      limit: 20,
      search: 'brake & pads / 100%',
      vehicleId: 'veh-123',
      status: undefined,
      unused: null,
      tag: ['oem', 'high priority'],
    });
    assertEqual(
      url,
      'http://api.test:5000/api/expenses?page=2&limit=20&search=brake%20%26%20pads%20%2F%20100%25&vehicleId=veh-123&tag=oem&tag=high%20priority'
    );
  });

  // 7. Timeout (AbortController)
  await test('Request timeout aborts via AbortController and throws ApiError TIMEOUT', async () => {
    const client = createApiClient({
      getBaseUrl: () => ({ url: 'http://api.test:5000', configured: true }),
      getAccessToken: async () => null,
      defaultTimeoutMs: 60,
      fetchFn: ((_url: string, init?: RequestInit) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const abortErr = new Error('The operation was aborted');
            abortErr.name = 'AbortError';
            reject(abortErr);
          });
        })) as typeof fetch,
    });

    await assertRejectsApiError(
      () => client.get('/api/vehicles'),
      (err) => {
        assertEqual(err.code, 'TIMEOUT');
        assertEqual(err.isTimeout, true);
      }
    );
  });

  // 8. Network failure
  await test('Network failure throws normalized ApiError NETWORK', async () => {
    const client = createApiClient({
      getBaseUrl: () => ({ url: 'http://api.test:5000', configured: true }),
      getAccessToken: async () => null,
      fetchFn: (async () => {
        throw new TypeError('Network request failed');
      }) as typeof fetch,
    });

    await assertRejectsApiError(
      () => client.get('/api/vehicles'),
      (err) => {
        assertEqual(err.code, 'NETWORK');
        assertEqual(err.isNetworkError, true);
      }
    );
  });

  // 9–14. HTTP error normalization: 400, 403, 404, 409, 429, 500
  const statusCases: Array<[number, string, string]> = [
    [400, 'VALIDATION', 'Invalid vehicle registration format.'],
    [403, 'FORBIDDEN', 'Garage account is not active.'],
    [404, 'NOT_FOUND', 'Vehicle not found.'],
    [409, 'CONFLICT', 'Email already registered.'],
    [429, 'RATE_LIMITED', 'Too many requests, try again later.'],
    [500, 'SERVER', 'Internal server error'],
  ];

  for (const [status, expectedCode, message] of statusCases) {
    await test(`HTTP ${status} normalizes to ${expectedCode}`, async () => {
      let unauthorizedCalled = 0;
      let clearCalled = 0;
      const client = createApiClient({
        getBaseUrl: () => ({ url: 'http://api.test:5000', configured: true }),
        getAccessToken: async () => 'jwt-active',
        clearStoredAuth: async () => {
          clearCalled += 1;
        },
        fetchFn: (async () =>
          makeMockResponse(status, { success: false, message })) as typeof fetch,
      });
      client.setUnauthorizedHandler(() => {
        unauthorizedCalled += 1;
      });

      await assertRejectsApiError(
        () => client.get('/api/test'),
        (err) => {
          assertEqual(err.status, status);
          assertEqual(err.code, expectedCode);
          assertEqual(err.message, message);
        }
      );

      assertEqual(unauthorizedCalled, 0);
      assertEqual(clearCalled, 0);
    });
  }

  // 15. 204 No Content response
  await test('HTTP 204 response resolves cleanly to undefined', async () => {
    const client = createApiClient({
      getBaseUrl: () => ({ url: 'http://api.test:5000', configured: true }),
      getAccessToken: async () => 'jwt-204',
      fetchFn: (async () => makeMockResponse(204)) as typeof fetch,
    });

    const result = await client.delete('/api/share-links/123');
    assertEqual(result, undefined);
  });

  // 16. Global 401 callback called exactly once across concurrent 401s, then re-armed
  await test('HTTP 401 clears auth and invokes global unauthorized callback exactly once', async () => {
    let unauthorizedCalls = 0;
    let clearCalls = 0;
    const client = createApiClient({
      getBaseUrl: () => ({ url: 'http://api.test:5000', configured: true }),
      getAccessToken: async () => 'expired-jwt',
      clearStoredAuth: async () => {
        clearCalls += 1;
      },
      fetchFn: (async () =>
        makeMockResponse(401, {
          success: false,
          message: 'Session has been invalidated. Please sign in again.',
        })) as typeof fetch,
    });

    client.setUnauthorizedHandler(() => {
      unauthorizedCalls += 1;
    });

    const results = await Promise.allSettled([
      client.get('/api/vehicles'),
      client.get('/api/expenses'),
      client.get('/api/notifications'),
    ]);

    for (const r of results) {
      assertEqual(r.status, 'rejected');
      if (r.status === 'rejected') {
        assertEqual(r.reason instanceof ApiError, true);
        assertEqual(r.reason.code, 'UNAUTHORIZED');
        assertEqual(r.reason.status, 401);
      }
    }
    assertEqual(unauthorizedCalls, 1, 'Global 401 callback must run exactly once');
    assertEqual(clearCalls, 1, 'Stored auth must be cleared exactly once');

    client.resetUnauthorizedHandling();
    await assertRejectsApiError(
      () => client.get('/api/vehicles'),
      (err) => {
        assertEqual(err.code, 'UNAUTHORIZED');
      }
    );
    assertEqual(unauthorizedCalls, 2);
    assertEqual(clearCalls, 2);
  });

  // 17. Unconfigured API base URL returns CONFIG error
  await test('Unconfigured API base URL throws ApiError CONFIG', async () => {
    const client = createApiClient({
      getBaseUrl: () => ({ url: '', configured: false }),
      getAccessToken: async () => null,
    });

    await assertRejectsApiError(
      () => client.get('/api/vehicles'),
      (err) => {
        assertEqual(err.code, 'CONFIG');
      }
    );
  });

  // 18. Trailing /api in base URL does not double-prefix /api/* paths
  await test('buildApiUrl deduplicates trailing /api base URL with /api/* path', () => {
    assertEqual(
      buildApiUrl('http://172.20.10.3:5000/api', '/api/auth/login'),
      'http://172.20.10.3:5000/api/auth/login'
    );
    assertEqual(
      buildApiUrl('http://172.20.10.3:5000/api/', '/api/vehicles', { limit: 10 }),
      'http://172.20.10.3:5000/api/vehicles?limit=10'
    );
  });

  console.log(`\nALL_APICLIENT_TESTS_PASSED=${passed}/${total}`);
}

run().catch((err) => {
  console.error('APICLIENT TESTS FAILED:', err);
  process.exit(1);
});
