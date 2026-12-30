/* eslint-disable @typescript-eslint/no-var-requires */
declare const require: (id: string) => unknown;
declare const process: { env: Record<string, string | undefined>; exit: (code: number) => void };
process.env.EXPO_PUBLIC_API_BASE_URL = 'http://localhost:5000';

interface RecordedRequest {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: unknown;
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

// Lightweight FormData test polyfill for Node environment where React Native file parts are plain objects
class TestFormData {
  entriesList: Array<[string, unknown]> = [];
  append(key: string, value: unknown) {
    this.entriesList.push([key, value]);
  }
  getAll(key: string): unknown[] {
    return this.entriesList.filter(([k]) => k === key).map(([, v]) => v);
  }
}
(globalThis as unknown as { FormData: unknown }).FormData = TestFormData;

const assert = require('assert') as {
  strictEqual: (actual: unknown, expected: unknown, msg?: string) => void;
  ok: (value: unknown, msg?: string) => void;
};

const { storage } = require('../src/utils/storage') as typeof import('../src/utils/storage');
const {
  buildServiceImportQrPayload,
  parseServiceImportQrPayload,
  isValidServiceImportToken,
} = require('../src/utils/qr') as typeof import('../src/utils/qr');
const {
  validateImageAsset,
  validateServiceAttachmentAsset,
  validateDocumentAsset,
  buildSingleFileFormData,
  buildServiceUploadFormData,
  MAX_IMAGE_BYTES,
  MAX_DOCUMENT_BYTES,
} = require('../src/utils/media') as typeof import('../src/utils/media');
const { serviceImportService } = require('../src/services/serviceImport.service') as typeof import('../src/services/serviceImport.service');
const { documentsService } = require('../src/services/documents.service') as typeof import('../src/services/documents.service');
const { vehiclesService } = require('../src/services/vehicles.service') as typeof import('../src/services/vehicles.service');
const authService = require('../src/services/auth.service') as typeof import('../src/services/auth.service');

const requests: RecordedRequest[] = [];
let nextResponse: { status: number; body: unknown } = {
  status: 200,
  body: { success: true, data: {} },
};

(globalThis as unknown as { fetch: unknown }).fetch = async (
  url: string,
  init?: { method?: string; headers?: Record<string, string>; body?: unknown }
) => {
  requests.push({
    url,
    method: (init?.method || 'GET').toUpperCase(),
    headers: init?.headers || {},
    body: init?.body ?? null,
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

const VALID_HEX_TOKEN = 'a'.repeat(32) + '0123456789abcdef0123456789abcdef';

async function main() {
  await storage.saveTokens({
    access_token: 'owner-jwt-token-phase-f',
    expires_in: 3600,
    token_type: 'Bearer',
  });

  await runTest('QR builder encodes opaque autocare360:// deep-link with no PII', async () => {
    const payload = buildServiceImportQrPayload(VALID_HEX_TOKEN);
    assert.strictEqual(payload, `autocare360://service-import/${VALID_HEX_TOKEN}`);
    assert.strictEqual(isValidServiceImportToken(VALID_HEX_TOKEN), true);
  });

  await runTest('QR parser accepts raw 64-hex, custom scheme, service-import, and Web Garage service-history/services URLs', async () => {
    const r1 = parseServiceImportQrPayload(VALID_HEX_TOKEN.toUpperCase());
    assert.strictEqual(r1.valid, true);
    if (r1.valid) assert.strictEqual(r1.token, VALID_HEX_TOKEN);

    const r2 = parseServiceImportQrPayload(`autocare360://service-import/${VALID_HEX_TOKEN}`);
    assert.strictEqual(r2.valid, true);
    if (r2.valid) assert.strictEqual(r2.token, VALID_HEX_TOKEN);

    const r2q = parseServiceImportQrPayload(`autocare360://service-import?token=${VALID_HEX_TOKEN}`);
    assert.strictEqual(r2q.valid, true);
    if (r2q.valid) assert.strictEqual(r2q.token, VALID_HEX_TOKEN);

    const r3 = parseServiceImportQrPayload(
      `https://autocare360.lk/service-import?token=${VALID_HEX_TOKEN}`
    );
    assert.strictEqual(r3.valid, true);
    if (r3.valid) assert.strictEqual(r3.token, VALID_HEX_TOKEN);

    const r4 = parseServiceImportQrPayload(
      `https://autocare360.lk/app/service-import/${VALID_HEX_TOKEN}`
    );
    assert.strictEqual(r4.valid, true);
    if (r4.valid) assert.strictEqual(r4.token, VALID_HEX_TOKEN);

    // Web Garage QR format: /service-history?importToken=<64-hex>
    const r5 = parseServiceImportQrPayload(
      `http://localhost:5173/service-history?importToken=${VALID_HEX_TOKEN}`
    );
    assert.strictEqual(r5.valid, true);
    if (r5.valid) assert.strictEqual(r5.token, VALID_HEX_TOKEN);

    // Web alternate route: /services?importToken=<64-hex>
    const r6 = parseServiceImportQrPayload(
      `https://autocare360.lk/services?importToken=${VALID_HEX_TOKEN.toUpperCase()}&source=qr`
    );
    assert.strictEqual(r6.valid, true);
    if (r6.valid) assert.strictEqual(r6.token, VALID_HEX_TOKEN);
  });

  await runTest('QR parser strictly rejects unrelated URLs, missing importToken, invalid-length, and non-hex tokens', async () => {
    for (const bad of [
      '',
      '   ',
      'https://evil.example.com/phish',
      `https://autocare360.lk/profile?importToken=${VALID_HEX_TOKEN}`,
      'https://autocare360.lk/service-history',
      'https://autocare360.lk/service-history?importToken=',
      'https://autocare360.lk/service-history?importToken=abc123',
      `https://autocare360.lk/services?importToken=${'g'.repeat(64)}`,
      `https://autocare360.lk/service-history?importToken=${'a'.repeat(63)}`,
      `https://autocare360.lk/service-history?importToken=${'a'.repeat(65)}`,
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjMifQ.sig',
      'short-token-123',
      `autocare360://service-import/${'z'.repeat(64)}`,
    ]) {
      const parsed = parseServiceImportQrPayload(bad);
      assert.strictEqual(parsed.valid, false, `Should reject: ${bad}`);
    }
  });

  await runTest('serviceImportService.previewServiceImport & confirmServiceImport hit real endpoints', async () => {
    nextResponse = {
      status: 200,
      body: {
        success: true,
        data: {
          vehicle: { _id: 'v1', registrationNumber: 'WP CAB-8844', manufacturer: 'Toyota', model: 'Prius' },
          garage: { name: 'Colombo Auto Care', verified: true },
          invoice: {
            invoiceNumber: 'INV-2026-0001',
            serviceDate: '2026-10-01',
            mileage: 55200,
            serviceType: 'Periodic Service',
            workPerformed: 'Oil swap',
            partsReplaced: ['Oil Filter'],
            labourCost: 5000,
            partsCost: 12000,
            taxAmount: 0,
            discountAmount: 0,
            totalAmount: 17000,
          },
        },
      },
    };
    const preview = await serviceImportService.previewServiceImport(VALID_HEX_TOKEN);
    assert.strictEqual(requests[0].method, 'GET');
    assert.strictEqual(
      requests[0].url,
      `http://localhost:5000/api/service-import/preview/${VALID_HEX_TOKEN}`
    );
    assert.strictEqual(preview.invoice.invoiceNumber, 'INV-2026-0001');

    nextResponse = {
      status: 201,
      body: {
        success: true,
        alreadyLinked: false,
        serviceRecord: { _id: 'sr-imported', serviceType: 'Periodic Service', mileage: 55200 },
      },
    };
    const confirmed = await serviceImportService.confirmServiceImport(VALID_HEX_TOKEN);
    assert.strictEqual(requests[1].method, 'POST');
    assert.strictEqual(requests[1].url, 'http://localhost:5000/api/service-import/confirm');
    assert.strictEqual(confirmed.serviceRecord._id, 'sr-imported');
  });

  await runTest('validateImageAsset enforces JPG/PNG/WEBP types and 5 MB limit', async () => {
    const ok = validateImageAsset({
      uri: 'file:///tmp/photo.jpg',
      fileName: 'photo.jpg',
      mimeType: 'image/jpeg',
      fileSize: 1024 * 500,
    });
    assert.strictEqual(ok.valid, true);

    const badMime = validateImageAsset({
      uri: 'file:///tmp/script.svg',
      fileName: 'script.svg',
      mimeType: 'image/svg+xml',
      fileSize: 1024,
    });
    assert.strictEqual(badMime.valid, false);

    const tooBig = validateImageAsset({
      uri: 'file:///tmp/huge.png',
      fileName: 'huge.png',
      mimeType: 'image/png',
      fileSize: MAX_IMAGE_BYTES + 1,
    });
    assert.strictEqual(tooBig.valid, false);
  });

  await runTest('validateServiceAttachmentAsset & validateDocumentAsset enforce PDF/image types and 10 MB limit', async () => {
    const okPdf = validateServiceAttachmentAsset({
      uri: 'file:///tmp/inv.pdf',
      fileName: 'inv.pdf',
      mimeType: 'application/pdf',
      fileSize: 2 * 1024 * 1024,
    });
    assert.strictEqual(okPdf.valid, true);

    const badDoc = validateDocumentAsset({
      uri: 'file:///tmp/malware.exe',
      fileName: 'malware.exe',
      mimeType: 'application/x-msdownload',
      fileSize: 5000,
    });
    assert.strictEqual(badDoc.valid, false);

    const bigDoc = validateDocumentAsset({
      uri: 'file:///tmp/huge.pdf',
      fileName: 'huge.pdf',
      mimeType: 'application/pdf',
      fileSize: MAX_DOCUMENT_BYTES + 10,
    });
    assert.strictEqual(bigDoc.valid, false);
  });

  await runTest('Multipart FormData upload preserves Bearer token and omits manual Content-Type', async () => {
    const asset = {
      uri: 'file:///cache/avatar.jpg',
      fileName: 'avatar.jpg',
      mimeType: 'image/jpeg',
    };
    const profileForm = buildSingleFileFormData('profileImage', asset);
    assert.strictEqual((profileForm as unknown as TestFormData).getAll('profileImage').length, 1);

    nextResponse = {
      status: 200,
      body: {
        success: true,
        data: {
          user: {
            _id: 'u1',
            fullName: 'Owner',
            email: 'owner@test.lk',
            role: 'owner',
            profileImage: 'http://localhost:5000/api/auth/uploads/profile/profile-u1.jpg',
          },
        },
      },
    };
    const updatedUser = await authService.uploadProfileImageOnBackend(profileForm, 'owner-jwt-token-phase-f');
    assert.strictEqual(requests[0].method, 'POST');
    assert.strictEqual(requests[0].url, 'http://localhost:5000/api/auth/profile/image');
    assert.strictEqual(requests[0].headers.Authorization, 'Bearer owner-jwt-token-phase-f');
    assert.strictEqual(requests[0].headers['Content-Type'], undefined);
    assert.ok(updatedUser.profileImage?.includes('/api/auth/uploads/profile/'));

    const vehForm = buildSingleFileFormData('image', asset);
    nextResponse = {
      status: 200,
      body: { success: true, data: { imageUrl: '/uploads/vehicles/v1.jpg', filename: 'v1.jpg' } },
    };
    const vehUp = await vehiclesService.uploadVehicleImage(vehForm);
    assert.strictEqual(requests[1].url, 'http://localhost:5000/api/vehicles/upload-image');
    assert.strictEqual(requests[1].headers['Content-Type'], undefined);
    assert.strictEqual(vehUp.imageUrl, '/uploads/vehicles/v1.jpg');

    const srvForm = buildServiceUploadFormData([
      { fieldName: 'invoice', asset: { uri: 'file:///inv.pdf', fileName: 'inv.pdf', mimeType: 'application/pdf' } },
      { fieldName: 'photos', asset },
    ]);
    assert.strictEqual((srvForm as unknown as TestFormData).getAll('invoice').length, 1);
    assert.strictEqual((srvForm as unknown as TestFormData).getAll('photos').length, 1);
  });

  await runTest('documentsService.resolveAuthenticatedFileUrl builds protected /api/documents URLs', async () => {
    const byId = documentsService.resolveAuthenticatedFileUrl({
      documentId: '507f1f77bcf86cd799439011',
    });
    assert.strictEqual(
      byId,
      'http://localhost:5000/api/documents/507f1f77bcf86cd799439011/file'
    );

    const byProtectedPath = documentsService.resolveAuthenticatedFileUrl({
      fileUrl: '/api/documents/files/srv-123.pdf',
    });
    assert.strictEqual(
      byProtectedPath,
      'http://localhost:5000/api/documents/files/srv-123.pdf'
    );

    const byFilename = documentsService.resolveAuthenticatedFileUrl({
      fileName: 'doc-999.jpg',
    });
    assert.strictEqual(
      byFilename,
      'http://localhost:5000/api/documents/files/doc-999.jpg'
    );
  });

  console.log(`\nNATIVE_QR_MEDIA_TESTS: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
