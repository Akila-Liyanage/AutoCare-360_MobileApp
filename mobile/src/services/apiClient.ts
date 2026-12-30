import { APP_CONFIG, isTrustedApiUrl } from '../constants/config';
import { storage } from '../utils/storage';
import {
  ApiError,
  ApiErrorCode,
  ApiErrorDetails,
  ApiQueryParams,
  ApiRequestOptions,
} from '../types/api.types';

export type UnauthorizedHandler = (error: ApiError) => void | Promise<void>;

export interface ApiClientRuntimeConfig {
  getBaseUrl?: () => { url: string; configured: boolean };
  getAccessToken?: () => Promise<string | null>;
  clearStoredAuth?: () => Promise<void>;
  fetchFn?: typeof fetch;
  defaultTimeoutMs?: number;
}

const defaultGetBaseUrl = () => ({
  url: APP_CONFIG.API_BASE_URL,
  configured: APP_CONFIG.IS_API_CONFIGURED,
});

const defaultGetAccessToken = async (): Promise<string | null> => {
  const tokens = await storage.getTokens();
  return tokens?.access_token || null;
};

const defaultClearStoredAuth = async (): Promise<void> => {
  await storage.clearAuth();
};

const isFormDataBody = (body: unknown): body is FormData => {
  if (!body || typeof body !== 'object') return false;
  if (typeof FormData !== 'undefined' && body instanceof FormData) return true;
  // React Native FormData polyfill duck-type check
  return (
    typeof (body as { append?: unknown }).append === 'function' &&
    ('_parts' in (body as Record<string, unknown>) ||
      Object.prototype.toString.call(body) === '[object FormData]')
  );
};

export const buildQueryString = (query?: ApiQueryParams): string => {
  if (!query) return '';
  const pairs: string[] = [];

  for (const [key, rawValue] of Object.entries(query)) {
    if (rawValue === undefined || rawValue === null) continue;
    const encodedKey = encodeURIComponent(key);

    if (Array.isArray(rawValue)) {
      for (const item of rawValue) {
        if (item === undefined || item === null) continue;
        pairs.push(`${encodedKey}=${encodeURIComponent(String(item))}`);
      }
    } else {
      pairs.push(`${encodedKey}=${encodeURIComponent(String(rawValue))}`);
    }
  }

  return pairs.join('&');
};

export const buildApiUrl = (
  baseUrl: string,
  path: string,
  query?: ApiQueryParams
): string => {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const isAbsolute = /^https?:\/\//i.test(path);
  let normalizedPath = path.replace(/^\/+/, '');
  if (
    !isAbsolute &&
    /\/api$/i.test(cleanBase) &&
    /^api(\/|$)/i.test(normalizedPath)
  ) {
    normalizedPath = normalizedPath.replace(/^api\/?/i, '');
  }
  const basePath = isAbsolute
    ? path
    : normalizedPath
    ? `${cleanBase}/${normalizedPath}`
    : cleanBase;

  const qs = buildQueryString(query);
  if (!qs) return basePath;
  return basePath.includes('?') ? `${basePath}&${qs}` : `${basePath}?${qs}`;
};

const extractSafeDetails = (
  payload: Record<string, unknown> | null | undefined
): ApiErrorDetails | undefined => {
  if (!payload || typeof payload !== 'object') return undefined;
  const details: ApiErrorDetails = {};

  if (typeof payload.error === 'string' && payload.error.trim()) {
    details.error = payload.error.trim();
  }
  if (typeof payload.code === 'string' && payload.code.trim()) {
    details.code = payload.code.trim();
  }
  if (typeof payload.status === 'string' && payload.status.trim()) {
    details.status = payload.status.trim();
  }
  if (
    payload.fieldErrors &&
    typeof payload.fieldErrors === 'object' &&
    !Array.isArray(payload.fieldErrors)
  ) {
    const safeFields: Record<string, string> = {};
    for (const [k, v] of Object.entries(
      payload.fieldErrors as Record<string, unknown>
    )) {
      if (typeof v === 'string') safeFields[k] = v;
    }
    if (Object.keys(safeFields).length > 0) {
      details.fieldErrors = safeFields;
    }
  }

  return Object.keys(details).length > 0 ? details : undefined;
};

const mapStatusToErrorCode = (status: number): ApiErrorCode => {
  if (status === 400 || status === 422) return 'VALIDATION';
  if (status === 401) return 'UNAUTHORIZED';
  if (status === 403) return 'FORBIDDEN';
  if (status === 404) return 'NOT_FOUND';
  if (status === 409) return 'CONFLICT';
  if (status === 429) return 'RATE_LIMITED';
  if (status === 503) return 'SERVICE_UNAVAILABLE';
  return 'SERVER';
};

