import { Platform } from 'react-native';

/**
 * AutoCare 360 - Mobile Application & Backend Configuration
 */
const isValidHttpUrl = (value: string): boolean => /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(value);

const resolveApiBaseUrl = (): { url: string; configured: boolean } => {
  const raw = (process.env.EXPO_PUBLIC_API_BASE_URL || '').trim().replace(/\/+$/, '');
  const hasPlaceholder = raw.includes('YOUR_LAN_IP');

  if (raw && !hasPlaceholder && isValidHttpUrl(raw)) {
    return { url: raw, configured: true };
  }

  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.warn(
      '[AutoCare 360 Config] EXPO_PUBLIC_API_BASE_URL is missing or uses a placeholder. ' +
        'Copy mobile/.env.example to mobile/.env and set your backend URL. Falling back to local dev host.'
    );
    const devFallback =
      Platform.OS === 'android' ? 'http://10.0.2.2:5000' : 'http://localhost:5000';
    return { url: devFallback, configured: true };
  }

  return { url: '', configured: false };
};

const resolved = resolveApiBaseUrl();

export const APP_CONFIG = {
  // AutoCare 360 Express REST API Base URL
  API_BASE_URL: resolved.url,
  IS_API_CONFIGURED: resolved.configured,
  AUTH_REQUEST_TIMEOUT_MS: 10000,
};

export default APP_CONFIG;
