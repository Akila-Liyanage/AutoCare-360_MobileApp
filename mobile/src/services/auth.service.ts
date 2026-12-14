import { apiClient } from './apiClient';
import { ApiError } from '../types/api.types';
import {
  AuthTokens,
  AuthUser,
  LoginCredentials,
  ProfileUpdatePayload,
  RegisterCredentials,
  AuthRole,
} from '../types/auth.types';

export type AuthErrorCode =
  | 'TIMEOUT'
  | 'NETWORK'
  | 'CONFIG'
  | 'UNAUTHORIZED'
  | 'INVALID_CREDENTIALS'
  | 'FORBIDDEN'
  | 'ROLE_MISMATCH'
  | 'SUSPENDED'
  | 'PENDING_VERIFICATION'
  | 'INACTIVE_GARAGE'
  | 'VALIDATION'
  | 'SERVER';

export class AuthServiceError extends Error {
  code: AuthErrorCode;
  status?: number;

  constructor(message: string, code: AuthErrorCode, status?: number) {
    super(message);
    this.name = 'AuthServiceError';
    this.code = code;
    this.status = status;
  }
}

const classifyForbiddenError = (
  message: string,
  details?: ApiError['details'],
  requestedRole?: AuthRole
): AuthServiceError => {
  const rawMessage = message.trim();
  const lowerMsg = rawMessage.toLowerCase();
  const rawError = details?.error || '';

  if (rawError === 'AccountSuspended' || lowerMsg.includes('suspended')) {
    return new AuthServiceError(
      rawMessage || 'Your account has been suspended. Please contact support.',
      'SUSPENDED',
      403
    );
  }

  if (
    rawError === 'AccountPendingVerification' ||
    details?.code === 'GARAGE_PENDING_VERIFICATION' ||
    details?.status === 'pending' ||
    lowerMsg.includes('pending')
  ) {
    return new AuthServiceError(
      rawMessage ||
        'Your garage account is pending administrator verification. Access will be enabled once approved.',
      'PENDING_VERIFICATION',
      403
    );
  }

  if (
    rawError === 'RoleMismatch' ||
    lowerMsg.includes('role mismatch') ||
    lowerMsg.includes('registered as')
  ) {
    return new AuthServiceError(
      rawMessage ||
        (requestedRole
          ? `Role mismatch. Your account cannot sign in as '${requestedRole}'.`
          : 'Role mismatch for this account.'),
      'ROLE_MISMATCH',
      403
    );
  }

  if (
    lowerMsg.includes('garage account is not active') ||
    lowerMsg.includes('not active')
  ) {
    return new AuthServiceError(
      rawMessage ||
        'Your garage account is not active yet. Please wait for administrator verification.',
      'INACTIVE_GARAGE',
      403
    );
  }

  return new AuthServiceError(
    rawMessage || 'Access denied for this account.',
    'FORBIDDEN',
    403
  );
};

const mapApiErrorToAuthError = (
  err: unknown,
  options: { isLogin?: boolean; requestedRole?: AuthRole; fallbackMessage?: string } = {}
): AuthServiceError => {
  if (err instanceof AuthServiceError) {
    return err;
  }

  if (err instanceof ApiError) {
    if (err.code === 'FORBIDDEN' || err.status === 403) {
      return classifyForbiddenError(err.message, err.details, options.requestedRole);
    }
    if (err.code === 'UNAUTHORIZED' || err.status === 401) {
      return new AuthServiceError(
        err.message ||
          (options.isLogin
            ? 'Invalid email or password.'
            : 'Your session has expired. Please sign in again.'),
        options.isLogin ? 'INVALID_CREDENTIALS' : 'UNAUTHORIZED',
        401
      );
    }
    if (err.code === 'TIMEOUT') {
      return new AuthServiceError(err.message, 'TIMEOUT');
    }
    if (err.code === 'NETWORK') {
      return new AuthServiceError(err.message, 'NETWORK');
    }
    if (err.code === 'CONFIG') {
      return new AuthServiceError(err.message, 'CONFIG');
    }
    if (err.code === 'VALIDATION') {
      return new AuthServiceError(err.message, 'VALIDATION', err.status);
    }
    return new AuthServiceError(
      err.message || options.fallbackMessage || 'Unable to complete the request right now.',
      'SERVER',
      err.status
    );
  }

  return new AuthServiceError(
    err instanceof Error && err.message
      ? err.message
      : options.fallbackMessage || 'Unable to complete the request right now.',
    'SERVER'
  );
};

