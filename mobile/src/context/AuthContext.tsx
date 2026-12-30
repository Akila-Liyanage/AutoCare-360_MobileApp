import React, { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react';
import {
  AuthContextType,
  AuthUser,
  AuthTokens,
  LoginCredentials,
  ProfileUpdatePayload,
  RegisterCredentials,
} from '../types/auth.types';
import {
  resetUnauthorizedHandling,
  setUnauthorizedHandler,
} from '../services/apiClient';
import {
  AuthServiceError,
  isJwtExpired,
  login as apiLogin,
  registerUser as apiRegister,
  updateProfileOnBackend,
  uploadProfileImageOnBackend,
  verifyWithBackend,
} from '../services/auth.service';
import { storage } from '../utils/storage';

export interface SessionEpochGuard {
  current(): number;
  advance(): number;
  isCurrent(capturedEpoch: number): boolean;
}

/**
 * Monotonic session generation counter used to discard late async responses
 * that complete after logout, 401 session invalidation, or account switching.
 */
export const createSessionEpochGuard = (): SessionEpochGuard => {
  let epoch = 0;
  return {
    current: () => epoch,
    advance: () => {
      epoch += 1;
      return epoch;
    },
    isCurrent: (capturedEpoch: number) => capturedEpoch === epoch,
  };
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [tokens, setTokens] = useState<AuthTokens | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [pendingVerificationMessage, setPendingVerificationMessage] = useState<string | null>(
    null
  );
  const isPersistedSessionRef = useRef<boolean>(true);
  const sessionGuardRef = useRef<SessionEpochGuard>(createSessionEpochGuard());

  // Register global 401 session-invalidation subscriber (no circular imports)
  useEffect(() => {
    setUnauthorizedHandler((apiError) => {
      sessionGuardRef.current.advance();
      setTokens(null);
      setToken(null);
      setUser(null);
      setError(null);
      setPendingVerificationMessage(null);
      setSessionNotice(
        apiError.message || 'Your session has expired. Please sign in again.'
      );
    });

    return () => {
      setUnauthorizedHandler(null);
    };
  }, []);

  // Restore saved session from SecureStore and validate with GET /api/auth/me
  useEffect(() => {
    let isMounted = true;
    const initEpoch = sessionGuardRef.current.current();

    const initializeAuth = async () => {
      try {
        await storage.migrateLegacySession();
        const savedTokens = await storage.getTokens();
        const savedAccessToken = savedTokens?.access_token;

        if (!savedAccessToken || !sessionGuardRef.current.isCurrent(initEpoch)) {
          return;
        }

        if (isJwtExpired(savedAccessToken)) {
          await storage.clearAuth();
          if (isMounted && sessionGuardRef.current.isCurrent(initEpoch)) {
            setSessionNotice('Your session has expired. Please sign in again.');
          }
          return;
        }

        const verified = await verifyWithBackend(savedAccessToken);
        if (!isMounted || !sessionGuardRef.current.isCurrent(initEpoch)) return;

        resetUnauthorizedHandling();
        isPersistedSessionRef.current = true;
        setTokens(savedTokens);
        setToken(savedAccessToken);
        setUser(verified.user);
        setSessionNotice(null);
        setPendingVerificationMessage(null);
        await storage.saveUser(verified.user, { persist: true });
      } catch (err: unknown) {
        if (!isMounted || !sessionGuardRef.current.isCurrent(initEpoch)) return;

        setTokens(null);
        setToken(null);
        setUser(null);

        if (err instanceof AuthServiceError) {
          if (err.code === 'PENDING_VERIFICATION' || err.code === 'INACTIVE_GARAGE') {
            await storage.clearAuth();
            setPendingVerificationMessage(err.message);
            setSessionNotice(null);
          } else if (
            err.code === 'UNAUTHORIZED' ||
            err.code === 'FORBIDDEN' ||
            err.code === 'SUSPENDED'
          ) {
            await storage.clearAuth();
            setSessionNotice(
              err.code === 'SUSPENDED'
                ? err.message
                : 'Your previous session expired or is no longer valid. Please sign in again.'
            );
          } else if (err.code === 'SERVICE_UNAVAILABLE') {
            setSessionNotice(
              err.message ||
                'AutoCare 360 database service is temporarily unavailable. Please try again shortly.'
            );
          } else if (err.code === 'TIMEOUT' || err.code === 'NETWORK') {
            setSessionNotice(
              'Unable to verify your saved session because the server could not be reached. Please check your connection and sign in again.'
            );
          } else {
            await storage.clearAuth();
            setSessionNotice('Could not restore your previous session. Please sign in again.');
          }
        } else {
          await storage.clearAuth();
          setSessionNotice('Could not restore your previous session. Please sign in again.');
        }
      } finally {
        if (isMounted) {
          setIsInitializing(false);
        }
      }
    };

    initializeAuth();

    return () => {
      isMounted = false;
    };
  }, []);

  const login = async (credentials: LoginCredentials): Promise<boolean> => {
    const loginEpoch = sessionGuardRef.current.advance();
    setIsLoading(true);
    setError(null);
    setSessionNotice(null);
    setPendingVerificationMessage(null);

    try {
      // Clear any previous session before establishing a new account session
      await storage.clearAuth();
      setToken(null);
      setTokens(null);
      setUser(null);

      const { token: authToken, tokens: newTokens, user: newUser } = await apiLogin(credentials);

      // Discard late login response if logout or another login superseded it
      if (!sessionGuardRef.current.isCurrent(loginEpoch)) {
        return false;
      }

      if (newUser.role === 'garage' && newUser.status === 'pending') {
        const pendingMsg =
          'Your garage account is pending administrator verification. Access will be enabled once approved.';
        setPendingVerificationMessage(pendingMsg);
        await storage.clearAuth();
        throw new AuthServiceError(pendingMsg, 'PENDING_VERIFICATION', 403);
      }

      if (newUser.role === 'garage' && newUser.status && newUser.status !== 'active') {
        const inactiveMsg =
          'Your garage account is not active yet. Please wait for administrator verification.';
        setPendingVerificationMessage(inactiveMsg);
        await storage.clearAuth();
        throw new AuthServiceError(inactiveMsg, 'INACTIVE_GARAGE', 403);
      }

      const shouldPersist = credentials.rememberDevice !== false;
      isPersistedSessionRef.current = shouldPersist;

      // Always keep the active token in memory for apiClient; persist to SecureStore only when Remember Device is checked
      await storage.saveTokens(newTokens, { persist: shouldPersist });
      await storage.saveUser(newUser, { persist: shouldPersist });

      resetUnauthorizedHandling();
      setToken(authToken);
      setTokens(newTokens);
      setUser(newUser);

      return true;
    } catch (err: unknown) {
      if (
        err instanceof AuthServiceError &&
        (err.code === 'PENDING_VERIFICATION' || err.code === 'INACTIVE_GARAGE')
      ) {
        setPendingVerificationMessage(err.message);
      } else {
        const message = err instanceof Error ? err.message : 'Login failed. Please try again.';
        setError(message);
      }
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (
    credentials: RegisterCredentials
  ): Promise<{ success: boolean; message: string; pendingVerification?: boolean }> => {
    setIsLoading(true);
    setError(null);
    setSessionNotice(null);

    try {
      const result = await apiRegister(credentials);
      if (result.pendingVerification) {
        setPendingVerificationMessage(result.message);
      }
      return {
        success: result.success,
        message: result.message,
        pendingVerification: result.pendingVerification,
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Registration failed';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const updateProfile = async (updates: ProfileUpdatePayload): Promise<AuthUser> => {
    const activeToken = token || tokens?.access_token;
    const capturedEpoch = sessionGuardRef.current.current();
    if (!activeToken) {
      throw new AuthServiceError(
        'Your session has expired. Please sign in again.',
        'UNAUTHORIZED',
        401
      );
    }

    try {
      const updatedUser = await updateProfileOnBackend(activeToken, updates);
      if (!sessionGuardRef.current.isCurrent(capturedEpoch)) {
        throw new AuthServiceError(
          'Your session ended before this update completed.',
          'UNAUTHORIZED',
          401
        );
      }
      setUser(updatedUser);
      await storage.saveUser(updatedUser, { persist: isPersistedSessionRef.current });
      return updatedUser;
    } catch (err: unknown) {
      if (
        sessionGuardRef.current.isCurrent(capturedEpoch) &&
        err instanceof AuthServiceError &&
        (err.code === 'UNAUTHORIZED' || err.code === 'SUSPENDED')
      ) {
        sessionGuardRef.current.advance();
        await storage.clearAuth();
        setTokens(null);
        setToken(null);
        setUser(null);
        setSessionNotice(err.message);
      }
      throw err;
    }
  };

  const uploadProfileImage = async (formData: FormData): Promise<AuthUser> => {
    const activeToken = token || tokens?.access_token;
    const capturedEpoch = sessionGuardRef.current.current();
    if (!activeToken) {
      throw new AuthServiceError('Your session has expired. Please sign in again.', 'UNAUTHORIZED', 401);
    }
    const updatedUser = await uploadProfileImageOnBackend(formData, activeToken);
    if (!sessionGuardRef.current.isCurrent(capturedEpoch)) {
      throw new AuthServiceError(
        'Your session ended before this upload completed.',
        'UNAUTHORIZED',
        401
      );
    }
    setUser(updatedUser);
    await storage.saveUser(updatedUser, { persist: isPersistedSessionRef.current });
    return updatedUser;
  };

  const logout = async (): Promise<void> => {
    sessionGuardRef.current.advance();
    setIsLoading(true);
    try {
      await storage.clearAuth();
      setTokens(null);
      setToken(null);
      setUser(null);
      setError(null);
      setSessionNotice(null);
      setPendingVerificationMessage(null);
    } finally {
      setIsLoading(false);
    }
  };

  const clearError = () => {
    setError(null);
  };

  const clearSessionNotice = () => {
    setSessionNotice(null);
  };

  const clearPendingVerification = () => {
    setPendingVerificationMessage(null);
  };

  const verifyTokenWithBackend = async (): Promise<{
    success: boolean;
    data?: any;
    error?: string;
  }> => {
    const activeToken = token || tokens?.access_token;
    const capturedEpoch = sessionGuardRef.current.current();
    if (!activeToken) {
      return { success: false, error: 'No active access token' };
    }

    try {
      const verified = await verifyWithBackend(activeToken);
      if (!sessionGuardRef.current.isCurrent(capturedEpoch)) {
        return { success: false, error: 'Session invalidated' };
      }
      setUser(verified.user);
      return { success: true, data: verified.raw };
    } catch (err: unknown) {
      if (
        sessionGuardRef.current.isCurrent(capturedEpoch) &&
        err instanceof AuthServiceError &&
        (err.code === 'UNAUTHORIZED' ||
          err.code === 'FORBIDDEN' ||
          err.code === 'SUSPENDED' ||
          err.code === 'PENDING_VERIFICATION' ||
          err.code === 'INACTIVE_GARAGE')
      ) {
        sessionGuardRef.current.advance();
        await storage.clearAuth();
        setTokens(null);
        setToken(null);
        setUser(null);
        if (err.code === 'PENDING_VERIFICATION' || err.code === 'INACTIVE_GARAGE') {
          setPendingVerificationMessage(err.message);
        } else {
          setSessionNotice(err.message);
        }
      }
      const msg = err instanceof Error ? err.message : 'Verification failed';
      return { success: false, error: msg };
    }
  };

  const isValidRole =
    user?.role === 'owner' || user?.role === 'garage' || user?.role === 'admin';
  const isAuthenticated = Boolean(
    user &&
      isValidRole &&
      (token || tokens?.access_token) &&
      user.status !== 'suspended' &&
      !(user.role === 'garage' && user.status !== 'active')
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        tokens,
        isAuthenticated,
        isInitializing,
        isLoading,
        error,
        sessionNotice,
        pendingVerificationMessage,
        login,
        register,
        updateProfile,
        uploadProfileImage,
        logout,
        clearError,
        clearSessionNotice,
        clearPendingVerification,
        verifyTokenWithBackend,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
