import { apiClient, buildApiUrl } from './apiClient';
import { APP_CONFIG } from '../constants/config';
import {
  UpdateVehicleDocumentPayload,
  VehicleDocument,
} from '../types/domain.types';

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  count?: number;
  data: T;
}

export const documentsService = {
  async getVehicleDocuments(vehicleId: string): Promise<VehicleDocument[]> {
    const res = await apiClient.get<ApiEnvelope<{ documents: VehicleDocument[] }>>(
      `/api/vehicles/${encodeURIComponent(vehicleId)}/documents`
    );
    return Array.isArray(res?.data?.documents) ? res.data.documents : [];
  },

  async getDocumentById(documentId: string): Promise<VehicleDocument> {
    const res = await apiClient.get<ApiEnvelope<{ document: VehicleDocument }>>(
      `/api/documents/${encodeURIComponent(documentId)}`
    );
    return res.data.document;
  },

  /**
   * Upload a vehicle document via multipart FormData (field name: 'document').
   * POST /api/vehicles/:vehicleId/documents
   */
  async uploadVehicleDocument(
    vehicleId: string,
    formData: FormData
  ): Promise<VehicleDocument> {
    const res = await apiClient.post<ApiEnvelope<{ document: VehicleDocument }>>(
      `/api/vehicles/${encodeURIComponent(vehicleId)}/documents`,
      formData,
      { timeoutMs: 30000 }
    );
    return res.data.document;
  },

  /**
   * Update supported vehicle document metadata (metadata-only; file replacement requires a new upload).
   * PATCH /api/documents/:id
   */
  async updateVehicleDocument(
    documentId: string,
    payload: UpdateVehicleDocumentPayload
  ): Promise<VehicleDocument> {
    const res = await apiClient.patch<ApiEnvelope<{ document: VehicleDocument }>>(
      `/api/documents/${encodeURIComponent(documentId)}`,
      payload
    );
    return res.data.document;
  },

  /**
   * Delete a vehicle document and its stored server file.
   * DELETE /api/documents/:id
   */
  async deleteVehicleDocument(documentId: string): Promise<void> {
    await apiClient.delete<ApiEnvelope<Record<string, unknown>>>(
      `/api/documents/${encodeURIComponent(documentId)}`
    );
  },

  /**
   * Builds the authenticated file endpoint URL for a document by ID.
   * GET /api/documents/:id/file
   */
  getDocumentFileUrl(documentId: string): string {
    return buildApiUrl(
      APP_CONFIG.API_BASE_URL,
      `/api/documents/${encodeURIComponent(documentId)}/file`
    );
  },

  /**
   * Builds the authenticated file endpoint URL by filename.
   * GET /api/documents/files/:filename
   */
  getDocumentByFilenameUrl(filename: string): string {
    const safeName = filename.split('/').pop() || filename;
    return buildApiUrl(
      APP_CONFIG.API_BASE_URL,
      `/api/documents/files/${encodeURIComponent(safeName)}`
    );
  },

  /**
   * Resolves an authenticated backend file URL from documentId, protected fileUrl, or filename.
   * Never exposes unauthenticated public paths for private documents.
   */
  resolveAuthenticatedFileUrl(ref: {
    documentId?: string;
    fileUrl?: string;
    fileName?: string;
  }): string | null {
    if (ref.documentId && /^[a-f0-9]{24}$/i.test(ref.documentId.trim())) {
      return this.getDocumentFileUrl(ref.documentId.trim());
    }
    if (ref.fileUrl && ref.fileUrl.trim()) {
      const trimmed = ref.fileUrl.trim();
      if (/^https?:\/\//i.test(trimmed)) {
        return trimmed;
      }
      if (trimmed.startsWith('/api/documents/')) {
        return buildApiUrl(APP_CONFIG.API_BASE_URL, trimmed);
      }
      const basename = trimmed.split('/').pop();
      if (basename) {
        return this.getDocumentByFilenameUrl(basename);
      }
    }
    if (ref.fileName && ref.fileName.trim()) {
      return this.getDocumentByFilenameUrl(ref.fileName.trim());
    }
    return null;
  },
};
