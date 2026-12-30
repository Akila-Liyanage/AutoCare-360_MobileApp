import { VehicleItem } from '../screens/VehiclesScreen';

export type VehicleType =
  | 'Sedan'
  | 'SUV'
  | 'Hatchback'
  | 'Van'
  | 'Pickup Truck'
  | 'Coupe'
  | 'Motorcycle'
  | 'Wagon'
  | 'Convertible'
  | 'Other';

export type FuelType =
  | 'Petrol'
  | 'Diesel'
  | 'Hybrid'
  | 'Electric'
  | 'Plug-in Hybrid'
  | 'Other';

export type TransmissionType =
  | 'Automatic'
  | 'Manual'
  | 'CVT'
  | 'Dual-Clutch'
  | 'Other';

export type VehicleStatus = 'active' | 'inactive' | 'transferred';

export interface Vehicle {
  _id: string;
  ownerId: string | { _id: string; fullName?: string; email?: string; phone?: string };
  registrationNumber: string;
  vin: string;
  engineNumber?: string;
  vehicleType?: VehicleType;
  manufacturer: string;
  model: string;
  manufacturingYear: number;
  currentMileage: number;
  fuelType?: FuelType;
  transmission?: TransmissionType;
  color?: string;
  registrationJurisdiction?: string;
  insuranceExpiryDate?: string | null;
  insuranceCompany?: string;
  revenueLicenseExpiryDate?: string | null;
  emissionTestExpiryDate?: string | null;
  emissionTestCompany?: string;
  imageUrl?: string;
  status: VehicleStatus;
  lastServiceDate?: string | null;
  nextServiceMileage?: number | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateVehiclePayload {
  registrationNumber: string;
  vin: string;
  engineNumber?: string;
  vehicleType?: VehicleType;
  manufacturer: string;
  model: string;
  manufacturingYear: number;
  currentMileage?: number;
  fuelType?: FuelType;
  transmission?: TransmissionType;
  color?: string;
  registrationJurisdiction?: string;
}

export interface UpdateVehiclePayload {
  registrationNumber?: string;
  engineNumber?: string;
  vehicleType?: VehicleType;
  manufacturer?: string;
  model?: string;
  manufacturingYear?: number;
  currentMileage?: number;
  fuelType?: FuelType;
  transmission?: TransmissionType;
  color?: string;
  registrationJurisdiction?: string;
}

export interface PublicVehicleSearchMatch {
  registrationNumber: string;
  manufacturer: string;
  model: string;
  manufacturingYear: number;
  vehicleType?: string;
  fuelType?: string;
  transmission?: string;
  color?: string;
  status?: string;
  imageUrl?: string;
  verificationStatus?: string;
}

export interface PublicVehicleSearchResult {
  matched: boolean;
  vehicle: PublicVehicleSearchMatch | null;
  message?: string;
}

export interface VehicleRefSummary {
  _id: string;
  registrationNumber?: string;
  manufacturer?: string;
  model?: string;
  manufacturingYear?: number;
  vin?: string;
  currentMileage?: number;
}

export interface ServiceRecord {
  _id: string;
  vehicleId: string | VehicleRefSummary;
  garageId?: string | { _id: string; fullName?: string; workshopName?: string } | null;
  garageName?: string;
  technicianName?: string;
  serviceDate: string;
  mileage: number;
  serviceType: string;
  workPerformed: string;
  partsReplaced?: string[];
  labourCost?: number;
  partsCost?: number;
  totalCost: number;
  invoiceId?: string | null;
  invoiceNumber?: string;
  invoiceUrl?: string;
  serviceImages?: string[];
  recordSource: 'verified_garage' | 'self_reported';
  verificationStatus: 'verified' | 'pending' | 'self_reported';
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateManualServicePayload {
  vehicleId: string;
  serviceDate: string;
  mileage: number;
  serviceType: string;
  workPerformed: string;
  partsReplaced?: string[];
  labourCost?: number;
  partsCost?: number;
  totalCost?: number;
  garageName?: string;
  technicianName?: string;
  notes?: string;
}

export interface Expense {
  _id: string;
  vehicleId: string | VehicleRefSummary;
  ownerId?: string;
  garageId?: string | null;
  serviceRecordId?: string | null;
  category: string;
  title: string;
  description?: string;
  amount: number;
  expenseDate: string;
  vendor?: string;
  paymentMethod?: string;
  receiptUrl?: string;
  source: 'service_record' | 'manual';
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateExpensePayload {
  vehicleId: string;
  category: string;
  title: string;
  amount: number;
  expenseDate: string;
  description?: string;
  vendor?: string;
  paymentMethod?: string;
  notes?: string;
}

export interface UpdateExpensePayload {
  category?: string;
  title?: string;
  amount?: number;
  expenseDate?: string;
  description?: string;
  vendor?: string;
  paymentMethod?: string;
  notes?: string;
}

export interface ExpenseCategoryBreakdownItem {
  category: string;
  total: number;
  count: number;
}

export interface ExpenseMonthlyBreakdownItem {
  month: string;
  total: number;
  count: number;
}

export interface ExpenseSummary {
  totalExpense: number;
  totalExpenses: number;
  serviceExpenseTotal: number;
  manualExpenseTotal: number;
  expenseCount: number;
  categoryBreakdown: ExpenseCategoryBreakdownItem[];
  monthlyBreakdown: ExpenseMonthlyBreakdownItem[];
}

export interface VehicleDocument {
  _id: string;
  vehicleId: string | VehicleRefSummary;
  ownerId?: string;
  documentType: string;
  title: string;
  description?: string;
  fileName: string;
  originalName?: string;
  fileUrl?: string;
  mimeType?: string;
  fileSize?: number;
  issueDate?: string | null;
  expiryDate?: string | null;
  source: 'owner_upload' | 'verified_garage';
  verificationStatus: 'self_reported' | 'pending' | 'verified';
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type TransferStatus =
  | 'pending'
  | 'accepted'
  | 'rejected'
  | 'cancelled'
  | 'completed';

export interface TransferRequest {
  _id: string;
  vehicleId: string | VehicleRefSummary;
  fromOwnerId: string | { _id: string; fullName?: string; email?: string; phone?: string };
  toOwnerId?: string | { _id: string; fullName?: string; email?: string; phone?: string } | null;
  recipientEmail: string;
  recipientName?: string;
  transferReason?: string;
  message?: string;
  status: TransferStatus;
  requestedAt: string;
  respondedAt?: string | null;
  completedAt?: string | null;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateTransferPayload {
  vehicleId: string;
  recipientEmail: string;
  recipientName?: string;
  transferReason?: string;
  message?: string;
  notes?: string;
}

export type SharePermissionLevel = 'full' | 'limited' | 'selected';
export type ShareAllowedSection = 'services' | 'documents';
export type ShareLinkStatus = 'active' | 'revoked' | 'expired';

export interface ShareLink {
  _id: string;
  vehicleId: string | VehicleRefSummary;
  ownerId?: string;
  recipientName?: string;
  recipientEmail?: string;
  purpose?: string;
  permissionLevel: SharePermissionLevel;
  allowedSections: ShareAllowedSection[];
  expiresAt: string;
  status: ShareLinkStatus;
  maxViews?: number | null;
  viewCount: number;
  lastAccessedAt?: string | null;
  revokedAt?: string | null;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateShareLinkPayload {
  vehicleId: string;
  recipientName?: string;
  recipientEmail?: string;
  purpose?: string;
  permissionLevel?: SharePermissionLevel;
  allowedSections?: ShareAllowedSection[];
  expiresAt: string;
  maxViews?: number | null;
  notes?: string;
}

export interface ShareLinkCreateResult {
  shareLink: ShareLink;
  rawToken: string;
}

export interface PublicShareSessionMeta {
  id: string;
  permissionLevel: SharePermissionLevel;
  allowedSections: ShareAllowedSection[];
  recipientName?: string;
  purpose?: string;
  expiresAt: string;
  viewCount: number;
}

export interface PublicShareVehicle {
  _id: string;
  registrationNumber: string;
  vin?: string;
  engineNumber?: string;
  ownerName?: string;
  manufacturer: string;
  model: string;
  manufacturingYear?: number;
  vehicleType?: string;
  currentMileage?: number;
  fuelType?: string;
  transmission?: string;
  color?: string;
  registrationJurisdiction?: string;
  status?: string;
  imageUrl?: string;
}

export interface PublicShareWatermark {
  recipientName: string;
  accessId: string;
  timestamp: string;
  expiresAt: string;
  purpose: string;
}

export interface PublicShareProtection {
  allowDownload: boolean;
  allowPrint: boolean;
  allowCopy: boolean;
  allowExport: boolean;
  watermarkRequired: boolean;
}

export interface PublicShareHealthAssessment {
  trustScore: number;
  trustLevel: string;
  odometerIntegrity: string;
  anomalyDetected: boolean;
  verifiedChecks: string;
  lastServiceMileage?: number;
}

export interface PublicShareSession {
  shareSession?: PublicShareSessionMeta;
  vehicle?: PublicShareVehicle;
  serviceRecords?: ServiceRecord[];
  services?: ServiceRecord[];
  documents?: VehicleDocument[];
  watermark?: PublicShareWatermark;
  protection?: PublicShareProtection;
  healthAssessment?: PublicShareHealthAssessment;
}

export type NotificationPriority = 'low' | 'medium' | 'high';
export type NotificationReadStatus = 'unread' | 'read';

export interface AppNotification {
  _id: string;
  userId?: string;
  vehicleId?: string | VehicleRefSummary | null;
  title: string;
  message: string;
  type: string;
  deliveryStatus?: 'draft' | 'sent';
  priority: NotificationPriority;
  status: NotificationReadStatus;
  reminderDate?: string | null;
  dueDate?: string | null;
  source?: 'manual' | 'service' | 'document' | 'system';
  isDismissed?: boolean;
  readAt?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface NotificationSettings {
  inAppNotifications: boolean;
  serviceReminders: boolean;
  documentExpiryAlerts: boolean;
  emailNotifications: boolean;
  serviceEmails: boolean;
  documentExpiryEmails: boolean;
  quotationEmails: boolean;
  transferEmails: boolean;
}

export type NotificationSettingsUpdatePayload = Partial<NotificationSettings>;

export interface CreateNotificationPayload {
  vehicleId?: string;
  title: string;
  message: string;
  type: string;
  priority?: NotificationPriority;
  reminderDate?: string;
  dueDate?: string;
}

export type QuotationStatus =
  | 'draft'
  | 'sent'
  | 'accepted'
  | 'declined'
  | 'expired'
  | 'cancelled';

export interface QuotationLineItem {
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface Quotation {
  _id: string;
  garageId: string | { _id: string; fullName?: string; workshopName?: string; city?: string; phone?: string };
  vehicleId: string | VehicleRefSummary;
  quotationNumber: string;
  items: QuotationLineItem[];
  estimatedLabour?: number;
  estimatedParts?: number;
  totalAmount: number;
  validUntil?: string | null;
  status: QuotationStatus;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface HealthAuditCheck {
  name: string;
  passed: boolean;
  status?: string;
  message: string;
}

export interface HealthConfidenceBreakdown {
  identityScore: number;
  odometerScore: number;
  maintenanceScore: number;
  complianceScore: number;
  maxScorePerCategory: number;
}

export interface HealthMetricsSnapshot {
  totalServiceRecords: number;
  verifiedRecordsCount: number;
  selfReportedCount: number;
  currentMileage: number;
  mileageAnomalyDetected: boolean;
  serviceConsistency: string;
  serviceOverdue: boolean;
}

export interface HealthAiPrediction {
  nextServiceRecommendedMileage: number | null;
  kmRemainingToService: number | null;
  recommendedWork: string;
  confidenceLevel: string;
}

export interface HealthScoreAssessment {
  vehicleId: string;
  registrationNumber: string;
  model: string;
  passportConfidence: number;
  passportConfidenceStatus: string;
  confidenceBreakdown: HealthConfidenceBreakdown;
  trustScore: number;
  maxScore: number;
  ratingCategory: string;
  metrics: HealthMetricsSnapshot;
  aiPrediction: HealthAiPrediction;
  auditChecks: HealthAuditCheck[];
  generatedAt: string;
}

export interface AuditLogItem {
  _id: string;
  action: string;
  entityType?: string;
  description?: string;
  actorRole?: string;
  createdAt: string;
  metadata?: Record<string, unknown>;
}

// ==================================================
// GARAGE DOMAIN TYPES (Phase D)
// ==================================================

export interface GarageDashboardKpi {
  id: string;
  label: string;
  value: string;
  subtext?: string;
  subtextType?: 'positive' | 'info' | 'warning' | 'neutral';
}

export interface GarageRecentEntry {
  id: string;
  _id: string;
  vehicleTitle: string;
  regNumber: string;
  mileage: string;
  rawMileage: number;
  serviceDescription: string;
  serviceType: string;
  workPerformed: string;
  partsReplaced: string[];
  technicianName: string;
  garageName: string;
  serviceDate: string;
  totalCost: number;
  labourCost: number;
  partsCost: number;
  status: string;
  verificationStatus: 'verified' | 'pending' | 'self_reported';
  vehicleId?: string;
  customerName: string;
  serviceImages?: string[];
  invoiceUrl?: string;
}

export interface GarageProfile {
  id: string;
  name?: string;
  fullName: string;
  displayName?: string;
  workshopName: string;
  email: string;
  phone: string;
  role?: string;
  status: 'active' | 'pending' | 'suspended';
  accreditationNumber: string;
  garageIdentifier?: string;
  registrationType?: string;
  businessRegNumber: string;
  city: string;
  verifiedAt?: string | null;
  rejectionReason?: string | null;
}

export interface UpdateGarageProfilePayload {
  fullName?: string;
  displayName?: string;
  workshopName?: string;
  businessRegNumber?: string;
  phone?: string;
  city?: string;
}

export interface GarageDashboardStats {
  kpis: GarageDashboardKpi[];
  recentEntries: GarageRecentEntry[];
  records?: GarageRecentEntry[];
  tableRecords?: GarageRecentEntry[];
  garageProfile?: Partial<GarageProfile>;
}

export interface GarageCustomerVehicle {
  _id: string;
  registrationNumber: string;
  vin?: string;
  manufacturer: string;
  model: string;
  manufacturingYear?: number;
  vehicleType?: string;
  fuelType?: string;
  transmission?: string;
  color?: string;
  currentMileage: number;
  status?: string;
  ownerId?: string | { _id?: string; fullName?: string; displayName?: string } | null;
  ownerName?: string;
  lastServiceDate?: string | null;
  serviceCount?: number;
  latestService?: {
    serviceType?: string;
    serviceDate?: string;
    totalCost?: number;
    verificationStatus?: string;
    mileage?: number;
    garageName?: string;
  } | null;
}

export interface GarageCustomerVehiclesResult {
  vehicles: GarageCustomerVehicle[];
  stats?: {
    vehiclesServiced: number;
    verifiedVehicles: number;
    pendingOwnerLink: number;
    serviceDue: number;
  };
}

export interface GarageQuotationItem {
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface GarageQuotation {
  _id: string;
  garageId: string;
  vehicleId: string | VehicleRefSummary;
  quotationNumber: string;
  items: GarageQuotationItem[];
  estimatedLabour?: number;
  estimatedParts?: number;
  totalAmount: number;
  validUntil?: string | null;
  status: QuotationStatus;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateGarageQuotationPayload {
  vehicleId?: string;
  registrationNumber?: string;
  items: GarageQuotationItem[];
  estimatedLabour?: number;
  estimatedParts?: number;
  totalAmount?: number;
  validUntil?: string;
  notes?: string;
  status?: 'draft' | 'sent';
}

export interface GarageInvoiceItem {
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export type GarageInvoicePaymentStatus =
  | 'unpaid'
  | 'paid'
  | 'partially_paid'
  | 'cancelled';

export interface GarageInvoice {
  _id: string;
  garageId: string;
  vehicleId: string | VehicleRefSummary;
  serviceRecordId?:
    | string
    | {
        _id: string;
        serviceType?: string;
        mileage?: number;
        serviceDate?: string;
      }
    | null;
  invoiceNumber: string;
  items: GarageInvoiceItem[];
  labourCost: number;
  partsCost: number;
  taxAmount?: number;
  discountAmount?: number;
  totalAmount: number;
  paymentStatus?: GarageInvoicePaymentStatus;
  issueDate?: string;
  dueDate?: string | null;
  serviceDate?: string;
  mileage?: number;
  serviceType?: string;
  technicianName?: string;
  workPerformed?: string;
  partsReplaced?: string[];
  notes?: string;
  status?: string;
  createdAt?: string;
}

export interface CreateGarageInvoicePayload {
  vehicleId: string;
  serviceRecordId?: string;
  items: GarageInvoiceItem[];
  labourCost?: number;
  partsCost?: number;
  taxAmount?: number;
  discountAmount?: number;
  totalAmount?: number;
  dueDate?: string;
  notes?: string;
  serviceDate: string;
  mileage: number;
  serviceType: string;
  technicianName?: string;
  workPerformed: string;
  partsReplaced?: string[];
}

export interface ServiceImportToken {
  token: string;
  expiresAt: string;
  invoiceId: string;
}

export interface GarageExpense {
  _id: string;
  garageId?: string;
  vehicleId?: string | VehicleRefSummary | null;
  serviceRecordId?: string | null;
  category: string;
  title: string;
  description?: string;
  vendor?: string;
  reference?: string;
  amount: number;
  expenseDate: string;
  paymentMethod?: string;
  paymentStatus?: string;
  notes?: string;
  createdAt?: string;
}

export interface CreateGarageExpensePayload {
  expenseDate: string;
  category: string;
  title: string;
  amount: number;
  description?: string;
  vendor?: string;
  reference?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  vehicleId?: string;
  serviceRecordId?: string;
  notes?: string;
}

export interface GarageDocumentSummary {
  _id: string;
  title: string;
  documentType: string;
  description?: string;
  fileName: string;
  originalName?: string;
  fileUrl?: string;
  mimeType?: string;
  fileSize?: number;
  issueDate?: string | null;
  expiryDate?: string | null;
  source: 'owner_upload' | 'verified_garage';
  verificationStatus: 'self_reported' | 'pending' | 'verified';
  notes?: string;
  createdAt?: string;
  vehicle?: VehicleRefSummary | null;
}

export interface CreateGarageServicePayload {
  vehicleId: string;
  serviceDate: string;
  mileage: number;
  serviceType: string;
  workPerformed: string;
  partsReplaced?: string[];
  labourCost?: number;
  partsCost?: number;
  totalCost?: number;
  technicianName?: string;
  invoiceNumber?: string;
  invoiceUrl?: string;
  serviceImages?: string[];
  notes?: string;
}

export interface UpdateServiceRecordPayload {
  serviceDate?: string;
  mileage?: number;
  serviceType?: string;
  workPerformed?: string;
  partsReplaced?: string[];
  labourCost?: number;
  partsCost?: number;
  totalCost?: number;
  technicianName?: string;
  notes?: string;
}

/**
 * Convert an authoritative backend Vehicle document into the UI VehicleItem
 * shape used across Owner screens so existing components stay compatible.
 */
export const vehicleToVehicleItem = (v: Vehicle): VehicleItem => {
  const ownerObj =
    v.ownerId && typeof v.ownerId === 'object' ? v.ownerId : undefined;
  const displayName = `${v.manufacturer} ${v.model}`.trim() || v.registrationNumber;
  return {
    id: v._id,
    name: displayName,
    registration: v.registrationNumber,
    year: String(v.manufacturingYear),
    fuel: v.fuelType || 'Other',
    status: v.status === 'active' ? 'VERIFIED' : 'VERIFIED',
    passportStatus: 'ACTIVE',
    make: v.manufacturer,
    model: v.model,
    category: v.vehicleType || 'Other',
    transmission: v.transmission || 'Automatic',
    color: v.color || undefined,
    vin: v.vin,
    engineNumber: v.engineNumber || undefined,
    mileage:
      typeof v.currentMileage === 'number' ? String(v.currentMileage) : '0',
    ownerName: ownerObj?.fullName,
    ownerPhone: ownerObj?.phone,
    ownerEmail: ownerObj?.email,
    backendStatus: v.status,
    registrationJurisdiction: v.registrationJurisdiction,
    lastServiceDate: v.lastServiceDate || undefined,
    nextServiceMileage:
      typeof v.nextServiceMileage === 'number' ? v.nextServiceMileage : undefined,
    createdAt: v.createdAt,
  };
};

export const formatLkr = (amount: number | undefined | null): string => {
  const safe = typeof amount === 'number' && Number.isFinite(amount) ? amount : 0;
  return `LKR ${Math.round(safe).toLocaleString()}`;
};

export const formatShortDate = (iso?: string | null): string => {
  if (!iso) return 'Not available';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return String(iso);
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export const formatVehicleRefLabel = (
  ref: string | VehicleRefSummary | null | undefined,
  fallback = 'Vehicle'
): string => {
  if (!ref) return fallback;
  if (typeof ref === 'string') return fallback;
  const parts = [ref.manufacturer, ref.model].filter(Boolean).join(' ').trim();
  if (parts && ref.registrationNumber) {
    return `${parts} (${ref.registrationNumber})`;
  }
  return parts || ref.registrationNumber || fallback;
};

// ==================================================
// ADMIN DOMAIN TYPES (Phase E)
// ==================================================

export type AdminAccountRole = 'owner' | 'garage' | 'admin';
export type AdminAccountStatus = 'active' | 'pending' | 'suspended';

export interface AdminStats {
  users: {
    total: number;
    owners: number;
    garages: number;
    pendingGarages: number;
  };
  vehicles: {
    total: number;
  };
  serviceRecords: {
    total: number;
  };
  auditLogs: {
    total: number;
  };
}

export interface AdminAnalyticsOverview {
  totalUsers: number;
  totalOwners: number;
  totalGarages: number;
  totalAdmins: number;
  activeUsers: number;
  pendingUsers: number;
  suspendedUsers: number;
  totalVehicles: number;
  avgVehiclesPerOwner: string;
  activityRate: string;
  growthRate: string;
}

export interface AdminCityStat {
  city: string;
  count: number;
}

export interface AdminAnalytics {
  overview: AdminAnalyticsOverview;
  cityStats: AdminCityStat[];
}

export interface AdminUser {
  _id: string;
  id?: string;
  fullName: string;
  displayName?: string;
  email: string;
  phone?: string;
  role: AdminAccountRole;
  status: AdminAccountStatus;
  city?: string;
  country?: string;
  workshopName?: string;
  businessRegNumber?: string;
  accreditationNumber?: string;
  verifiedAt?: string | null;
  rejectionReason?: string | null;
  vehicleCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminUsersListResult {
  users: AdminUser[];
  total: number;
  page: number;
  totalPages: number;
}

export interface AdminUsersQueryParams {
  role?: AdminAccountRole | 'all';
  status?: AdminAccountStatus | 'all';
  search?: string;
  sort?: 'newest' | 'oldest' | 'name_asc' | 'name_desc' | 'vehicles_desc';
  page?: number;
  limit?: number;
}

export interface CreateAdminUserPayload {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  role?: AdminAccountRole;
  status?: AdminAccountStatus;
  city?: string;
  country?: string;
  displayName?: string;
}

export interface AdminGarage {
  _id: string;
  id?: string;
  fullName: string;
  displayName?: string;
  workshopName?: string;
  email: string;
  phone?: string;
  role: 'garage';
  status: AdminAccountStatus;
  businessRegNumber?: string;
  accreditationNumber?: string;
  city?: string;
  country?: string;
  verifiedAt?: string | null;
  rejectionReason?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminGaragesQueryParams {
  status?: AdminAccountStatus | 'all';
  search?: string;
}

export interface AdminAuditLog {
  _id: string;
  action: string;
  actorId?: string | null;
  actorRole?: string;
  actorName?: string;
  recipientInfo?: string;
  vehicleId?: string | VehicleRefSummary | null;
  status?: string;
  details?: Record<string, unknown>;
  createdAt: string;
}

export interface AdminAuditLogsResult {
  logs: AdminAuditLog[];
  total: number;
  page: number;
  totalPages: number;
}

export interface AdminAuditLogsQueryParams {
  action?: string;
  vehicleId?: string;
  page?: number;
  limit?: number;
}

// ==================================================
// SERVICE QR IMPORT TYPES (Phase F)
// ==================================================

export interface ServiceImportPreview {
  vehicle: {
    _id: string;
    registrationNumber: string;
    manufacturer: string;
    model: string;
  };
  garage: {
    name: string;
    verified: boolean;
  };
  invoice: {
    invoiceNumber: string;
    serviceDate: string;
    mileage: number;
    serviceType: string;
    technicianName?: string;
    workPerformed: string;
    partsReplaced: string[];
    labourCost: number;
    partsCost: number;
    taxAmount: number;
    discountAmount: number;
    totalAmount: number;
    existingServiceRecord?: boolean;
  };
}

export interface ServiceImportConfirmResult {
  success: boolean;
  alreadyLinked?: boolean;
  serviceRecord: ServiceRecord;
}

// ==================================================
// PHASE 4 PARITY TYPES (Documents, Drafts, Garage Sharing/Audit)
// ==================================================

export interface UpdateVehicleDocumentPayload {
  documentType?: string;
  title?: string;
  description?: string;
  issueDate?: string | null;
  expiryDate?: string | null;
  notes?: string;
}

export interface NotificationDraftMetadata {
  recipient?: string;
  channels?: string;
  scheduledTime?: string;
  recurrence?: string;
}

export interface NotificationDraft extends AppNotification {
  deliveryStatus: 'draft';
  createdBy?: string;
  draftMetadata?: NotificationDraftMetadata;
}

export interface SaveNotificationDraftPayload {
  vehicleId?: string | null;
  title?: string;
  message?: string;
  type?: string;
  priority?: NotificationPriority;
  reminderDate?: string | null;
  dueDate?: string | null;
  recipient?: string;
  channels?: string;
  scheduledTime?: string;
  recurrence?: string;
}

export interface GarageShareLinkVehicle {
  _id: string;
  registrationNumber: string;
  manufacturer: string;
  model: string;
  manufacturingYear?: number | null;
}

export interface GarageShareLink {
  _id: string;
  vehicle: GarageShareLinkVehicle | null;
  permissionLevel: SharePermissionLevel;
  allowedSections: ShareAllowedSection[];
  status: ShareLinkStatus;
  expiresAt: string | null;
  viewCount: number;
  maxViews: number | null;
  lastAccessedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface GarageAuditLog {
  _id: string;
  action: string;
  vehicleId?: string | VehicleRefSummary | null;
  actorId?:
    | string
    | { _id: string; fullName?: string; email?: string; displayName?: string; role?: string }
    | null;
  actorRole?: string;
  actorName?: string;
  recipientInfo?: string;
  status?: string;
  details?: Record<string, unknown>;
  createdAt: string;
}
