/**
 * Secure QR payload builder & validator for AutoCare 360 service-bill import.
 *
 * Security rules:
 * - Only opaque 64-character hex tokens are encoded/accepted.
 * - Never embeds sensitive invoice/PII fields or JWTs into QR payloads.
 * - Rejects arbitrary external URLs, javascript:/data: schemes, or malformed input.
 */

export const SERVICE_IMPORT_TOKEN_REGEX = /^[a-f0-9]{64}$/i;
const SERVICE_IMPORT_SCHEME_PREFIX = 'autocare360://service-import/';
const MAX_QR_PAYLOAD_LENGTH = 512;

export type ParsedServiceImportQr =
  | { valid: true; token: string }
  | { valid: false; reason: string };

export const isValidServiceImportToken = (token: string): boolean =>
  typeof token === 'string' && SERVICE_IMPORT_TOKEN_REGEX.test(token.trim());

/**
 * Construct an opaque AutoCare 360 deep-link payload containing ONLY the token.
 */
export const buildServiceImportQrPayload = (token: string): string => {
  const clean = String(token || '').trim().toLowerCase();
  if (!SERVICE_IMPORT_TOKEN_REGEX.test(clean)) {
    throw new Error('Invalid service-import token format.');
  }
  return `${SERVICE_IMPORT_SCHEME_PREFIX}${clean}`;
};

/**
 * Strictly validate and extract a 64-hex AutoCare service-import token from scanned QR text.
 * Supported formats:
 * - Raw 64-character hex token
 * - autocare360://service-import/<64-hex>
 * - autocare360://service-import?token=<64-hex>
 * - http(s)://<host>/.../service-import/<64-hex>
 * - http(s)://<host>/.../service-import?token=<64-hex>
 * - http(s)://<host>/service-history?importToken=<64-hex> (Web Garage QR format)
 * - http(s)://<host>/services?importToken=<64-hex>
 */
export const parseServiceImportQrPayload = (
  rawInput: unknown
): ParsedServiceImportQr => {
  if (typeof rawInput !== 'string') {
    return { valid: false, reason: 'Invalid AutoCare 360 service import QR code.' };
  }

  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { valid: false, reason: 'Invalid AutoCare 360 service import QR code.' };
  }

  if (trimmed.length > MAX_QR_PAYLOAD_LENGTH) {
    return {
      valid: false,
      reason: 'Invalid AutoCare 360 service import QR code.',
    };
  }

  // Reject dangerous or non-AutoCare schemes outright
  if (/^(javascript|data|file|tel|mailto|sms):/i.test(trimmed)) {
    return {
      valid: false,
      reason: 'Invalid AutoCare 360 service import QR code.',
    };
  }

  // Case 1: Raw 64-hex token
  if (SERVICE_IMPORT_TOKEN_REGEX.test(trimmed)) {
    return { valid: true, token: trimmed.toLowerCase() };
  }

  // Case 2: autocare360://service-import/... or ?token=...
  const customSchemeMatch = trimmed.match(
    /^autocare360:\/\/service-import(?:\/([a-f0-9]{64})|\/?\?token=([a-f0-9]{64}))(?:[&#].*)?$/i
  );
  if (customSchemeMatch) {
    const token = (customSchemeMatch[1] || customSchemeMatch[2] || '').toLowerCase();
    if (SERVICE_IMPORT_TOKEN_REGEX.test(token)) {
      return { valid: true, token };
    }
  }

  // Case 3: HTTP(S) AutoCare web link with /service-import/<token>
  const httpPathMatch = trimmed.match(
    /^https?:\/\/[^/\s?#]+\/(?:[^?\s#]*\/)?service-import\/([a-f0-9]{64})(?:[/?#].*)?$/i
  );
  if (httpPathMatch && SERVICE_IMPORT_TOKEN_REGEX.test(httpPathMatch[1])) {
    return { valid: true, token: httpPathMatch[1].toLowerCase() };
  }

  // Case 4: HTTP(S) AutoCare web link with /service-import?token=<token>
  const httpQueryMatch = trimmed.match(
    /^https?:\/\/[^/\s?#]+\/(?:[^?\s#]*\/)?service-import\/?\?(?:[^#]*&)?token=([a-f0-9]{64})(?:&.*|#.*)?$/i
  );
  if (httpQueryMatch && SERVICE_IMPORT_TOKEN_REGEX.test(httpQueryMatch[1])) {
    return { valid: true, token: httpQueryMatch[1].toLowerCase() };
  }

  // Case 5: Web Garage QR format: http(s)://<origin>/service-history?importToken=<token> or /services?importToken=<token>
  const webImportQueryMatch = trimmed.match(
    /^https?:\/\/[^/\s?#]+\/(?:service-history|services)\/?\?(?:[^#]*&)?importToken=([a-f0-9]{64})(?:&.*|#.*)?$/i
  );
  if (webImportQueryMatch && SERVICE_IMPORT_TOKEN_REGEX.test(webImportQueryMatch[1])) {
    return { valid: true, token: webImportQueryMatch[1].toLowerCase() };
  }

  return {
    valid: false,
    reason: 'Invalid AutoCare 360 service import QR code.',
  };
};
