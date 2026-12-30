import { apiClient } from './apiClient';
import {
  CreateTransferPayload,
  TransferRequest,
  Vehicle,
} from '../types/domain.types';

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  count?: number;
  data: T;
}

export const transfersService = {
  async createTransfer(payload: CreateTransferPayload): Promise<TransferRequest> {
    const res = await apiClient.post<ApiEnvelope<{ transferRequest: TransferRequest }>>(
      '/api/transfers',
      payload
    );
    return res.data.transferRequest;
  },

  async getOutgoingTransfers(): Promise<TransferRequest[]> {
    const res = await apiClient.get<ApiEnvelope<{ transfers: TransferRequest[] }>>(
      '/api/transfers/outgoing'
    );
    return Array.isArray(res?.data?.transfers) ? res.data.transfers : [];
  },

  async getIncomingTransfers(): Promise<TransferRequest[]> {
    const res = await apiClient.get<ApiEnvelope<{ transfers: TransferRequest[] }>>(
      '/api/transfers/incoming'
    );
    return Array.isArray(res?.data?.transfers) ? res.data.transfers : [];
  },

  async getTransferById(transferId: string): Promise<TransferRequest> {
    const res = await apiClient.get<ApiEnvelope<{ transferRequest: TransferRequest }>>(
      `/api/transfers/${encodeURIComponent(transferId)}`
    );
    return res.data.transferRequest;
  },

  async acceptTransfer(
    transferId: string
  ): Promise<{ transferRequest: TransferRequest; vehicle?: Vehicle }> {
    const res = await apiClient.patch<
      ApiEnvelope<{ transferRequest: TransferRequest; vehicle?: Vehicle }>
    >(`/api/transfers/${encodeURIComponent(transferId)}/accept`, {});
    return res.data;
  },

  async rejectTransfer(
    transferId: string,
    notes?: string
  ): Promise<TransferRequest> {
    const res = await apiClient.patch<ApiEnvelope<{ transferRequest: TransferRequest }>>(
      `/api/transfers/${encodeURIComponent(transferId)}/reject`,
      notes ? { notes } : {}
    );
    return res.data.transferRequest;
  },

  async cancelTransfer(transferId: string): Promise<TransferRequest> {
    const res = await apiClient.patch<ApiEnvelope<{ transferRequest: TransferRequest }>>(
      `/api/transfers/${encodeURIComponent(transferId)}/cancel`,
      {}
    );
    return res.data.transferRequest;
  },
};
