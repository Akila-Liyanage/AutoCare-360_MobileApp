export type ApiErrorCode =
  | 'VALIDATION'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'SERVICE_UNAVAILABLE'
  | 'SERVER'
  | 'NETWORK'
  | 'TIMEOUT'
  | 'CONFIG';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type ApiQueryPrimitive = string | number | boolean;
export type ApiQueryValue =
  | ApiQueryPrimitive
  | ApiQueryPrimitive[]
  | null
  | undefined;

export type ApiQueryParams = Record<string, ApiQueryValue>;

export interface ApiErrorDetails {
  error?: string;
  code?: string;
  status?: string;
  fieldErrors?: Record<string, string>;
}

export interface ApiRequestOptions {
  method?: HttpMethod;
  body?: unknown;
  query?: ApiQueryParams;
  headers?: Record<string, string>;
  timeoutMs?: number;
  /** Skip reading SecureStore and omit Authorization header (for public endpoints). */
  skipAuth?: boolean;
  /** Optional explicit Bearer token override (e.g. startup verification). */
  authToken?: string;
  /** Skip triggering the global 401 session-invalidation callback on this request. */
  skipUnauthorizedHandler?: boolean;
  /** Response parsing mode; defaults to 'json'. */
  responseType?: 'json' | 'text' | 'blob';
  /** Optional caller AbortSignal to cancel obsolete in-flight requests cleanly. */
  signal?: AbortSignal;
}

export class ApiError extends Error {
  status?: number;
  code: ApiErrorCode;
  details?: ApiErrorDetails;
  isNetworkError: boolean;
  isTimeout: boolean;
  isAuthError: boolean;

  constructor(
    message: string,
    code: ApiErrorCode,
    status?: number,
    details?: ApiErrorDetails
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
    this.isNetworkError = code === 'NETWORK';
    this.isTimeout = code === 'TIMEOUT';
    this.isAuthError = code === 'UNAUTHORIZED' || code === 'FORBIDDEN';
  }
}
