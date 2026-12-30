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

// In-memory session cache:
// - Holds the active session for both persisted (Remember Device ON) and
//   ephemeral (Remember Device OFF) logins while the app is running.
// - Never written to AsyncStorage; only written to SecureStore when persist=true.
let memoryTokens: AuthTokens | null = null;
let memoryUser: AuthUser | null = null;
let migrationCompleted = false;

export interface SessionPersistOptions {
  /** When true (default), persists to SecureStore; when false, keeps session in memory only and clears SecureStore. */
  persist?: boolean;
}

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

  async saveTokens(
    tokens: AuthTokens,
    options: SessionPersistOptions = {}
  ): Promise<void> {
    const persist = options.persist !== false;
    memoryTokens = tokens;
    try {
      const secureAvailable = await isSecureStoreAvailable();
      if (secureAvailable) {
        if (persist) {
          await SecureStore.setItemAsync(
            SECURE_KEYS.AUTH_TOKENS,
            JSON.stringify(tokens)
          );
        } else {
          await SecureStore.deleteItemAsync(SECURE_KEYS.AUTH_TOKENS);
        }
      }
      await removeLegacyAsyncKeys();
    } catch {
      // Avoid logging sensitive token payloads
    }
  },

  async getTokens(): Promise<AuthTokens | null> {
    if (memoryTokens?.access_token) {
      return memoryTokens;
    }
    await this.migrateLegacySession();
    if (memoryTokens?.access_token) {
      return memoryTokens;
    }
    try {
      const secureAvailable = await isSecureStoreAvailable();
      if (secureAvailable) {
        const data = await SecureStore.getItemAsync(SECURE_KEYS.AUTH_TOKENS);
        const parsed = safeJsonParse<AuthTokens>(data);
        if (parsed?.access_token) {
          memoryTokens = parsed;
        }
        return parsed;
      }
      return memoryTokens;
    } catch {
      return null;
    }
  },

  async saveUser(
    user: AuthUser,
    options: SessionPersistOptions = {}
  ): Promise<void> {
    const persist = options.persist !== false;
    memoryUser = user;
    try {
      const secureAvailable = await isSecureStoreAvailable();
      if (secureAvailable) {
        if (persist) {
          await SecureStore.setItemAsync(
            SECURE_KEYS.AUTH_USER,
            JSON.stringify(user)
          );
        } else {
          await SecureStore.deleteItemAsync(SECURE_KEYS.AUTH_USER);
        }
      }
    } catch {
      // Avoid logging user credentials/session data
    }
  },

  async getUser(): Promise<AuthUser | null> {
    if (memoryUser) {
      return memoryUser;
    }
    await this.migrateLegacySession();
    if (memoryUser) {
      return memoryUser;
    }
    try {
      const secureAvailable = await isSecureStoreAvailable();
      if (secureAvailable) {
        const data = await SecureStore.getItemAsync(SECURE_KEYS.AUTH_USER);
        const parsed = safeJsonParse<AuthUser>(data);
        if (parsed) {
          memoryUser = parsed;
        }
        return parsed;
      }
      return memoryUser;
    } catch {
      return null;
    }
  },

  /**
   * Clears only the in-memory session cache (simulates an app cold restart in tests
   * without erasing persisted SecureStore entries).
   */
  clearMemorySession(): void {
    memoryTokens = null;
    memoryUser = null;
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
