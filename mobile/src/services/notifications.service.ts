import { apiClient } from './apiClient';
import {
  AppNotification,
  CreateNotificationPayload,
} from '../types/domain.types';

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
};
