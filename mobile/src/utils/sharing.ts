import { ApiError } from '../types/api.types';
import {
  CreateShareLinkPayload,
  ShareLink,
  SharePermissionLevel,
} from '../types/domain.types';

export type CanonicalShareSection = 'services' | 'documents';

export const CANONICAL_SHARE_SECTIONS: ReadonlyArray<{
  key: CanonicalShareSection;
  title: string;
  description: string;
}> = [
  {
    key: 'services',
    title: 'Service history & workshop records',
    description:
      'Verified service dates, odometer readings, work performed, and workshop names (costs masked unless Full Access).',
  },
  {
    key: 'documents',
    title: 'Verified documents & certificates',
    description:
      'Approved vehicle compliance documents, inspection certificates, and service invoices (private "other" files excluded).',
  },
];

export const SHARE_EXPIRY_OPTIONS: readonly string[] = [
  '24 hours',
  '48 hours',
  '72 hours',
  '7 days',
] as const;

export const SHARE_PURPOSE_OPTIONS: readonly string[] = [
  'Insurance inspection',
  'Pre-purchase verification',
  'Service review',
  'Ownership verification',
] as const;

export const SERVER_ENFORCED_SHARE_PROTECTIONS: ReadonlyArray<{
  id: string;
  label: string;
  detail: string;
}> = [
  {
    id: 'read-only-api',
    label: 'Read-only web viewer',
    detail:
      'Backend sets allowDownload, allowPrint, allowCopy, and allowExport to false on the web viewer.',
  },
  {
    id: 'pii-stripping',
    label: 'Owner PII minimization',
    detail:
      'Owner email, phone number, and internal user ID are stripped server-side before returning shared records.',
  },
  {
    id: 'token-hash',
    label: 'SHA-256 token hashing & expiry',
    detail:
      'Raw tokens are returned once at creation; links lock automatically on expiry, view-limit reached, or revocation.',
  },
];

export const UNSUPPORTED_SHARE_CONTROLS: ReadonlyArray<{
  id: 'requireViewerName' | 'requireOtp' | 'allowDownload';
  title: string;
  badge: string;
  reason: string;
}> = [
  {
    id: 'requireViewerName',
    title: 'Require viewer name',
    badge: 'Unavailable',
    reason:
      'Not supported by the current backend share API. Recipients can open an active link without an interactive name gate.',
  },
  {
    id: 'requireOtp',
    title: 'Require OTP verification',
    badge: 'Unavailable',
    reason:
      'Not supported by the current backend share API. Do not rely on OTP gating for this link.',
  },
  {
    id: 'allowDownload',
    title: 'Allow downloads',
    badge: 'Locked off by server',
    reason:
      'Always disabled by the server (allowDownload: false). Note: OS-level screenshots cannot be universally blocked across all devices and browsers.',
  },
];

export const parseRecordScopeSelection = (
  selectedRecords?: string | null
): {
  permissionLevel: SharePermissionLevel;
  allowedSections?: CanonicalShareSection[];
} => {
  const scopeText = (selectedRecords || '').toLowerCase();
  if (scopeText.includes('full')) {
    return { permissionLevel: 'full' };
  }
  if (scopeText.includes('limited')) {
    return { permissionLevel: 'limited' };
  }
  if (scopeText.includes('documents only')) {
    return { permissionLevel: 'selected', allowedSections: ['documents'] };
  }
  if (scopeText.includes('service history only')) {
    return { permissionLevel: 'selected', allowedSections: ['services'] };
  }
  return {
    permissionLevel: 'selected',
    allowedSections: ['services', 'documents'],
  };
};

export interface ShareSubmissionOutcome<T> {
  status: 'created' | 'skipped_in_flight' | 'timeout_ambiguous' | 'error';
  data?: T;
  errorMessage?: string;
}

/**
 * Single-flight submission controller preventing duplicate POST /api/share-links
 * from rapid taps, repeated effects, or blind retries after a network timeout.
 */
export const createSingleFlightShareSubmitter = <T,>() => {
  let inFlight = false;
  let lastTimedOut = false;

  return {
    isInFlight: () => inFlight,
    didLastRequestTimeOut: () => lastTimedOut,
    resetTimeoutFlag: () => {
      lastTimedOut = false;
    },
    async submit(operation: () => Promise<T>): Promise<ShareSubmissionOutcome<T>> {
      if (inFlight) {
        return { status: 'skipped_in_flight' };
      }
      inFlight = true;
      lastTimedOut = false;
      try {
        const data = await operation();
        return { status: 'created', data };
      } catch (err) {
        if (err instanceof ApiError && err.code === 'TIMEOUT') {
          lastTimedOut = true;
          return {
            status: 'timeout_ambiguous',
            errorMessage:
              'Request timed out — the share link may already have been created on the server. Check Secure Sharing Hub before creating another link to avoid duplicates.',
          };
        }
        return {
          status: 'error',
          errorMessage: mapShareApiErrorMessage(err),
        };
      } finally {
        inFlight = false;
      }
    },
  };
};