const defaultMessageForStatus = (status: number): string => {
  switch (status) {
    case 400:
    case 422:
      return 'Please check the submitted information and try again.';
    case 401:
      return 'Your session has expired. Please sign in again.';
    case 403:
      return 'You do not have permission to perform this action.';
    case 404:
      return 'The requested record could not be found.';
    case 409:
      return 'This action conflicts with an existing record.';
    case 429:
      return 'Too many requests. Please wait a moment and try again.';
    case 503:
      return 'AutoCare 360 service is temporarily unavailable. Please try again shortly.';
    default:
      return status >= 500
        ? 'The AutoCare 360 server encountered an error. Please try again shortly.'
        : 'Unable to complete the request right now.';
  }
};

export const sanitizeDiagnosticMessage = (raw: unknown): string => {
  const text =
    raw instanceof Error
      ? raw.message
      : typeof raw === 'string'
      ? raw
      : 'Unexpected application error';
  return text
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
    .replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, '[REDACTED_JWT]')
    .replace(/\b[a-f0-9]{64}\b/gi, '[REDACTED_TOKEN]')
    .replace(/(password|secret|otp|resetToken)["']?\s*[:=]\s*["']?[^\s,"'}]+/gi, '$1=[REDACTED]')
    .slice(0, 240);
};

