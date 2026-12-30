import { apiClient } from './apiClient';
import { APP_CONFIG, resolveWebBaseUrl } from '../constants/config';
import {
  CreateShareLinkPayload,
  PublicShareSession,
  ShareLink,
  ShareLinkCreateResult,
  ShareLinkStatus,
} from '../types/domain.types';

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  count?: number;
  data: T;
}

const PUBLIC_WEB_SHARE_PATH_PREFIX = '/shared/vehicle';

export interface PublicShareUrlResult {
  url: string | null;
  error: string | null;
}

/**
 * Builds the human-readable AutoCare 360 web viewer URL for a raw share token.
 * Matches Web Frontend App.tsx route `/shared/vehicle/:token` (BuyerSharedRecordViewPage).
 * Never silently falls back to the raw backend JSON API endpoint.
 */
export const resolvePublicShareUrl = (
  rawToken: string,
  options?: { webBaseUrl?: string; isProduction?: boolean }
): PublicShareUrlResult => {
  const trimmedToken = (rawToken || '').trim();
  if (!trimmedToken) {
    return {
      url: null,
      error: 'A valid share token is required to build a shareable link.',
    };
  }

  const webConfig =
    options?.webBaseUrl !== undefined || options?.isProduction !== undefined
      ? resolveWebBaseUrl(options.webBaseUrl, { isProduction: options.isProduction })
      : {
          url: APP_CONFIG.WEB_BASE_URL,
          configured: APP_CONFIG.IS_WEB_CONFIGURED,
          error: APP_CONFIG.WEB_CONFIG_ERROR,
        };

  if (!webConfig.configured || !webConfig.url) {
    return {
      url: null,
      error:
        webConfig.error ||
        'Public web viewer URL is not configured (EXPO_PUBLIC_WEB_BASE_URL).',
    };
  }

  const cleanOrigin = webConfig.url.replace(/\/+$/, '');
  return {
    url: `${cleanOrigin}${PUBLIC_WEB_SHARE_PATH_PREFIX}/${encodeURIComponent(trimmedToken)}`,
    error: null,
  };
};

export const sharingService = {
  async createShareLink(
    payload: CreateShareLinkPayload
  ): Promise<ShareLinkCreateResult> {
    const res = await apiClient.post<ApiEnvelope<ShareLinkCreateResult>>(
      '/api/share-links',
      payload
    );
    return {
      shareLink: res.data.shareLink,
      rawToken: res.data.rawToken,
    };
  },

  async getShareLinks(params?: {
    vehicleId?: string;
    status?: ShareLinkStatus;
  }): Promise<ShareLink[]> {
    const res = await apiClient.get<ApiEnvelope<{ shareLinks: ShareLink[] }>>(
      '/api/share-links',
      { query: params }
    );
    return Array.isArray(res?.data?.shareLinks) ? res.data.shareLinks : [];
  },

  async getShareLinkById(shareLinkId: string): Promise<ShareLink> {
    const res = await apiClient.get<ApiEnvelope<{ shareLink: ShareLink }>>(
      `/api/share-links/${encodeURIComponent(shareLinkId)}`
    );
    return res.data.shareLink;
  },

  async revokeShareLink(shareLinkId: string): Promise<ShareLink> {
    const res = await apiClient.patch<ApiEnvelope<{ shareLink: ShareLink }>>(
      `/api/share-links/${encodeURIComponent(shareLinkId)}/revoke`,
      {}
    );
    return res.data.shareLink;
  },

  async deleteShareLink(shareLinkId: string): Promise<void> {
    await apiClient.delete<ApiEnvelope<Record<string, unknown>>>(
      `/api/share-links/${encodeURIComponent(shareLinkId)}`
    );
  },

  async getPublicShareLink(token: string): Promise<PublicShareSession> {
    const res = await apiClient.get<ApiEnvelope<PublicShareSession>>(
      `/api/share-links/public/${encodeURIComponent(token)}`,
      { skipAuth: true }
    );
    return res.data;
  },

  resolvePublicShareUrl,

  buildPublicShareUrl(rawToken: string): string | null {
    return resolvePublicShareUrl(rawToken).url;
  },
};
