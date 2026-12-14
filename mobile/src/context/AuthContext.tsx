import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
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
  login as apiLogin,
  registerUser as apiRegister,
  updateProfileOnBackend,
  uploadProfileImageOnBackend,
  verifyWithBackend,
} from '../services/auth.service';
import { storage } from '../utils/storage';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [tokens, setTokens] = useState<AuthTokens | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [pendingVerificationMessage, setPendingVerificationMessage] = useState<string | null>(
    null
  );

  // Register global 401 session-invalidation subscriber (no circular imports)
  useEffect(() => {
    setUnauthorizedHandler((apiError) => {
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

    const initializeAuth = async () => {
      try {
        await storage.migrateLegacySession();
        const savedTokens = await storage.getTokens();
        const savedAccessToken = savedTokens?.access_token;

        if (!savedAccessToken) {
          return;
        }

        const verified = await verifyWithBackend(savedAccessToken);
        if (!isMounted) return;

        resetUnauthorizedHandling();
        setTokens(savedTokens);
        setToken(savedAccessToken);
        setUser(verified.user);
        setSessionNotice(null);
        setPendingVerificationMessage(null);
        await storage.saveUser(verified.user);
      } catch (err: unknown) {
        if (!isMounted) return;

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
          setIsLoading(false);
        }
      }
    };

    initializeAuth();

    return () => {
      isMounted = false;
    };
  }, []);

  const login = async (credentials: LoginCredentials): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    setSessionNotice(null);
    setPendingVerificationMessage(null);

    try {
      const { token: authToken, tokens: newTokens, user: newUser } = await apiLogin(credentials);

      if (newUser.role === 'garage' && newUser.status === 'pending') {
        const pendingMsg =
          'Your garage account is pending administrator verification. Access will be enabled once approved.';
        setPendingVerificationMessage(pendingMsg);
        await storage.clearAuth();
        throw new AuthServiceError(pendingMsg, 'PENDING_VERIFICATION', 403);
      }

      resetUnauthorizedHandling();
      setToken(authToken);
      setTokens(newTokens);
      setUser(newUser);

      if (credentials.rememberDevice !== false) {
        await storage.saveTokens(newTokens);
        await storage.saveUser(newUser);
      } else {
        await storage.clearAuth();
      }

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
    if (!activeToken) {
      throw new AuthServiceError(
        'Your session has expired. Please sign in again.',
        'UNAUTHORIZED',
        401
      );
    }

    try {
      const updatedUser = await updateProfileOnBackend(activeToken, updates);
      setUser(updatedUser);
      await storage.saveUser(updatedUser);
      return updatedUser;
    } catch (err: unknown) {
      if (
        err instanceof AuthServiceError &&
        (err.code === 'UNAUTHORIZED' || err.code === 'SUSPENDED')
      ) {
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
    if (!activeToken) {
      throw new AuthServiceError('Your session has expired. Please sign in again.', 'UNAUTHORIZED', 401);
    }
    const updatedUser = await uploadProfileImageOnBackend(formData, activeToken);
    setUser(updatedUser);
    await storage.saveUser(updatedUser);
    return updatedUser;
  };

  const logout = async (): Promise<void> => {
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
    if (!activeToken) {
      return { success: false, error: 'No active access token' };
    }

    try {
      const verified = await verifyWithBackend(activeToken);
      setUser(verified.user);
      return { success: true, data: verified.raw };
    } catch (err: unknown) {
      if (
        err instanceof AuthServiceError &&
        (err.code === 'UNAUTHORIZED' ||
          err.code === 'FORBIDDEN' ||
          err.code === 'SUSPENDED' ||
          err.code === 'PENDING_VERIFICATION')
      ) {
        await storage.clearAuth();
        setTokens(null);
        setToken(null);
        setUser(null);
        if (err.code === 'PENDING_VERIFICATION') {
          setPendingVerificationMessage(err.message);
        } else {
          setSessionNotice(err.message);
        }
      }
      const msg = err instanceof Error ? err.message : 'Verification failed';
      return { success: false, error: msg };
    }
  };

  const isAuthenticated = Boolean(
    user &&
      (token || tokens?.access_token) &&
      user.status !== 'suspended' &&
      !(user.role === 'garage' && user.status === 'pending')
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        tokens,
        isAuthenticated,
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
