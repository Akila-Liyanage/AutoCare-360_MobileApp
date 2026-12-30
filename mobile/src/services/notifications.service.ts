import { apiClient } from './apiClient';
import {
  AppNotification,
  CreateNotificationPayload,
  NotificationDraft,
  NotificationSettings,
  NotificationSettingsUpdatePayload,
  SaveNotificationDraftPayload,
} from '../types/domain.types';

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  inAppNotifications: true,
  serviceReminders: true,
  documentExpiryAlerts: true,
  emailNotifications: true,
  serviceEmails: true,
  documentExpiryEmails: true,
  quotationEmails: true,
  transferEmails: true,
};

const normalizeSettings = (
  raw?: Partial<NotificationSettings> | null
): NotificationSettings => ({
  inAppNotifications:
    typeof raw?.inAppNotifications === 'boolean'
      ? raw.inAppNotifications
      : DEFAULT_NOTIFICATION_SETTINGS.inAppNotifications,
  serviceReminders:
    typeof raw?.serviceReminders === 'boolean'
      ? raw.serviceReminders
      : DEFAULT_NOTIFICATION_SETTINGS.serviceReminders,
  documentExpiryAlerts:
    typeof raw?.documentExpiryAlerts === 'boolean'
      ? raw.documentExpiryAlerts
      : DEFAULT_NOTIFICATION_SETTINGS.documentExpiryAlerts,
  emailNotifications:
    typeof raw?.emailNotifications === 'boolean'
      ? raw.emailNotifications
      : DEFAULT_NOTIFICATION_SETTINGS.emailNotifications,
  serviceEmails:
    typeof raw?.serviceEmails === 'boolean'
      ? raw.serviceEmails
      : DEFAULT_NOTIFICATION_SETTINGS.serviceEmails,
  documentExpiryEmails:
    typeof raw?.documentExpiryEmails === 'boolean'
      ? raw.documentExpiryEmails
      : DEFAULT_NOTIFICATION_SETTINGS.documentExpiryEmails,
  quotationEmails:
    typeof raw?.quotationEmails === 'boolean'
      ? raw.quotationEmails
      : DEFAULT_NOTIFICATION_SETTINGS.quotationEmails,
  transferEmails:
    typeof raw?.transferEmails === 'boolean'
      ? raw.transferEmails
      : DEFAULT_NOTIFICATION_SETTINGS.transferEmails,
});

interface NotificationsListEnvelope {
  success: boolean;
  count?: number;
  unreadCount?: number;
  data: {
    notifications: AppNotification[];
  };
}

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface NotificationsListResult {
  notifications: AppNotification[];
  unreadCount: number;
}

export const notificationsService = {
  async getNotifications(params?: {
    status?: 'unread' | 'read';
    vehicleId?: string;
    priority?: 'low' | 'medium' | 'high';
    type?: string;
  }): Promise<NotificationsListResult> {
    const res = await apiClient.get<NotificationsListEnvelope>(
      '/api/notifications',
      { query: params }
    );
    const list = Array.isArray(res?.data?.notifications)
      ? res.data.notifications
      : [];
    const unreadCount =
      typeof res?.unreadCount === 'number'
        ? res.unreadCount
        : list.filter((n) => n.status === 'unread').length;
    return { notifications: list, unreadCount };
  },

  async createNotification(
    payload: CreateNotificationPayload
  ): Promise<AppNotification> {
    const res = await apiClient.post<ApiEnvelope<{ notification: AppNotification }>>(
      '/api/notifications',
      payload
    );
    return res.data.notification;
  },

  async getUnreadCount(): Promise<number> {
    const res = await apiClient.get<ApiEnvelope<{ unreadCount: number }>>(
      '/api/notifications/unread-count'
    );
    return typeof res?.data?.unreadCount === 'number' ? res.data.unreadCount : 0;
  },

  async markAllRead(): Promise<{ modifiedCount: number; unreadCount: number }> {
    const res = await apiClient.patch<
      ApiEnvelope<{ modifiedCount: number; unreadCount: number }>
    >('/api/notifications/mark-all-read', {});
    return {
      modifiedCount: res?.data?.modifiedCount ?? 0,
      unreadCount: res?.data?.unreadCount ?? 0,
    };
  },

  async markAsRead(notificationId: string): Promise<AppNotification> {
    const res = await apiClient.patch<ApiEnvelope<{ notification: AppNotification }>>(
      `/api/notifications/${encodeURIComponent(notificationId)}/read`,
      {}
    );
    return res.data.notification;
  },

  async markAsUnread(notificationId: string): Promise<AppNotification> {
    const res = await apiClient.patch<ApiEnvelope<{ notification: AppNotification }>>(
      `/api/notifications/${encodeURIComponent(notificationId)}/unread`,
      {}
    );
    return res.data.notification;
  },

  async dismissNotification(notificationId: string): Promise<AppNotification> {
    const res = await apiClient.patch<ApiEnvelope<{ notification: AppNotification }>>(
      `/api/notifications/${encodeURIComponent(notificationId)}/dismiss`,
      {}
    );
    return res.data.notification;
  },

  async deleteNotification(notificationId: string): Promise<void> {
    await apiClient.delete<ApiEnvelope<Record<string, unknown>>>(
      `/api/notifications/${encodeURIComponent(notificationId)}`
    );
  },

  async getNotificationSettings(): Promise<NotificationSettings> {
    const res = await apiClient.get<
      ApiEnvelope<{ settings: Partial<NotificationSettings> }>
    >('/api/notifications/settings');
    return normalizeSettings(res?.data?.settings);
  },

  async updateNotificationSettings(
    settings: NotificationSettingsUpdatePayload
  ): Promise<NotificationSettings> {
    const res = await apiClient.patch<
      ApiEnvelope<{ settings: Partial<NotificationSettings> }>
    >('/api/notifications/settings', settings);
    return normalizeSettings(res?.data?.settings);
  },

  async createDraft(
    payload: SaveNotificationDraftPayload
  ): Promise<NotificationDraft> {
    const res = await apiClient.post<ApiEnvelope<{ draft: NotificationDraft }>>(
      '/api/notifications/drafts',
      payload
    );
    return res.data.draft;
  },

  async getDrafts(): Promise<NotificationDraft[]> {
    const res = await apiClient.get<ApiEnvelope<{ drafts: NotificationDraft[] }>>(
      '/api/notifications/drafts'
    );
    return Array.isArray(res?.data?.drafts) ? res.data.drafts : [];
  },

  async getDraftById(draftId: string): Promise<NotificationDraft> {
    const res = await apiClient.get<ApiEnvelope<{ draft: NotificationDraft }>>(
      `/api/notifications/drafts/${encodeURIComponent(draftId)}`
    );
    return res.data.draft;
  },

  async updateDraft(
    draftId: string,
    payload: SaveNotificationDraftPayload
  ): Promise<NotificationDraft> {
    const res = await apiClient.patch<ApiEnvelope<{ draft: NotificationDraft }>>(
      `/api/notifications/drafts/${encodeURIComponent(draftId)}`,
      payload
    );
    return res.data.draft;
  },

  async deleteDraft(draftId: string): Promise<void> {
    await apiClient.delete<ApiEnvelope<Record<string, unknown>>>(
      `/api/notifications/drafts/${encodeURIComponent(draftId)}`
    );
  },
};
