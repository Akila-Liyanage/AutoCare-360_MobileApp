import { apiClient, buildApiUrl } from './apiClient';
import { APP_CONFIG } from '../constants/config';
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

  buildPublicShareUrl(rawToken: string): string {
    return buildApiUrl(
      APP_CONFIG.API_BASE_URL,
      `/api/share-links/public/${encodeURIComponent(rawToken)}`
    );
  },
};