export const computeShareExpiryIso = (
  expiresIn?: string | null,
  nowMs: number = Date.now()
): string => {
  const lower = (expiresIn || '').toLowerCase();
  let hours = 48;
  if (lower.includes('24')) hours = 24;
  else if (lower.includes('48')) hours = 48;
  else if (lower.includes('72')) hours = 72;
  else if (lower.includes('30')) hours = 24 * 30;
  else if (lower.includes('7')) hours = 24 * 7;
  return new Date(nowMs + hours * 60 * 60 * 1000).toISOString();
};

export const formatShareAccessId = (shareLinkId?: string | null): string => {
  if (!shareLinkId || typeof shareLinkId !== 'string') return 'N/A';
  const suffix = shareLinkId.trim().slice(-8).toUpperCase();
  return suffix ? `ACC-${suffix}` : 'N/A';
};

export const formatPermissionLevelLabel = (
  level?: SharePermissionLevel | string | null
): string => {
  switch (level) {
    case 'full':
      return 'Full read-only';
    case 'limited':
      return 'Limited view';
    case 'selected':
      return 'Selected records';
    default:
      return 'Read-only';
  }
};

export const formatAllowedSectionsSummary = (
  permissionLevel?: SharePermissionLevel | string | null,
  allowedSections?: string[] | null
): string => {
  if (permissionLevel === 'full') {
    return 'All service history (with costs) & verified documents';
  }
  if (permissionLevel === 'limited') {
    return 'Service dates, mileage & workshops only (costs & documents hidden)';
  }
  const normalized = Array.isArray(allowedSections)
    ? allowedSections.filter((s) => s === 'services' || s === 'documents')
    : [];
  if (normalized.length === 0) return 'Selected sections';
  return normalized
    .map((s) => (s === 'services' ? 'Service history' : 'Verified documents'))
    .join(' · ');
};

export const isShareLinkExpired = (
  link: Pick<ShareLink, 'status' | 'expiresAt'> | null | undefined,
  nowMs: number = Date.now()
): boolean => {
  if (!link) return false;
  if (link.status === 'expired') return true;
  if (!link.expiresAt) return false;
  const parsed = new Date(link.expiresAt).getTime();
  return Number.isFinite(parsed) && parsed <= nowMs;
};

export const resolveEffectiveShareStatus = (
  link: Pick<ShareLink, 'status' | 'expiresAt'> | null | undefined,
  nowMs: number = Date.now()
): 'active' | 'revoked' | 'expired' => {
  if (!link) return 'expired';
  if (link.status === 'revoked') return 'revoked';
  if (isShareLinkExpired(link, nowMs)) return 'expired';
  return 'active';
};

export const buildCreateShareLinkPayload = (input: {
  vehicleId: string;
  recipientName?: string;
  recipientEmail?: string;
  purpose?: string;
  permissionLevel: SharePermissionLevel;
  allowedSections?: CanonicalShareSection[];
  expiresIn: string;
  maxViews?: number | null;
  notes?: string;
}): CreateShareLinkPayload => {
  const cleanSections: CanonicalShareSection[] = Array.from(
    new Set(
      (input.allowedSections || []).filter(
        (s): s is CanonicalShareSection => s === 'services' || s === 'documents'
      )
    )
  );

  const payload: CreateShareLinkPayload = {
    vehicleId: input.vehicleId.trim(),
    recipientName: input.recipientName?.trim() || undefined,
    recipientEmail: input.recipientEmail?.trim().toLowerCase() || undefined,
    purpose: input.purpose?.trim() || undefined,
    permissionLevel: input.permissionLevel,
    expiresAt: computeShareExpiryIso(input.expiresIn),
    notes: input.notes?.trim() || undefined,
  };

  if (input.permissionLevel === 'selected') {
    payload.allowedSections = cleanSections;
  }

  if (
    typeof input.maxViews === 'number' &&
    Number.isFinite(input.maxViews) &&
    input.maxViews >= 1
  ) {
    payload.maxViews = Math.floor(input.maxViews);
  }

  return payload;
};

export const mapShareApiErrorMessage = (
  err: unknown,
  fallback = 'Unable to complete sharing request right now.'
): string => {
  if (err instanceof ApiError) {
    if (err.status === 410) {
      return 'This protected share link has expired and can no longer be viewed.';
    }
    if (err.status === 403) {
      return err.message || 'Access denied. You are not authorized for this vehicle or share link.';
    }
    if (err.status === 404) {
      return err.message || 'This vehicle or share link could not be found.';
    }
    if (err.status === 503 || err.code === 'SERVICE_UNAVAILABLE') {
      return 'AutoCare 360 database service is temporarily unavailable. Please try again shortly.';
    }
    return err.message || fallback;
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
};