export const createApiClient = (runtimeConfig: ApiClientRuntimeConfig = {}) => {
  const getBaseUrl = runtimeConfig.getBaseUrl ?? defaultGetBaseUrl;
  const getAccessToken = runtimeConfig.getAccessToken ?? defaultGetAccessToken;
  const clearStoredAuth = runtimeConfig.clearStoredAuth ?? defaultClearStoredAuth;
  const getFetch = () => runtimeConfig.fetchFn ?? fetch;
  const defaultTimeoutMs =
    runtimeConfig.defaultTimeoutMs ?? APP_CONFIG.AUTH_REQUEST_TIMEOUT_MS;

  let unauthorizedHandler: UnauthorizedHandler | null = null;
  let unauthorizedTriggered = false;

  const setUnauthorizedHandler = (handler: UnauthorizedHandler | null) => {
    unauthorizedHandler = handler;
  };

  const resetUnauthorizedHandling = () => {
    unauthorizedTriggered = false;
  };

  const triggerGlobalUnauthorizedOnce = async (
    apiError: ApiError,
    failedToken?: string | null
  ) => {
    // Ignore stale 401 responses from a superseded session/account token
    if (failedToken) {
      try {
        const currentToken = await getAccessToken();
        if (currentToken && currentToken !== failedToken) {
          return;
        }
      } catch {
        // Proceed conservatively if token read fails
      }
    }

    if (unauthorizedTriggered) return;
    unauthorizedTriggered = true;

    try {
      await clearStoredAuth();
    } catch {
      // Never throw while clearing stale auth
    }

    if (unauthorizedHandler) {
      try {
        await unauthorizedHandler(apiError);
      } catch {
        // Prevent subscriber errors from crashing request callers
      }
    }
  };

  const request = async <T = unknown>(
    path: string,
    options: ApiRequestOptions = {}
  ): Promise<T> => {
    const { url: baseUrl, configured } = getBaseUrl();
    if (!configured || !baseUrl) {
      throw new ApiError(
        'Backend API URL is not configured. Please check your environment configuration.',
        'CONFIG'
      );
    }

    const fullUrl = buildApiUrl(baseUrl, path, options.query);
    const method = options.method || 'GET';
    const headers: Record<string, string> = { ...(options.headers || {}) };

    // Attach Bearer token automatically for authenticated requests ONLY to the trusted API origin
    let usedAuthToken = false;
    let requestToken: string | null = null;
    if (!options.skipAuth) {
      if (!isTrustedApiUrl(fullUrl, baseUrl)) {
        throw new ApiError(
          'Blocked credential transmission to an untrusted external origin.',
          'CONFIG'
        );
      }
      const token = options.authToken ?? (await getAccessToken());
      if (token) {
        headers.Authorization = `Bearer ${token}`;
        usedAuthToken = true;
        requestToken = token;
      }
    }

    // Prepare body without forcing JSON Content-Type on FormData/multipart
    let requestBody: BodyInit | undefined;
    if (options.body !== undefined && options.body !== null) {
      if (isFormDataBody(options.body)) {
        requestBody = options.body as BodyInit;
        // Never set Content-Type manually for FormData so RN/fetch sets boundary
        for (const key of Object.keys(headers)) {
          if (key.toLowerCase() === 'content-type') {
            delete headers[key];
          }
        }
      } else if (typeof options.body === 'string') {
        requestBody = options.body;
      } else {
        requestBody = JSON.stringify(options.body);
        const hasContentType = Object.keys(headers).some(
          (k) => k.toLowerCase() === 'content-type'
        );
        if (!hasContentType) {
          headers['Content-Type'] = 'application/json';
        }
      }
    }

    const timeoutMs = options.timeoutMs ?? defaultTimeoutMs;
    const controller = new AbortController();
    let timedOut = false;
    let callerAborted = false;

    const handleCallerAbort = () => {
      callerAborted = true;
      controller.abort();
    };

    if (options.signal) {
      if (options.signal.aborted) {
        throw new ApiError('Request cancelled.', 'NETWORK');
      }
      options.signal.addEventListener('abort', handleCallerAbort);
    }

    const timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    let response: Response;
    try {
      response = await getFetch()(fullUrl, {
        method,
        headers,
        body: requestBody,
        signal: controller.signal,
      });
    } catch (err: unknown) {
      if (callerAborted) {
        throw new ApiError('Request cancelled.', 'NETWORK');
      }
      if (timedOut || (err instanceof Error && err.name === 'AbortError')) {
        throw new ApiError(
          'Connection timed out while contacting AutoCare 360. Please check your network and try again.',
          'TIMEOUT'
        );
      }
      throw new ApiError(
        'Unable to reach the AutoCare 360 server. Please check your internet connection and try again.',
        'NETWORK'
      );
    } finally {
      clearTimeout(timeoutId);
      if (options.signal) {
        options.signal.removeEventListener('abort', handleCallerAbort);
      }
    }

    // 204 No Content or empty body handling
    if (response.status === 204) {
      return undefined as T;
    }

    const responseType = options.responseType ?? 'json';

    if (response.ok) {
      if (responseType === 'blob') {
        return (await response.blob()) as unknown as T;
      }
      if (responseType === 'text') {
        return (await response.text()) as unknown as T;
      }

      const contentLength = response.headers?.get?.('content-length');
      if (contentLength === '0') {
        return undefined as T;
      }

      const text = await response.text();
      if (!text || !text.trim()) {
        return undefined as T;
      }

      try {
        return JSON.parse(text) as T;
      } catch {
        return text as unknown as T;
      }
    }

    // Parse backend error JSON safely
    let parsedErrorBody: Record<string, unknown> | null = null;
    try {
      const errText = await response.text();
      if (errText && errText.trim()) {
        parsedErrorBody = JSON.parse(errText) as Record<string, unknown>;
      }
    } catch {
      parsedErrorBody = null;
    }

    const code = mapStatusToErrorCode(response.status);
    const backendMessage =
      typeof parsedErrorBody?.message === 'string' &&
      parsedErrorBody.message.trim()
        ? parsedErrorBody.message.trim()
        : defaultMessageForStatus(response.status);
    const details = extractSafeDetails(parsedErrorBody);

    const apiError = new ApiError(backendMessage, code, response.status, details);

    // Trigger global 401 session invalidation once for authenticated requests matching the active session
    if (
      response.status === 401 &&
      !options.skipAuth &&
      !options.skipUnauthorizedHandler &&
      usedAuthToken
    ) {
      await triggerGlobalUnauthorizedOnce(apiError, requestToken);
    }

    throw apiError;
  };

  return {
    request,
    get: <T = unknown>(
      path: string,
      options?: Omit<ApiRequestOptions, 'method' | 'body'>
    ) => request<T>(path, { ...options, method: 'GET' }),
    post: <T = unknown>(
      path: string,
      body?: unknown,
      options?: Omit<ApiRequestOptions, 'method' | 'body'>
    ) => request<T>(path, { ...options, method: 'POST', body }),
    put: <T = unknown>(
      path: string,
      body?: unknown,
      options?: Omit<ApiRequestOptions, 'method' | 'body'>
    ) => request<T>(path, { ...options, method: 'PUT', body }),
    patch: <T = unknown>(
      path: string,
      body?: unknown,
      options?: Omit<ApiRequestOptions, 'method' | 'body'>
    ) => request<T>(path, { ...options, method: 'PATCH', body }),
    delete: <T = unknown>(
      path: string,
      options?: Omit<ApiRequestOptions, 'method'>
    ) => request<T>(path, { ...options, method: 'DELETE' }),
    setUnauthorizedHandler,
    resetUnauthorizedHandling,
  };
};

export const apiClient = createApiClient();

export const {
  setUnauthorizedHandler,
  resetUnauthorizedHandling,
} = apiClient;

export default apiClient;
