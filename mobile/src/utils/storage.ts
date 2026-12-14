import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { AuthTokens, AuthUser } from '../types/auth.types';

// SecureStore keys must only contain alphanumeric characters, ".", "-", and "_"
const SECURE_KEYS = {
  AUTH_TOKENS: 'autocare360_auth_tokens',
  AUTH_USER: 'autocare360_auth_user',
} as const;

// Legacy AsyncStorage keys cleaned up after one-time migration to SecureStore
const LEGACY_ASYNC_KEYS = {
  AUTH_TOKENS: '@autocare360_tokens',
  AUTH_USER: '@autocare360_user',
} as const;

// Ephemeral in-memory fallback only when SecureStore is unavailable (e.g. web)
let memoryTokens: AuthTokens | null = null;
let memoryUser: AuthUser | null = null;
let migrationCompleted = false;

const isSecureStoreAvailable = async (): Promise<boolean> => {
  try {
    return await SecureStore.isAvailableAsync();
  } catch {
    return false;
  }
};

const safeJsonParse = <T>(raw: string | null): T | null => {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
};

const removeLegacyAsyncKeys = async (): Promise<void> => {
  try {
    await AsyncStorage.multiRemove([
      LEGACY_ASYNC_KEYS.AUTH_TOKENS,
      LEGACY_ASYNC_KEYS.AUTH_USER,
    ]);
  } catch {
    // Ignore legacy cleanup errors
  }
};

export const storage = {
  /**
   * Migrates any legacy AsyncStorage auth session once into SecureStore
   * and deletes the old plaintext AsyncStorage entries.
   */
  async migrateLegacySession(): Promise<void> {
    if (migrationCompleted) return;
    migrationCompleted = true;

    try {
      const [legacyTokensRaw, legacyUserRaw] = await Promise.all([
        AsyncStorage.getItem(LEGACY_ASYNC_KEYS.AUTH_TOKENS),
        AsyncStorage.getItem(LEGACY_ASYNC_KEYS.AUTH_USER),
      ]);

      if (!legacyTokensRaw && !legacyUserRaw) {
        return;
      }

      const parsedTokens = safeJsonParse<AuthTokens>(legacyTokensRaw);
      const parsedUser = safeJsonParse<AuthUser>(legacyUserRaw);
      const secureAvailable = await isSecureStoreAvailable();

      if (secureAvailable) {
        const existingSecureTokens = await SecureStore.getItemAsync(
          SECURE_KEYS.AUTH_TOKENS
        );
        if (!existingSecureTokens && parsedTokens?.access_token) {
          await SecureStore.setItemAsync(
            SECURE_KEYS.AUTH_TOKENS,
            JSON.stringify(parsedTokens)
          );
        }

        const existingSecureUser = await SecureStore.getItemAsync(
          SECURE_KEYS.AUTH_USER
        );
        if (!existingSecureUser && parsedUser?.email) {
          await SecureStore.setItemAsync(
            SECURE_KEYS.AUTH_USER,
            JSON.stringify(parsedUser)
          );
        }
      } else {
        if (!memoryTokens && parsedTokens?.access_token) {
          memoryTokens = parsedTokens;
        }
        if (!memoryUser && parsedUser?.email) {
          memoryUser = parsedUser;
        }
      }
    } catch {
      // Never print tokens or crash startup on migration failure
    } finally {
      await removeLegacyAsyncKeys();
    }
  },

  async saveTokens(tokens: AuthTokens): Promise<void> {
    try {
      const secureAvailable = await isSecureStoreAvailable();
      if (secureAvailable) {
        await SecureStore.setItemAsync(
          SECURE_KEYS.AUTH_TOKENS,
          JSON.stringify(tokens)
        );
      } else {
        memoryTokens = tokens;
      }
      await removeLegacyAsyncKeys();
    } catch {
      // Avoid logging sensitive token payloads
    }
  },

  async getTokens(): Promise<AuthTokens | null> {
    await this.migrateLegacySession();
    try {
      const secureAvailable = await isSecureStoreAvailable();
      if (secureAvailable) {
        const data = await SecureStore.getItemAsync(SECURE_KEYS.AUTH_TOKENS);
        return safeJsonParse<AuthTokens>(data);
      }
      return memoryTokens;
    } catch {
      return null;
    }
  },

  async saveUser(user: AuthUser): Promise<void> {
    try {
      const secureAvailable = await isSecureStoreAvailable();
      if (secureAvailable) {
        await SecureStore.setItemAsync(
          SECURE_KEYS.AUTH_USER,
          JSON.stringify(user)
        );
      } else {
        memoryUser = user;
      }
    } catch {
      // Avoid logging user credentials/session data
    }
  },

  async getUser(): Promise<AuthUser | null> {
    await this.migrateLegacySession();
    try {
      const secureAvailable = await isSecureStoreAvailable();
      if (secureAvailable) {
        const data = await SecureStore.getItemAsync(SECURE_KEYS.AUTH_USER);
        return safeJsonParse<AuthUser>(data);
      }
      return memoryUser;
    } catch {
      return null;
    }
  },

  async clearAuth(): Promise<void> {
    memoryTokens = null;
    memoryUser = null;
    try {
      const secureAvailable = await isSecureStoreAvailable();
      if (secureAvailable) {
        await Promise.all([
          SecureStore.deleteItemAsync(SECURE_KEYS.AUTH_TOKENS),
          SecureStore.deleteItemAsync(SECURE_KEYS.AUTH_USER),
        ]);
      }
    } catch {
      // Continue clearing legacy storage
    }
    await removeLegacyAsyncKeys();
  },
};