const buildPendingGarageMessage = (user: AuthUser): string => {
  const base =
    'Your garage account is pending administrator verification. Access to the garage workstation will be enabled once approved.';
  const reason = (user.rejectionReason || '').trim();
  return reason ? `${base} Note: ${reason}` : base;
};

const normalizeAuthUser = (
  rawUser: Record<string, any> | null | undefined,
  fallbackEmail?: string,
  fallbackRole?: AuthRole
): AuthUser => {
  const source = rawUser || {};
  const resolvedRole = (source.role || fallbackRole || 'owner') as AuthRole;
  const resolvedEmail = source.email || fallbackEmail || '';
  const resolvedName =
    source.fullName ||
    source.name ||
    source.workshopName ||
    source.displayName ||
    resolvedEmail ||
    'AutoCare User';

  return {
    id: String(source._id || source.id || ''),
    _id: source._id ? String(source._id) : source.id ? String(source.id) : undefined,
    email: resolvedEmail,
    name: resolvedName,
    fullName: source.fullName || source.name || undefined,
    phone: source.phone || undefined,
    role: resolvedRole,
    roles:
      Array.isArray(source.roles) && source.roles.length > 0
        ? source.roles
        : [resolvedRole],
    status: source.status || undefined,
    workshopName: source.workshopName || undefined,
    businessRegNumber: source.businessRegNumber || undefined,
    accreditationNumber: source.accreditationNumber || undefined,
    rejectionReason: source.rejectionReason || undefined,
    verifiedAt: source.verifiedAt || undefined,
    displayName: source.displayName || undefined,
    profileImage: source.profileImage || undefined,
    preferredLanguage: source.preferredLanguage || undefined,
    timezone: source.timezone || undefined,
    city: source.city || undefined,
    country: source.country || undefined,
    createdAt: source.createdAt || undefined,
  };
};

/**
 * 1. LOGIN: POST /api/auth/login (Authoritative Web Backend contract, public)
 */
export const login = async (
  credentials: LoginCredentials
): Promise<{ token: string; tokens: AuthTokens; user: AuthUser }> => {
  const { email, password, role, selectedRole } = credentials;
  const requestedRole = (selectedRole || role || 'owner') as AuthRole;
  const normalizedEmail = email.trim().toLowerCase();

  try {
    const data = await apiClient.post<any>(
      '/api/auth/login',
      {
        email: normalizedEmail,
        password,
        role: requestedRole,
        selectedRole: requestedRole,
      },
      { skipAuth: true }
    );

    const token = data?.data?.token || data?.token;
    const rawUser = data?.data?.user || data?.user || {};
    const user = normalizeAuthUser(rawUser, normalizedEmail, requestedRole);

    if (user.status === 'suspended') {
      throw new AuthServiceError(
        'Your account has been suspended. Please contact support.',
        'SUSPENDED',
        403
      );
    }

    if (user.role === 'garage' && user.status === 'pending') {
      throw new AuthServiceError(
        buildPendingGarageMessage(user),
        'PENDING_VERIFICATION',
        403
      );
    }

    if (!token) {
      throw new AuthServiceError(
        'Authentication response did not include an access token.',
        'SERVER'
      );
    }

    const tokens: AuthTokens = {
      access_token: token,
      expires_in: 604800,
      token_type: 'Bearer',
    };

    return { token, tokens, user };
  } catch (err: unknown) {
    throw mapApiErrorToAuthError(err, {
      isLogin: true,
      requestedRole,
      fallbackMessage: 'Unable to sign in right now. Please try again shortly.',
    });
  }
};

/**
 * 2. REGISTER: POST /api/auth/register (Authoritative Web Backend contract, public)
 */
