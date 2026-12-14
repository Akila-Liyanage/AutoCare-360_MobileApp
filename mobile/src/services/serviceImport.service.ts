import { apiClient } from './apiClient';
import {
  ServiceImportConfirmResult,
  ServiceImportPreview,
} from '../types/domain.types';
import { isValidServiceImportToken } from '../utils/qr';

interface PreviewEnvelope {
  success: boolean;
  message?: string;
  data: ServiceImportPreview;
}

export const serviceImportService = {
  /**
   * Owner previews verified service bill before confirming import.
   * GET /api/service-import/preview/:token
   */
  async previewServiceImport(token: string): Promise<ServiceImportPreview> {
    const clean = token.trim().toLowerCase();
    if (!isValidServiceImportToken(clean)) {
      throw new Error('Invalid service import token format.');
    }
    const res = await apiClient.get<PreviewEnvelope>(
      `/api/service-import/preview/${encodeURIComponent(clean)}`
    );
    return res.data;
  },

  /**
   * Owner explicitly confirms import of the previewed service bill.
   * POST /api/service-import/confirm
   */
  async confirmServiceImport(
    token: string
  ): Promise<ServiceImportConfirmResult> {
    const clean = token.trim().toLowerCase();
    if (!isValidServiceImportToken(clean)) {
      throw new Error('Invalid service import token format.');
    }
    return apiClient.post<ServiceImportConfirmResult>(
      '/api/service-import/confirm',
      { token: clean }
    );
  },
};
