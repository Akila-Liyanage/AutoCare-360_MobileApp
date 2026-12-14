import { apiClient } from './apiClient';
import { vehiclesService } from './vehicles.service';
import {
  CreateGarageServicePayload,
  CreateManualServicePayload,
  ServiceRecord,
  UpdateServiceRecordPayload,
} from '../types/domain.types';

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  count?: number;
  data: T;
}

export const servicesService = {
  async getServices(params?: {
    vehicleId?: string;
    recordSource?: 'verified_garage' | 'self_reported';
  }): Promise<ServiceRecord[]> {
    if (params?.vehicleId) {
      const res = await apiClient.get<ApiEnvelope<{ records: ServiceRecord[] }>>(
        '/api/services',
        { query: params }
      );
      return Array.isArray(res?.data?.records) ? res.data.records : [];
    }

    // Authoritative backend requires vehicleId on /api/services; aggregate across owner's vehicles
    const vehicles = await vehiclesService.getVehicles();
    if (vehicles.length === 0) return [];

    const settled = await Promise.allSettled(
      vehicles.map((v) => servicesService.getVehicleServices(v._id))
    );
    const merged: ServiceRecord[] = [];
    for (const item of settled) {
      if (item.status === 'fulfilled') {
        merged.push(...item.value);
      }
    }
    const filtered = params?.recordSource
      ? merged.filter((r) => r.recordSource === params.recordSource)
      : merged;
    return filtered.sort(
      (a, b) =>
        new Date(b.serviceDate).getTime() - new Date(a.serviceDate).getTime()
    );
  },

  async getVehicleServices(vehicleId: string): Promise<ServiceRecord[]> {
    const res = await apiClient.get<ApiEnvelope<{ records: ServiceRecord[] }>>(
      `/api/vehicles/${encodeURIComponent(vehicleId)}/services`
    );
    return Array.isArray(res?.data?.records) ? res.data.records : [];
  },

  async createManualServiceEntry(
    payload: CreateManualServicePayload
  ): Promise<ServiceRecord> {
    const res = await apiClient.post<ApiEnvelope<{ serviceRecord: ServiceRecord }>>(
      '/api/services/vehicle/manual-entry',
      payload
    );
    return res.data.serviceRecord;
  },

  async createServiceRecord(
    payload: CreateGarageServicePayload
  ): Promise<ServiceRecord> {
    const res = await apiClient.post<ApiEnvelope<{ serviceRecord: ServiceRecord }>>(
      '/api/services',
      payload
    );
    return res.data.serviceRecord;
  },

  async updateServiceRecord(
    serviceId: string,
    payload: UpdateServiceRecordPayload
  ): Promise<ServiceRecord> {
    const res = await apiClient.patch<ApiEnvelope<{ serviceRecord: ServiceRecord }>>(
      `/api/services/${encodeURIComponent(serviceId)}`,
      payload
    );
    return res.data.serviceRecord;
  },

  async uploadServiceMedia(formData: FormData): Promise<{
    invoiceUrl?: string;
    photoUrls?: string[];
  }> {
    const res = await apiClient.post<
      ApiEnvelope<{ invoiceUrl?: string; photoUrls?: string[] }>
    >('/api/services/upload', formData);
    return res?.data ?? {};
  },

  async getServiceById(serviceId: string): Promise<ServiceRecord> {
    const res = await apiClient.get<ApiEnvelope<{ serviceRecord: ServiceRecord }>>(
      `/api/services/${encodeURIComponent(serviceId)}`
    );
    return res.data.serviceRecord;
  },
};