export const registerUser = async (
  payload: RegisterCredentials
): Promise<{
  success: boolean;
  message: string;
  pendingVerification?: boolean;
  user?: AuthUser;
  token?: string;
}> => {
  const assignedRole = payload.role === 'garage' ? 'garage' : 'owner';

  const requestBody: Record<string, string> = {
    fullName: payload.fullName.trim(),
    email: payload.email.trim().toLowerCase(),
    phone: payload.phone.trim(),
    password: payload.password,
    role: assignedRole,
  };

  if (assignedRole === 'garage') {
    if (payload.workshopName?.trim()) {
      requestBody.workshopName = payload.workshopName.trim();
    }
    if (payload.businessRegNumber?.trim()) {
      requestBody.businessRegNumber = payload.businessRegNumber.trim();
    }
    if (payload.city?.trim()) {
      requestBody.city = payload.city.trim();
    }
  }

  try {
    const data = await apiClient.post<any>('/api/auth/register', requestBody, {
      skipAuth: true,
    });

    const rawUser = data?.data?.user || data?.user;
    const normalizedUser = rawUser
      ? normalizeAuthUser(rawUser, requestBody.email, assignedRole)
      : undefined;
    const pendingVerification = Boolean(
      data?.pendingVerification ||
        (normalizedUser?.role === 'garage' && normalizedUser?.status === 'pending')
    );

    return {
      success: true,
      pendingVerification,
      message:
        data?.message ||
        (pendingVerification
          ? 'Garage partner account created and pending administrator verification.'
          : 'Vehicle owner account registered successfully.'),
      user: normalizedUser,
      token: pendingVerification ? undefined : data?.data?.token || data?.token,
    };
  } catch (err: unknown) {
    throw mapApiErrorToAuthError(err, {
      requestedRole: assignedRole,
      fallbackMessage: 'Registration failed. Please check your details and try again.',
    });
  }
};

/**
 * 3. SESSION VALIDATION: GET /api/auth/me (authenticated with Bearer token)
 */
export const verifyWithBackend = async (
  accessToken: string
): Promise<{ authenticated: boolean; user: AuthUser; raw: any }> => {
  try {
    const data = await apiClient.get<any>('/api/auth/me', {
      authToken: accessToken,
      skipUnauthorizedHandler: true,
    });

    if (!data?.data?.user) {
      throw new AuthServiceError(
        'Could not verify your session with the server.',
        'SERVER'
      );
    }

    const user = normalizeAuthUser(data.data.user);

    if (user.status === 'suspended') {
      throw new AuthServiceError(
        'Your account has been suspended. Please contact support.',
        'SUSPENDED',
        403
      );
    }

    if (user.role === 'garage' && user.status === 'pending') {
      throw new AuthServiceError(
        buildPendingGarageMessage(user),
        'PENDING_VERIFICATION',
        403
      );
    }

    return {
      authenticated: true,
      user,
      raw: data,
    };
  } catch (err: unknown) {
    throw mapApiErrorToAuthError(err, {
      fallbackMessage: 'Could not verify your session with the server.',
    });
  }
};

/**
 * 4. PROFILE UPDATE: PATCH /api/auth/profile (authenticated with Bearer token)
 */
export const updateProfileOnBackend = async (
  accessToken: string,
  updates: ProfileUpdatePayload
): Promise<AuthUser> => {
  try {
    const data = await apiClient.patch<any>('/api/auth/profile', updates, {
      authToken: accessToken,
    });

    if (!data?.data?.user) {
      throw new AuthServiceError(
        'Unable to update profile right now. Please try again.',
        'SERVER'
      );
    }

    return normalizeAuthUser(data.data.user);
  } catch (err: unknown) {
    throw mapApiErrorToAuthError(err, {
      fallbackMessage: 'Unable to update profile right now. Please try again.',
    });
  }
};

/**
 * 4b. PROFILE IMAGE UPLOAD: POST /api/auth/profile/image (authenticated multipart FormData)
 */
