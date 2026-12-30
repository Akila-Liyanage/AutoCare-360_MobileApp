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
const {
  notificationsService,
  DEFAULT_NOTIFICATION_SETTINGS,
} = require('../src/services/notifications.service') as typeof import('../src/services/notifications.service');
const {
  getNotificationTypeVisual,
  OWNER_NOTIFICATION_TYPE_FILTERS,
  GARAGE_NOTIFICATION_TYPE_FILTERS,
} = require('../src/utils/notifications') as typeof import('../src/utils/notifications');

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
    access_token: 'parity-jwt-token',
    expires_in: 3600,
    token_type: 'Bearer',
  });

  await runTest('notificationsService.getNotificationSettings fetches GET /api/notifications/settings and normalizes all 8 booleans', async () => {
    nextResponse = {
      status: 200,
      body: {
        success: true,
        data: {
          settings: {
            inAppNotifications: true,
            serviceReminders: false,
            documentExpiryAlerts: true,
            emailNotifications: true,
            serviceEmails: false,
            documentExpiryEmails: true,
            quotationEmails: false,
            transferEmails: true,
          },
        },
      },
    };
    const settings = await notificationsService.getNotificationSettings();
    assert.strictEqual(requests[0].method, 'GET');
    assert.strictEqual(
      requests[0].url,
      'http://localhost:5000/api/notifications/settings'
    );
    assert.strictEqual(settings.inAppNotifications, true);
    assert.strictEqual(settings.serviceReminders, false);
    assert.strictEqual(settings.documentExpiryAlerts, true);
    assert.strictEqual(settings.emailNotifications, true);
    assert.strictEqual(settings.serviceEmails, false);
    assert.strictEqual(settings.documentExpiryEmails, true);
    assert.strictEqual(settings.quotationEmails, false);
    assert.strictEqual(settings.transferEmails, true);
  });

  await runTest('notificationsService.updateNotificationSettings sends PATCH /api/notifications/settings and returns updated settings', async () => {
    nextResponse = {
      status: 200,
      body: {
        success: true,
        data: {
          settings: {
            ...DEFAULT_NOTIFICATION_SETTINGS,
            emailNotifications: false,
            quotationEmails: false,
          },
        },
      },
    };
    const updated = await notificationsService.updateNotificationSettings({
      emailNotifications: false,
      quotationEmails: false,
    });
    assert.strictEqual(requests[0].method, 'PATCH');
    assert.strictEqual(
      requests[0].url,
      'http://localhost:5000/api/notifications/settings'
    );
    const parsedBody = JSON.parse(requests[0].body || '{}') as Record<string, unknown>;
    assert.strictEqual(parsedBody.emailNotifications, false);
    assert.strictEqual(parsedBody.quotationEmails, false);
    assert.strictEqual(updated.emailNotifications, false);
    assert.strictEqual(updated.quotationEmails, false);
    assert.strictEqual(updated.inAppNotifications, true);
  });

  await runTest('notificationsService.getUnreadCount & type-filtered getNotifications hit real backend endpoints', async () => {
    nextResponse = {
      status: 200,
      body: { success: true, data: { unreadCount: 4 } },
    };
    const count = await notificationsService.getUnreadCount();
    assert.strictEqual(count, 4);
    assert.strictEqual(
      requests[0].url,
      'http://localhost:5000/api/notifications/unread-count'
    );

    nextResponse = {
      status: 200,
      body: {
        success: true,
        data: {
          notifications: [
            {
              _id: 'n1',
              title: 'Service Record Imported',
              message: 'Owner imported INV-2026-0001',
              type: 'service_import',
              status: 'unread',
              priority: 'normal',
            },
          ],
          unreadCount: 1,
        },
      },
    };
    const res = await notificationsService.getNotifications({
      status: 'unread',
      type: 'service_import',
    });
    assert.ok(requests[1].url.includes('status=unread'));
    assert.ok(requests[1].url.includes('type=service_import'));
    assert.strictEqual(res.unreadCount, 1);
    assert.strictEqual(res.notifications[0].type, 'service_import');
  });

  await runTest('getNotificationTypeVisual maps all 13 authoritative backend notification types cleanly', async () => {
    const allBackendTypes: Array<[string, string]> = [
      ['service', 'Service Record'],
      ['quotation', 'Quotation'],
      ['invoice', 'Invoice'],
      ['service_import', 'QR Service Import'],
      ['transfer', 'Ownership Transfer'],
      ['garage_verification', 'Garage Verification'],
      ['account_status', 'Account Status'],
      ['insurance_expiry', 'Insurance Expiry'],
      ['revenue_license_expiry', 'Revenue Licence'],
      ['emission_test_expiry', 'Emission Test'],
      ['Service reminder', 'Service Reminder'],
      ['Other message', 'Message'],
      ['System notice', 'System Notice'],
    ];

    for (const [rawType, expectedLabel] of allBackendTypes) {
      const visual = getNotificationTypeVisual(rawType);
      assert.strictEqual(visual.label, expectedLabel, `Type ${rawType} label mismatch`);
      assert.ok(visual.icon.length > 0, `Type ${rawType} icon should be non-empty`);
      assert.ok(visual.color.startsWith('#'), `Type ${rawType} color should be hex`);
    }

    // Case-insensitive match
    assert.strictEqual(
      getNotificationTypeVisual('SERVICE_IMPORT').label,
      'QR Service Import'
    );

    // Unknown & empty fallback
    assert.strictEqual(getNotificationTypeVisual('').label, 'Notification');
    assert.strictEqual(getNotificationTypeVisual('custom_alert').label, 'custom_alert');

    // Filter presets contain expected domain types
    assert.ok(GARAGE_NOTIFICATION_TYPE_FILTERS.some((f) => f.value === 'service_import'));
    assert.ok(OWNER_NOTIFICATION_TYPE_FILTERS.some((f) => f.value === 'invoice'));
    assert.ok(OWNER_NOTIFICATION_TYPE_FILTERS.some((f) => f.value === 'insurance_expiry'));
  });

  console.log(`\nNOTIFICATIONS_PARITY_TESTS: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
