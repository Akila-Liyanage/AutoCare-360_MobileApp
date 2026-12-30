import { apiClient } from './apiClient';
import {
  AuditLogItem,
  CreateVehiclePayload,
  HealthScoreAssessment,
  PublicVehicleSearchResult,
  Quotation,
  UpdateVehiclePayload,
  Vehicle,
} from '../types/domain.types';

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  count?: number;
  data: T;
}

export const vehiclesService = {
  async getVehicles(): Promise<Vehicle[]> {
    const res = await apiClient.get<ApiEnvelope<{ vehicles: Vehicle[] }>>('/api/vehicles');
    return Array.isArray(res?.data?.vehicles) ? res.data.vehicles : [];
  },

  async createVehicle(payload: CreateVehiclePayload): Promise<Vehicle> {
    const res = await apiClient.post<ApiEnvelope<{ vehicle: Vehicle }>>(
      '/api/vehicles',
      payload
    );
    return res.data.vehicle;
  },

  async getVehicleById(vehicleId: string): Promise<Vehicle> {
    const res = await apiClient.get<ApiEnvelope<{ vehicle: Vehicle }>>(
      `/api/vehicles/${encodeURIComponent(vehicleId)}`
    );
    return res.data.vehicle;
  },

  async updateVehicle(
    vehicleId: string,
    payload: UpdateVehiclePayload
  ): Promise<Vehicle> {
    const res = await apiClient.patch<ApiEnvelope<{ vehicle: Vehicle }>>(
      `/api/vehicles/${encodeURIComponent(vehicleId)}`,
      payload
    );
    return res.data.vehicle;
  },

  async lookupVehicle(query: string): Promise<Vehicle | null> {
    const res = await apiClient.get<ApiEnvelope<{ vehicle: Vehicle | null }>>(
      '/api/vehicles/lookup',
      { query: { query: query.trim() } }
    );
    return res?.data?.vehicle ?? null;
  },

  async publicSearchVehicle(query: string): Promise<PublicVehicleSearchResult> {
    const res = await apiClient.get<ApiEnvelope<PublicVehicleSearchResult>>(
      '/api/vehicles/public-search',
      {
        skipAuth: true,
        query: { query: query.trim() },
      }
    );
    return {
      matched: Boolean(res?.data?.matched),
      vehicle: res?.data?.vehicle ?? null,
      message: res?.message,
    };
  },

  async getVehicleHealthScore(vehicleId: string): Promise<HealthScoreAssessment> {
    const res = await apiClient.get<ApiEnvelope<HealthScoreAssessment>>(
      `/api/vehicles/${encodeURIComponent(vehicleId)}/health-score`
    );
    return res.data;
  },

  async getVehicleAuditLogs(vehicleId: string): Promise<AuditLogItem[]> {
    const res = await apiClient.get<ApiEnvelope<{ logs: AuditLogItem[] }>>(
      `/api/vehicles/${encodeURIComponent(vehicleId)}/audit-logs`
    );
    return Array.isArray(res?.data?.logs) ? res.data.logs : [];
  },

  async getVehicleQuotations(vehicleId: string): Promise<Quotation[]> {
    const res = await apiClient.get<ApiEnvelope<{ quotations: Quotation[] }>>(
      `/api/vehicles/${encodeURIComponent(vehicleId)}/quotations`
    );
    return Array.isArray(res?.data?.quotations) ? res.data.quotations : [];
  },

  async updateQuotationStatus(
    quotationId: string,
    status: 'accepted' | 'declined'
  ): Promise<Quotation> {
    const res = await apiClient.patch<ApiEnvelope<{ quotation: Quotation }>>(
      `/api/vehicles/quotations/${encodeURIComponent(quotationId)}/status`,
      { status }
    );
    return res.data.quotation;
  },

  /**
   * Upload a vehicle photo prior to creating a vehicle.
   * POST /api/vehicles/upload-image (multipart FormData, field 'image')
   */
  async uploadVehicleImage(
    formData: FormData
  ): Promise<{ imageUrl: string; filename: string }> {
    const res = await apiClient.post<
      ApiEnvelope<{ imageUrl: string; filename: string }>
    >('/api/vehicles/upload-image', formData, { timeoutMs: 25000 });
    return {
      imageUrl: res?.data?.imageUrl || '',
      filename: res?.data?.filename || '',
    };
  },

  /**
   * Upload or replace the photo for an existing vehicle.
   * POST /api/vehicles/:id/image (multipart FormData, field 'image')
   */
  async updateVehiclePhoto(
    vehicleId: string,
    formData: FormData
  ): Promise<{ vehicle?: Vehicle; imageUrl: string }> {
    const res = await apiClient.post<
      ApiEnvelope<{ vehicle?: Vehicle; imageUrl?: string }>
    >(`/api/vehicles/${encodeURIComponent(vehicleId)}/image`, formData, {
      timeoutMs: 25000,
    });
    return {
      vehicle: res?.data?.vehicle,
      imageUrl: res?.data?.imageUrl || res?.data?.vehicle?.imageUrl || '',
    };
  },
};