export const uploadProfileImageOnBackend = async (
  formData: FormData,
  accessToken?: string
): Promise<AuthUser> => {
  try {
    const data = await apiClient.post<any>('/api/auth/profile/image', formData, {
      authToken: accessToken,
      timeoutMs: 25000,
    });

    if (!data?.data?.user) {
      throw new AuthServiceError(
        'Unable to upload profile image right now. Please try again.',
        'SERVER'
      );
    }

    return normalizeAuthUser(data.data.user);
  } catch (err: unknown) {
    throw mapApiErrorToAuthError(err, {
      fallbackMessage: 'Unable to upload profile image right now. Please try again.',
    });
  }
};

/**
 * 5. PASSWORD RECOVERY: POST /api/auth/forgot-password (public)
 */
export const requestPasswordReset = async (
  email: string
): Promise<{ success: boolean; message: string; devCode?: string }> => {
  try {
    const data = await apiClient.post<any>(
      '/api/auth/forgot-password',
      { email: email.trim().toLowerCase() },
      { skipAuth: true }
    );

    return {
      success: true,
      message:
        data?.message ||
        'If an account exists for this email, a 6-digit reset code has been sent.',
      ...(typeof data?.devCode === 'string' ? { devCode: data.devCode } : {}),
    };
  } catch (err: unknown) {
    throw mapApiErrorToAuthError(err, {
      fallbackMessage:
        'Unable to start password recovery. Please check your email and try again.',
    });
  }
};

/**
 * 6. PASSWORD RECOVERY: POST /api/auth/verify-code (6-digit OTP -> resetToken, public)
 */
export const verifyResetCode = async (
  email: string,
  code: string
): Promise<{ success: boolean; message: string; resetToken: string }> => {
  try {
    const data = await apiClient.post<any>(
      '/api/auth/verify-code',
      {
        email: email.trim().toLowerCase(),
        code: code.trim(),
      },
      { skipAuth: true }
    );

    if (!data?.data?.resetToken) {
      throw new AuthServiceError(
        'Invalid or expired verification code. Please check your code or request a new one.',
        'VALIDATION',
        400
      );
    }

    return {
      success: true,
      message:
        data?.message || 'Verification code confirmed. You may now create a new password.',
      resetToken: String(data.data.resetToken),
    };
  } catch (err: unknown) {
    throw mapApiErrorToAuthError(err, {
      fallbackMessage:
        'Invalid or expired verification code. Please check your code or request a new one.',
    });
  }
};

/**
 * 7. PASSWORD RECOVERY: POST /api/auth/resend-code (public)
 */
export const resendResetCode = async (
  email: string
): Promise<{ success: boolean; message: string; devCode?: string }> => {
  try {
    const data = await apiClient.post<any>(
      '/api/auth/resend-code',
      { email: email.trim().toLowerCase() },
      { skipAuth: true }
    );

    return {
      success: true,
      message:
        data?.message ||
        'If an account exists for this email, a new 6-digit verification code has been sent.',
      ...(typeof data?.devCode === 'string' ? { devCode: data.devCode } : {}),
    };
  } catch (err: unknown) {
    throw mapApiErrorToAuthError(err, {
      fallbackMessage:
        'Unable to resend verification code right now. Please try again shortly.',
    });
  }
};

/**
 * 8. PASSWORD RECOVERY: POST /api/auth/reset-password (public)
 */
export const confirmPasswordReset = async (
  email: string,
  resetToken: string,
  newPassword: string
): Promise<{ success: boolean; message: string }> => {
  try {
    const data = await apiClient.post<any>(
      '/api/auth/reset-password',
      {
        email: email.trim().toLowerCase(),
        resetToken: resetToken.trim(),
        newPassword,
      },
      { skipAuth: true }
    );

    return {
      success: true,
      message:
        data?.message ||
        'Password has been reset successfully. You can now sign in with your new password.',
    };
  } catch (err: unknown) {
    throw mapApiErrorToAuthError(err, {
      fallbackMessage:
        'Unable to reset your password. Your recovery session may have expired.',
    });
  }
};

export default {
  login,
  registerUser,
  verifyWithBackend,
  updateProfileOnBackend,
  uploadProfileImageOnBackend,
  requestPasswordReset,
  verifyResetCode,
  resendResetCode,
  confirmPasswordReset,
};
