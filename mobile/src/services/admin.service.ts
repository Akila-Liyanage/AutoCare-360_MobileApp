import { apiClient } from './apiClient';
import {
  AdminAccountRole,
  AdminAccountStatus,
  AdminAnalytics,
  AdminAuditLog,
  AdminAuditLogsQueryParams,
  AdminAuditLogsResult,
  AdminGarage,
  AdminGaragesQueryParams,
  AdminStats,
  AdminUser,
  AdminUsersQueryParams,
  AdminUsersListResult,
  CreateAdminUserPayload,
} from '../types/domain.types';

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  count?: number;
  total?: number;
  page?: number;
  totalPages?: number;
  data: T;
}

export const adminService = {
  async getStats(): Promise<AdminStats> {
    const res = await apiClient.get<ApiEnvelope<AdminStats>>('/api/admin/stats');
    return {
      users: {
        total: res?.data?.users?.total ?? 0,
        owners: res?.data?.users?.owners ?? 0,
        garages: res?.data?.users?.garages ?? 0,
        pendingGarages: res?.data?.users?.pendingGarages ?? 0,
      },
      vehicles: {
        total: res?.data?.vehicles?.total ?? 0,
      },
      serviceRecords: {
        total: res?.data?.serviceRecords?.total ?? 0,
      },
      auditLogs: {
        total: res?.data?.auditLogs?.total ?? 0,
      },
    };
  },

  async getUserAnalytics(): Promise<AdminAnalytics> {
    const res = await apiClient.get<ApiEnvelope<AdminAnalytics>>(
      '/api/admin/user-analytics'
    );
    return {
      overview: {
        totalUsers: res?.data?.overview?.totalUsers ?? 0,
        totalOwners: res?.data?.overview?.totalOwners ?? 0,
        totalGarages: res?.data?.overview?.totalGarages ?? 0,
        totalAdmins: res?.data?.overview?.totalAdmins ?? 0,
        activeUsers: res?.data?.overview?.activeUsers ?? 0,
        pendingUsers: res?.data?.overview?.pendingUsers ?? 0,
        suspendedUsers: res?.data?.overview?.suspendedUsers ?? 0,
        totalVehicles: res?.data?.overview?.totalVehicles ?? 0,
        avgVehiclesPerOwner: res?.data?.overview?.avgVehiclesPerOwner ?? '0.0',
        activityRate: res?.data?.overview?.activityRate ?? '0%',
        growthRate: res?.data?.overview?.growthRate ?? 'N/A',
      },
      cityStats: Array.isArray(res?.data?.cityStats) ? res.data.cityStats : [],
    };
  },

  async getUsers(params?: AdminUsersQueryParams): Promise<AdminUsersListResult> {
    const res = await apiClient.get<ApiEnvelope<{ users: AdminUser[] }>>(
      '/api/admin/users',
      {
        query: {
          role: params?.role,
          status: params?.status,
          search: params?.search?.trim() || undefined,
          sort: params?.sort,
          page: params?.page,
          limit: params?.limit,
        },
      }
    );
    const users = Array.isArray(res?.data?.users) ? res.data.users : [];
    return {
      users,
      total: typeof res?.total === 'number' ? res.total : users.length,
      page: typeof res?.page === 'number' ? res.page : 1,
      totalPages: typeof res?.totalPages === 'number' ? res.totalPages : 1,
    };
  },

  async createUser(payload: CreateAdminUserPayload): Promise<AdminUser> {
    const res = await apiClient.post<ApiEnvelope<{ user: AdminUser }>>(
      '/api/admin/users',
      payload
    );
    return res.data.user;
  },

  async updateUserStatus(
    userId: string,
    status: AdminAccountStatus,
    reason?: string
  ): Promise<AdminUser> {
    const res = await apiClient.patch<ApiEnvelope<{ user: AdminUser }>>(
      `/api/admin/users/${encodeURIComponent(userId)}/status`,
      {
        status,
        ...(reason && reason.trim() ? { reason: reason.trim() } : {}),
      }
    );
    return res.data.user;
  },

  async updateUserRole(
    userId: string,
    role: AdminAccountRole
  ): Promise<AdminUser> {
    const res = await apiClient.patch<ApiEnvelope<{ user: AdminUser }>>(
      `/api/admin/users/${encodeURIComponent(userId)}/role`,
      { role }
    );
    return res.data.user;
  },

  async deleteUser(userId: string): Promise<{ message: string }> {
    const res = await apiClient.delete<ApiEnvelope<Record<string, unknown>>>(
      `/api/admin/users/${encodeURIComponent(userId)}`
    );
    return {
      message: res?.message || 'User deleted successfully.',
    };
  },

  async getGarages(params?: AdminGaragesQueryParams): Promise<AdminGarage[]> {
    const res = await apiClient.get<ApiEnvelope<{ garages: AdminGarage[] }>>(
      '/api/admin/garages',
      {
        query: {
          status: params?.status,
          search: params?.search?.trim() || undefined,
        },
      }
    );
    return Array.isArray(res?.data?.garages) ? res.data.garages : [];
  },

  async verifyGarage(garageId: string): Promise<AdminGarage> {
    const res = await apiClient.patch<ApiEnvelope<{ garage: AdminGarage }>>(
      `/api/admin/garages/${encodeURIComponent(garageId)}/verify`,
      {}
    );
    return res.data.garage;
  },

  async updateGarageStatus(
    garageId: string,
    status: AdminAccountStatus,
    rejectionReason?: string
  ): Promise<AdminGarage> {
    const res = await apiClient.patch<ApiEnvelope<{ garage: AdminGarage }>>(
      `/api/admin/garages/${encodeURIComponent(garageId)}/status`,
      {
        status,
        ...(rejectionReason && rejectionReason.trim()
          ? { rejectionReason: rejectionReason.trim() }
          : {}),
      }
    );
    return res.data.garage;
  },

  async getAuditLogs(
    params?: AdminAuditLogsQueryParams
  ): Promise<AdminAuditLogsResult> {
    const res = await apiClient.get<ApiEnvelope<{ logs: AdminAuditLog[] }>>(
      '/api/admin/audit-logs',
      {
        query: {
          action: params?.action?.trim() || undefined,
          vehicleId: params?.vehicleId?.trim() || undefined,
          page: params?.page,
          limit: params?.limit,
        },
      }
    );
    const logs = Array.isArray(res?.data?.logs) ? res.data.logs : [];
    return {
      logs,
      total: typeof res?.total === 'number' ? res.total : logs.length,
      page: typeof res?.page === 'number' ? res.page : 1,
      totalPages: typeof res?.totalPages === 'number' ? res.totalPages : 1,
    };
  },
};
