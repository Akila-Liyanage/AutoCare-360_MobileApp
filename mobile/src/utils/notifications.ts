export type SupportedNotificationType =
  | 'service'
  | 'quotation'
  | 'invoice'
  | 'service_import'
  | 'transfer'
  | 'garage_verification'
  | 'account_status'
  | 'insurance_expiry'
  | 'revenue_license_expiry'
  | 'emission_test_expiry'
  | 'Service reminder'
  | 'Other message'
  | 'System notice';

export type NotificationIconName =
  | 'construct-outline'
  | 'document-text-outline'
  | 'receipt-outline'
  | 'qr-code-outline'
  | 'swap-horizontal-outline'
  | 'shield-checkmark-outline'
  | 'person-circle-outline'
  | 'shield-outline'
  | 'card-outline'
  | 'leaf-outline'
  | 'alarm-outline'
  | 'chatbubble-ellipses-outline'
  | 'information-circle-outline'
  | 'notifications-outline';

export interface NotificationTypeVisual {
  typeKey: string;
  label: string;
  icon: NotificationIconName;
  color: string;
  bg: string;
  border: string;
}

const TYPE_VISUAL_MAP: Record<SupportedNotificationType, NotificationTypeVisual> = {
  service: {
    typeKey: 'service',
    label: 'Service Record',
    icon: 'construct-outline',
    color: '#0056A2',
    bg: '#ebf5ff',
    border: '#bfdbfe',
  },
  quotation: {
    typeKey: 'quotation',
    label: 'Quotation',
    icon: 'document-text-outline',
    color: '#0369a1',
    bg: '#e0f2fe',
    border: '#bae6fd',
  },
  invoice: {
    typeKey: 'invoice',
    label: 'Invoice',
    icon: 'receipt-outline',
    color: '#0f766e',
    bg: '#f0fdfa',
    border: '#99f6e4',
  },
  service_import: {
    typeKey: 'service_import',
    label: 'QR Service Import',
    icon: 'qr-code-outline',
    color: '#15803d',
    bg: '#f0fdf4',
    border: '#bbf7d0',
  },
  transfer: {
    typeKey: 'transfer',
    label: 'Ownership Transfer',
    icon: 'swap-horizontal-outline',
    color: '#4f46e5',
    bg: '#eef2ff',
    border: '#c7d2fe',
  },
  garage_verification: {
    typeKey: 'garage_verification',
    label: 'Garage Verification',
    icon: 'shield-checkmark-outline',
    color: '#15803d',
    bg: '#f0fdf4',
    border: '#bbf7d0',
  },
  account_status: {
    typeKey: 'account_status',
    label: 'Account Status',
    icon: 'person-circle-outline',
    color: '#b91c1c',
    bg: '#fef2f2',
    border: '#fecaca',
  },
  insurance_expiry: {
    typeKey: 'insurance_expiry',
    label: 'Insurance Expiry',
    icon: 'shield-outline',
    color: '#b45309',
    bg: '#fffbeb',
    border: '#fde68a',
  },
  revenue_license_expiry: {
    typeKey: 'revenue_license_expiry',
    label: 'Revenue Licence',
    icon: 'card-outline',
    color: '#b45309',
    bg: '#fffbeb',
    border: '#fde68a',
  },
  emission_test_expiry: {
    typeKey: 'emission_test_expiry',
    label: 'Emission Test',
    icon: 'leaf-outline',
    color: '#c2410c',
    bg: '#fff7ed',
    border: '#fed7aa',
  },
  'Service reminder': {
    typeKey: 'Service reminder',
    label: 'Service Reminder',
    icon: 'alarm-outline',
    color: '#0056A2',
    bg: '#ebf5ff',
    border: '#bfdbfe',
  },
  'Other message': {
    typeKey: 'Other message',
    label: 'Message',
    icon: 'chatbubble-ellipses-outline',
    color: '#475569',
    bg: '#f1f5f9',
    border: '#cbd5e1',
  },
  'System notice': {
    typeKey: 'System notice',
    label: 'System Notice',
    icon: 'information-circle-outline',
    color: '#0369a1',
    bg: '#f0f9ff',
    border: '#bae6fd',
  },
};

export const getNotificationTypeVisual = (rawType?: string | null): NotificationTypeVisual => {
  const key = typeof rawType === 'string' ? rawType.trim() : '';
  if (key && key in TYPE_VISUAL_MAP) {
    return TYPE_VISUAL_MAP[key as SupportedNotificationType];
  }
  const lower = key.toLowerCase();
  const matchedEntry = Object.entries(TYPE_VISUAL_MAP).find(
    ([k]) => k.toLowerCase() === lower
  );
  if (matchedEntry) {
    return matchedEntry[1];
  }
  return {
    typeKey: key || 'other',
    label: key || 'Notification',
    icon: 'notifications-outline',
    color: '#0056A2',
    bg: '#ebf5ff',
    border: '#bfdbfe',
  };
};

export const OWNER_NOTIFICATION_TYPE_FILTERS: ReadonlyArray<{
  value: string;
  label: string;
}> = [
  { value: '', label: 'All Types' },
  { value: 'service', label: 'Service' },
  { value: 'quotation', label: 'Quotation' },
  { value: 'invoice', label: 'Invoice' },
  { value: 'transfer', label: 'Transfer' },
  { value: 'insurance_expiry', label: 'Insurance' },
  { value: 'revenue_license_expiry', label: 'Licence' },
  { value: 'emission_test_expiry', label: 'Emission' },
  { value: 'account_status', label: 'Account' },
  { value: 'Service reminder', label: 'Reminder' },
  { value: 'System notice', label: 'System' },
  { value: 'Other message', label: 'Other' },
];

export const GARAGE_NOTIFICATION_TYPE_FILTERS: ReadonlyArray<{
  value: string;
  label: string;
}> = [
  { value: '', label: 'All Types' },
  { value: 'service_import', label: 'QR Import' },
  { value: 'quotation', label: 'Quotation' },
  { value: 'garage_verification', label: 'Verification' },
  { value: 'account_status', label: 'Account' },
  { value: 'service', label: 'Service' },
  { value: 'System notice', label: 'System' },
];
