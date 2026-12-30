import { apiClient } from './apiClient';
import {
  CreateGarageExpensePayload,
  CreateGarageInvoicePayload,
  CreateGarageQuotationPayload,
  GarageAuditLog,
  GarageCustomerVehicle,
  GarageCustomerVehiclesResult,
  GarageDashboardStats,
  GarageDocumentSummary,
  GarageExpense,
  GarageInvoice,
  GarageProfile,
  GarageQuotation,
  GarageShareLink,
  QuotationStatus,
  ServiceImportToken,
  ServiceRecord,
  UpdateGarageProfilePayload,
} from '../types/domain.types';

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  count?: number;
  data: T;
  vehicles?: GarageCustomerVehicle[];
  stats?: GarageCustomerVehiclesResult['stats'];
}

export const garageService = {
  async getDashboardStats(): Promise<GarageDashboardStats> {
    const res = await apiClient.get<ApiEnvelope<GarageDashboardStats>>(
      '/api/garage/dashboard-stats'
    );
    return {
      kpis: Array.isArray(res?.data?.kpis) ? res.data.kpis : [],
      recentEntries: Array.isArray(res?.data?.recentEntries)
        ? res.data.recentEntries
        : [],
      records: Array.isArray(res?.data?.records) ? res.data.records : [],
      tableRecords: Array.isArray(res?.data?.tableRecords)
        ? res.data.tableRecords
        : [],
      garageProfile: res?.data?.garageProfile,
    };
  },

  async getMyRecords(): Promise<ServiceRecord[]> {
    const res = await apiClient.get<ApiEnvelope<{ records: ServiceRecord[] }>>(
      '/api/garage/my-records'
    );
    return Array.isArray(res?.data?.records) ? res.data.records : [];
  },

  async getProfile(): Promise<GarageProfile> {
    const res = await apiClient.get<ApiEnvelope<{ profile: GarageProfile }>>(
      '/api/garage/profile'
    );
    return res.data.profile;
  },

  async updateProfile(
    payload: UpdateGarageProfilePayload
  ): Promise<GarageProfile> {
    const res = await apiClient.put<ApiEnvelope<{ user: GarageProfile }>>(
      '/api/garage/profile',
      payload
    );
    return res.data.user;
  },

  async getCustomerVehicles(): Promise<GarageCustomerVehiclesResult> {
    const res = await apiClient.get<ApiEnvelope<GarageCustomerVehicle[]>>(
      '/api/garage/customer-vehicles'
    );
    const vehicles = Array.isArray(res?.vehicles)
      ? res.vehicles
      : Array.isArray(res?.data)
      ? res.data
      : [];
    return {
      vehicles,
      stats: res?.stats,
    };
  },

  async getQuotations(): Promise<GarageQuotation[]> {
    const res = await apiClient.get<ApiEnvelope<{ quotations: GarageQuotation[] }>>(
      '/api/garage/quotations'
    );
    return Array.isArray(res?.data?.quotations) ? res.data.quotations : [];
  },

  async createQuotation(
    payload: CreateGarageQuotationPayload
  ): Promise<GarageQuotation> {
    const res = await apiClient.post<ApiEnvelope<{ quotation: GarageQuotation }>>(
      '/api/garage/quotations',
      payload
    );
    return res.data.quotation;
  },

  async updateQuotationStatus(
    quotationId: string,
    status: Extract<QuotationStatus, 'draft' | 'sent' | 'cancelled' | 'expired'>
  ): Promise<GarageQuotation> {
    const res = await apiClient.patch<ApiEnvelope<{ quotation: GarageQuotation }>>(
      `/api/garage/quotations/${encodeURIComponent(quotationId)}/status`,
      { status }
    );
    return res.data.quotation;
  },

  async getInvoices(): Promise<GarageInvoice[]> {
    const res = await apiClient.get<ApiEnvelope<{ invoices: GarageInvoice[] }>>(
      '/api/garage/invoices'
    );
    return Array.isArray(res?.data?.invoices) ? res.data.invoices : [];
  },

  async createInvoice(
    payload: CreateGarageInvoicePayload
  ): Promise<GarageInvoice> {
    const res = await apiClient.post<ApiEnvelope<{ invoice: GarageInvoice }>>(
      '/api/garage/invoices',
      payload
    );
    return res.data.invoice;
  },

  async createServiceImportToken(
    invoiceId: string
  ): Promise<ServiceImportToken> {
    const res = await apiClient.post<ApiEnvelope<ServiceImportToken>>(
      '/api/service-import/tokens',
      { invoiceId }
    );
    return res.data;
  },

  async getExpenses(): Promise<GarageExpense[]> {
    const res = await apiClient.get<ApiEnvelope<{ expenses: GarageExpense[] }>>(
      '/api/garage/expenses'
    );
    return Array.isArray(res?.data?.expenses) ? res.data.expenses : [];
  },

  async createExpense(
    payload: CreateGarageExpensePayload
  ): Promise<GarageExpense> {
    const res = await apiClient.post<ApiEnvelope<{ expense: GarageExpense }>>(
      '/api/garage/expenses',
      payload
    );
    return res.data.expense;
  },

  async getDocuments(): Promise<GarageDocumentSummary[]> {
    const res = await apiClient.get<
      ApiEnvelope<{ documents: GarageDocumentSummary[] }>
    >('/api/garage/documents');
    return Array.isArray(res?.data?.documents) ? res.data.documents : [];
  },

  async getShareLinks(): Promise<GarageShareLink[]> {
    const res = await apiClient.get<
      ApiEnvelope<{ shareLinks: GarageShareLink[] }>
    >('/api/garage/share-links');
    return Array.isArray(res?.data?.shareLinks) ? res.data.shareLinks : [];
  },

  async revokeShareLink(shareLinkId: string): Promise<GarageShareLink> {
    const res = await apiClient.patch<
      ApiEnvelope<{ shareLink: GarageShareLink }>
    >(`/api/garage/share-links/${encodeURIComponent(shareLinkId)}/revoke`, {});
    return res.data.shareLink;
  },

  async getAuditLogs(): Promise<GarageAuditLog[]> {
    const res = await apiClient.get<ApiEnvelope<{ logs: GarageAuditLog[] }>>(
      '/api/garage/audit-logs'
    );
    return Array.isArray(res?.data?.logs) ? res.data.logs : [];
  },
};
