import { Platform } from 'react-native';

/**
 * AutoCare 360 - Mobile Application & Backend Configuration
 *
 * Security policy:
 * - Explicit environment separation via EXPO_PUBLIC_APP_ENV ('development' | 'preview' | 'production').
 * - Production builds strictly enforce HTTPS for both API and Web Share origins, and reject
 *   embedded credentials, query strings, fragments, placeholders, loopback, and private-LAN hosts.
 * - Local development preserves HTTP LAN access for Expo Go and same-network Web Share testing.
 * - EXPO_PUBLIC_* variables are bundled into client code and must NEVER contain secrets or passwords.
 */
export type AppEnvironment = 'development' | 'preview' | 'production';

export interface ResolvedOriginConfig {
  url: string;
  configured: boolean;
  error: string | null;
}

export type ResolvedWebUrlConfig = ResolvedOriginConfig;

const PLACEHOLDER_REGEX =
  /YOUR_LAN_IP|YOUR_WEB_ORIGIN|YOUR_API_ORIGIN|YOUR_DOMAIN|EXAMPLE_HOST|CHANGE_ME/i;

const PRIVATE_OR_LOOPBACK_HOST_PATTERNS: ReadonlyArray<RegExp> = [
  /^localhost$/i,
  /\.localhost$/i,
  /^0\.0\.0\.0$/,
  /^127(?:\.\d{1,3}){3}$/,
  /^10(?:\.\d{1,3}){3}$/,
  /^192\.168(?:\.\d{1,3}){2}$/,
  /^172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2}$/,
  /^169\.254(?:\.\d{1,3}){2}$/,
  /^\[?::1\]?$/,
  /^\[?fe80:/i,
  /^\[?fc[0-9a-f]{2}:/i,
  /^\[?fd[0-9a-f]{2}:/i,
];

export const isPrivateOrLoopbackHost = (hostname: string): boolean => {
  const clean = hostname.trim().toLowerCase();
  if (!clean) return true;
  return PRIVATE_OR_LOOPBACK_HOST_PATTERNS.some((re) => re.test(clean));
};

export const resolveAppEnv = (rawEnv?: string): AppEnvironment => {
  const explicit = (rawEnv ?? process.env.EXPO_PUBLIC_APP_ENV ?? '')
    .trim()
    .toLowerCase();

  // In a compiled release bundle (__DEV__ === false), NEVER allow downgrading
  // to 'development' via EXPO_PUBLIC_APP_ENV to bypass HTTPS enforcement.
  if (typeof __DEV__ === 'boolean' && __DEV__ === false) {
    if (explicit === 'preview' || explicit === 'staging') return 'preview';
    return 'production';
  }

  if (explicit === 'production' || explicit === 'prod') return 'production';
  if (explicit === 'preview' || explicit === 'staging') return 'preview';
  if (explicit === 'development' || explicit === 'dev') return 'development';

  if (typeof __DEV__ === 'boolean') {
    return __DEV__ ? 'development' : 'production';
  }

  const nodeEnv = (process.env.NODE_ENV || '').trim().toLowerCase();
  if (nodeEnv === 'production') return 'production';
  return 'development';
};

export interface OriginValidationOptions {
  isProduction?: boolean;
  appEnv?: AppEnvironment;
  envVarName: string;
  label: string;
  stripTrailingApiPath?: boolean;
}

/**
 * Strictly validates an API or Web origin URL.
 * Rejects malformed URLs, placeholders, non-HTTP(S) schemes, embedded credentials,
 * unintended query/fragment components, and insecure HTTP or private-network hosts in production.
 */
export const validateOriginUrl = (
  rawInput: string | undefined,
  options: OriginValidationOptions
): ResolvedOriginConfig => {
  const appEnv = options.appEnv ?? resolveAppEnv();
  const isProd = options.isProduction ?? appEnv === 'production';

  const trimmed = (rawInput ?? '').trim();
  if (!trimmed || PLACEHOLDER_REGEX.test(trimmed)) {
    return {
      url: '',
      configured: false,
      error: `${options.label} is not configured (${options.envVarName}). Configure a valid ${
        isProd ? 'HTTPS ' : ''
      }origin before continuing.`,
    };
  }

  // Reject whitespace or control characters anywhere in the URL
  if (/[\s\u0000-\u001f]/.test(trimmed)) {
    return {
      url: '',
      configured: false,
      error: `${options.label} (${options.envVarName}) contains invalid characters.`,
    };
  }

  // Reject unsafe path traversal segments (raw or percent-encoded) before URL normalization
  if (/(^|\/)\.\.(\/|$)|%2e%2e/i.test(trimmed)) {
    return {
      url: '',
      configured: false,
      error: `${options.label} (${options.envVarName}) contains an unsafe URL path.`,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      url: '',
      configured: false,
      error: `${options.label} (${options.envVarName}) is invalid. Use a valid ${
        isProd ? 'https://' : 'http:// or https://'
      } origin.`,
    };
  }

  const protocol = parsed.protocol.toLowerCase();
  if (protocol !== 'http:' && protocol !== 'https:') {
    return {
      url: '',
      configured: false,
      error: `${options.label} (${options.envVarName}) must use ${
        isProd ? 'https://' : 'http:// or https://'
      }.`,
    };
  }

  // Reject embedded credentials (e.g., https://user:pass@host)
  if (parsed.username || parsed.password || /@/.test(parsed.host)) {
    return {
      url: '',
      configured: false,
      error: `${options.label} (${options.envVarName}) must not contain embedded credentials.`,
    };
  }

  // Reject unintended query strings or fragments on configured base origins
  if (parsed.search || parsed.hash || trimmed.includes('?') || trimmed.includes('#')) {
    return {
      url: '',
      configured: false,
      error: `${options.label} (${options.envVarName}) must not include query strings or URL fragments.`,
    };
  }

  if (!parsed.hostname) {
    return {
      url: '',
      configured: false,
      error: `${options.label} (${options.envVarName}) is missing a valid hostname.`,
    };
  }

  const isStrictOrigin = isProd || appEnv === 'preview';

  // Reject unsafe path traversal segments in configured origins
  if (/(^|\/)\.\.(\/|$)/.test(parsed.pathname)) {
    return {
      url: '',
      configured: false,
      error: `${options.label} (${options.envVarName}) contains an unsafe URL path.`,
    };
  }

  if (isStrictOrigin) {
    if (protocol !== 'https:') {
      return {
        url: '',
        configured: false,
        error: `${
          isProd ? 'Production' : 'Preview'
        } builds require an HTTPS ${options.label.toLowerCase()} (${options.envVarName}).`,
      };
    }

    if (isPrivateOrLoopbackHost(parsed.hostname)) {
      return {
        url: '',
        configured: false,
        error: `${
          isProd ? 'Production' : 'Preview'
        } ${options.label.toLowerCase()} (${options.envVarName}) cannot target localhost or a private network address.`,
      };
    }
  }

  let normalizedPath = parsed.pathname.replace(/\/+$/, '');
  if (options.stripTrailingApiPath) {
    normalizedPath = normalizedPath.replace(/\/api$/i, '');
  }

  const normalizedUrl = `${protocol}//${parsed.host}${normalizedPath}`;
  return {
    url: normalizedUrl,
    configured: true,
    error: null,
  };
};

export const resolveWebBaseUrl = (
  rawInput?: string,
  options?: { isProduction?: boolean; appEnv?: AppEnvironment }
): ResolvedWebUrlConfig =>
  validateOriginUrl(rawInput ?? process.env.EXPO_PUBLIC_WEB_BASE_URL, {
    isProduction: options?.isProduction,
    appEnv: options?.appEnv,
    envVarName: 'EXPO_PUBLIC_WEB_BASE_URL',
    label: 'Public web viewer URL',
  });

export const resolveApiBaseUrl = (
  rawInput?: string,
  options?: { isProduction?: boolean; appEnv?: AppEnvironment; allowDevFallback?: boolean }
): ResolvedOriginConfig => {
  const appEnv = options?.appEnv ?? resolveAppEnv();
  const isProd = options?.isProduction ?? appEnv === 'production';
  const raw = rawInput ?? process.env.EXPO_PUBLIC_API_BASE_URL;

  const validated = validateOriginUrl(raw, {
    isProduction: isProd,
    appEnv,
    envVarName: 'EXPO_PUBLIC_API_BASE_URL',
    label: 'Backend API URL',
    stripTrailingApiPath: true,
  });

  if (validated.configured) {
    return validated;
  }

  const isDevFallbackAllowed =
    options?.allowDevFallback ??
    (!isProd && appEnv === 'development' && typeof __DEV__ !== 'undefined' && __DEV__);

  if (isDevFallbackAllowed && (!raw || !raw.trim() || PLACEHOLDER_REGEX.test(raw.trim()))) {
    console.warn(
      '[AutoCare 360 Config] EXPO_PUBLIC_API_BASE_URL is missing or uses a placeholder. ' +
        'Copy mobile/.env.example to mobile/.env and set your backend URL. Falling back to local dev host.'
    );
    const devFallback =
      Platform.OS === 'android' ? 'http://10.0.2.2:5000' : 'http://localhost:5000';
    return { url: devFallback, configured: true, error: null };
  }

  return validated;
};

/**
 * Verifies that a resolved request URL shares the exact scheme + host + port
 * of the configured AutoCare 360 API origin before attaching Bearer credentials.
 */
export const isTrustedApiUrl = (
  targetUrl: string,
  configuredBaseUrl: string
): boolean => {
  try {
    if (/(^|\/)\.\.(\/|$)|%2e%2e/i.test(targetUrl)) {
      return false;
    }
    const target = new URL(targetUrl);
    const base = new URL(configuredBaseUrl);
    if (target.username || target.password) {
      return false;
    }
    if (/(^|\/)\.\.(\/|$)/.test(target.pathname)) {
      return false;
    }
    return (
      target.protocol === base.protocol &&
      target.host.toLowerCase() === base.host.toLowerCase()
    );
  } catch {
    return false;
  }
};

const currentAppEnv = resolveAppEnv();
const resolvedApi = resolveApiBaseUrl();
const resolvedWeb = resolveWebBaseUrl();

export const APP_CONFIG = {
  APP_ENV: currentAppEnv,
  IS_PRODUCTION: currentAppEnv === 'production',
  // AutoCare 360 Express REST API Base URL
  API_BASE_URL: resolvedApi.url,
  IS_API_CONFIGURED: resolvedApi.configured,
  API_CONFIG_ERROR: resolvedApi.error,
  // AutoCare 360 Web Frontend Base URL for human-readable /shared/vehicle/:token links
  WEB_BASE_URL: resolvedWeb.url,
  IS_WEB_CONFIGURED: resolvedWeb.configured,
  WEB_CONFIG_ERROR: resolvedWeb.error,
  AUTH_REQUEST_TIMEOUT_MS: 10000,
};

export default APP_CONFIG;
