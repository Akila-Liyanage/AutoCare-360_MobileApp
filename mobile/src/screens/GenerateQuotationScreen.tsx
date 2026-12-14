import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { DateField } from '../components/ui';
import {
  customerVehicleToGarageRecord,
  GarageVehicleRecord,
} from './GarageVehicleRecordsScreen';
import { formatLkr, parseCostAmount } from './AddMaintenanceStep2Screen';
import { garageService } from '../services/garage.service';
import { vehiclesService } from '../services/vehicles.service';
import { ApiError } from '../types/api.types';
import {
  formatShortDate,
  formatVehicleRefLabel,
  GarageQuotation,
} from '../types/domain.types';

export type QuotationLineItem = {
  id: string;
  description: string;
  quantity: string;
  unitPrice: string;
};

export type QuotationFormData = {
  vehicleId: string;
  vehicleLabel: string;
  registration?: string;
  owner: string;
  contact: string;
  quotationNumber: string;
  date: string;
  validUntil: string;
  serviceType: string;
  items: QuotationLineItem[];
  tax: string;
  discount: string;
  notes: string;
};

export type PreparedQuotation = QuotationFormData & {
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  total: number;
  createdQuotation?: GarageQuotation;
  preparedAt: string;
};

export interface GenerateQuotationScreenProps {
  selectedVehicle?: GarageVehicleRecord | null;
  initialDraft?: QuotationFormData | null;
  onBackPress?: (currentDraft: QuotationFormData) => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onSaveDraftPress?: (draft: QuotationFormData) => void;
  onGenerateQuotationPress?: (prepared: PreparedQuotation) => void;
  onGaragePress?: () => void;
  onVehiclesPress?: () => void;
  onJobsPress?: () => void;
  onBillingPress?: () => void;
}

const SERVICE_TYPE_OPTIONS: string[] = [
  'Periodic engine service',
  'Engine Oil & Filter Swap',
  'Brake System Inspection & Service',
  'Transmission & Fluid Service',
  'Full Diagnostic Scan',
  'General Repair',
];

const getTodayIso = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
};

const getFutureIso = (daysAhead: number): string => {
  const d = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
};

function formatVehicleLabel(vehicle: GarageVehicleRecord): string {
  return `${vehicle.registration} · ${vehicle.model}`;
}

function parsePositiveQuantity(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed || !/^\d+(\.\d+)?$/.test(trimmed)) return null;
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value <= 0) return null;
  return value;
}

export const GenerateQuotationScreen: React.FC<GenerateQuotationScreenProps> = ({
  selectedVehicle,
  initialDraft,
  onBackPress,
  onNotificationsPress,
  onMenuPress,
  onSaveDraftPress,
  onGenerateQuotationPress,
  onGaragePress,
  onVehiclesPress,
  onJobsPress,
  onBillingPress,
}) => {
  const nextItemCounter = useRef<number>((initialDraft?.items.length ?? 1) + 1);

  const [vehicles, setVehicles] = useState<GarageVehicleRecord[]>(
    selectedVehicle ? [selectedVehicle] : []
  );
  const [loadingVehicles, setLoadingVehicles] = useState<boolean>(true);
  const [lookupTerm, setLookupTerm] = useState<string>('');
  const [lookupLoading, setLookupLoading] = useState<boolean>(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const [quotations, setQuotations] = useState<GarageQuotation[]>([]);
  const [loadingQuotations, setLoadingQuotations] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [quotationsError, setQuotationsError] = useState<string | null>(null);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);

  const [vehicleId, setVehicleId] = useState<string>(
    initialDraft?.vehicleId ?? selectedVehicle?.id ?? ''
  );
  const [vehicleLabel, setVehicleLabel] = useState<string>(
    initialDraft?.vehicleLabel ??
      (selectedVehicle ? formatVehicleLabel(selectedVehicle) : '')
  );
  const [registration, setRegistration] = useState<string>(
    initialDraft?.registration ?? selectedVehicle?.registration ?? ''
  );
  const [owner, setOwner] = useState<string>(
    initialDraft?.owner ?? selectedVehicle?.owner ?? ''
  );
  const [date, setDate] = useState<string>(initialDraft?.date ?? getTodayIso());
  const [validUntil, setValidUntil] = useState<string>(
    initialDraft?.validUntil ?? getFutureIso(14)
  );
  const [serviceType, setServiceType] = useState<string>(
    initialDraft?.serviceType ?? SERVICE_TYPE_OPTIONS[0]
  );
  const [items, setItems] = useState<QuotationLineItem[]>(
    initialDraft?.items && initialDraft.items.length > 0
      ? initialDraft.items
      : [{ id: 'quote-item-1', description: '', quantity: '1', unitPrice: '' }]
  );
  const [estimatedLabour, setEstimatedLabour] = useState<string>('0');
  const [notes, setNotes] = useState<string>(initialDraft?.notes ?? '');

  const [openDropdown, setOpenDropdown] = useState<'vehicle' | 'serviceType' | null>(
    null
  );
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else {
        setLoadingVehicles(true);
        setLoadingQuotations(true);
      }
      setQuotationsError(null);

      const [vehRes, quoteRes] = await Promise.allSettled([
        garageService.getCustomerVehicles(),
        garageService.getQuotations(),
      ]);

      if (vehRes.status === 'fulfilled') {
        const mapped = vehRes.value.vehicles.map(customerVehicleToGarageRecord);
        setVehicles((prev) => {
          const map = new Map<string, GarageVehicleRecord>();
          if (selectedVehicle) map.set(selectedVehicle.id, selectedVehicle);
          mapped.forEach((v) => map.set(v.id, v));
          prev.forEach((v) => {
            if (!map.has(v.id)) map.set(v.id, v);
          });
          return Array.from(map.values());
        });
      }

      if (quoteRes.status === 'fulfilled') {
        setQuotations(quoteRes.value);
      } else {
        const err = quoteRes.reason;
        setQuotationsError(
          err instanceof ApiError
            ? err.message
            : 'Unable to load recent quotations.'
        );
      }

      setLoadingVehicles(false);
      setLoadingQuotations(false);
      setRefreshing(false);
    },
    [selectedVehicle]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const totals = useMemo(() => {
    let itemsSubtotal = 0;
    items.forEach((item) => {
      const qty = parsePositiveQuantity(item.quantity);
      const unit = parseCostAmount(item.unitPrice);
      if (qty !== null && unit !== null) {
        itemsSubtotal += qty * unit;
      }
    });
    const labourNum = parseCostAmount(estimatedLabour) ?? 0;
    const total = Math.max(0, itemsSubtotal + labourNum);
    return { itemsSubtotal, labourNum, total };
  }, [items, estimatedLabour]);

  const buildFormData = (created?: GarageQuotation): QuotationFormData => ({
    vehicleId,
    vehicleLabel: vehicleLabel.trim(),
    registration: registration.trim(),
    owner: owner.trim(),
    contact: '',
    quotationNumber: created?.quotationNumber || initialDraft?.quotationNumber || '',
    date: date.trim(),
    validUntil: validUntil.trim(),
    serviceType: serviceType.trim(),
    items,
    tax: '0',
    discount: '0',
    notes,
  });

  const handleSelectVehicle = (record: GarageVehicleRecord) => {
    setVehicleId(record.id);
    setVehicleLabel(formatVehicleLabel(record));
    setRegistration(record.registration);
    setOwner(record.owner);
    setOpenDropdown(null);
    setFormError(null);
  };

  const handleLookupVehicle = async () => {
    const q = lookupTerm.trim();
    if (!q || lookupLoading) return;
    setLookupLoading(true);
    setLookupError(null);
    try {
      const found = await vehiclesService.lookupVehicle(q);
      if (!found) {
        setLookupError('No registered vehicle matched that registration or VIN.');
        return;
      }
      const mapped = customerVehicleToGarageRecord(found);
      setVehicles((prev) =>
        prev.some((v) => v.id === mapped.id) ? prev : [mapped, ...prev]
      );
      handleSelectVehicle(mapped);
      setLookupTerm('');
    } catch (err) {
      setLookupError(
        err instanceof ApiError
          ? err.message
          : 'No registered vehicle matched that registration or VIN.'
      );
    } finally {
      setLookupLoading(false);
    }
  };

  const handleUpdateItem = (
    itemId: string,
    field: 'description' | 'quantity' | 'unitPrice',
    value: string
  ) => {
    setItems((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, [field]: value } : item))
    );
    setFormError(null);
  };

  const handleAddItem = () => {
    const id = `quote-item-${nextItemCounter.current}`;
    nextItemCounter.current += 1;
    setItems((prev) => [
      ...prev,
      { id, description: '', quantity: '1', unitPrice: '' },
    ]);
  };

  const handleRemoveItem = (itemId: string) => {
    setItems((prev) => (prev.length <= 1 ? prev : prev.filter((i) => i.id !== itemId)));
  };

  const handleSubmitQuotation = async (targetStatus: 'sent' | 'draft') => {
    if (submitting) return;
    setOpenDropdown(null);
    setFormError(null);
    setSuccessMsg(null);

    if (!vehicleId && !registration.trim()) {
      setFormError('Select or look up a registered vehicle first.');
      return;
    }

    const parsedItems = items
      .map((item) => {
        const desc = item.description.trim();
        const qty = parsePositiveQuantity(item.quantity);
        const unit = parseCostAmount(item.unitPrice);
        if (!desc || qty === null || unit === null) return null;
        return {
          description: desc,
          quantity: qty,
          unitPrice: unit,
          total: qty * unit,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (parsedItems.length === 0) {
      setFormError(
        'Add at least one complete line item with description, quantity > 0, and valid unit price.'
      );
      return;
    }

    const labourNum = parseCostAmount(estimatedLabour);
    if (estimatedLabour.trim() && labourNum === null) {
      setFormError('Estimated labour must be a valid non-negative number.');
      return;
    }

    setSubmitting(true);
    try {
      const combinedNotes = [
        serviceType.trim() ? `Service: ${serviceType.trim()}` : '',
        notes.trim(),
      ]
        .filter(Boolean)
        .join(' · ');

      const created = await garageService.createQuotation({
        vehicleId: vehicleId || undefined,
        registrationNumber: !vehicleId ? registration.trim() : undefined,
        items: parsedItems,
        estimatedLabour: labourNum ?? 0,
        estimatedParts: totals.itemsSubtotal,
        totalAmount: totals.total,
        validUntil: validUntil.trim() || undefined,
        notes: combinedNotes || undefined,
        status: targetStatus,
      });

      const base = buildFormData(created);
      const prepared: PreparedQuotation = {
        ...base,
        subtotal: totals.itemsSubtotal,
        taxAmount: 0,
        discountAmount: 0,
        total: created.totalAmount ?? totals.total,
        createdQuotation: created,
        preparedAt: new Date().toISOString(),
      };

      setQuotations((prev) => [created, ...prev]);
      setSuccessMsg(
        `Quotation ${created.quotationNumber} saved (${created.status}).`
      );
      if (targetStatus === 'draft') {
        onSaveDraftPress?.(base);
      }
      onGenerateQuotationPress?.(prepared);
    } catch (err) {
      setFormError(
        err instanceof ApiError
          ? err.message
          : 'Unable to save quotation. Please check all fields and retry.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateQuotationStatus = async (
    quotationId: string,
    status: 'sent' | 'cancelled'
  ) => {
    if (updatingStatusId) return;
    setUpdatingStatusId(quotationId);
    try {
      const updated = await garageService.updateQuotationStatus(quotationId, status);
      setQuotations((prev) =>
        prev.map((q) => (q._id === updated._id ? updated : q))
      );
    } catch (err) {
      setQuotationsError(
        err instanceof ApiError
          ? err.message
          : 'Unable to update quotation status.'
      );
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const getStatusStyle = (status: string) => {
    switch (status) {
      case 'approved':
        return { bg: '#ecfdf5', text: '#15803d', label: 'Approved' };
      case 'sent':
        return { bg: '#eff6ff', text: '#0056A2', label: 'Sent' };
      case 'rejected':
      case 'cancelled':
        return { bg: '#fef2f2', text: '#dc2626', label: status };
      case 'expired':
        return { bg: '#f1f5f9', text: '#475569', label: 'Expired' };
      default:
        return { bg: '#fffbeb', text: '#b45309', label: 'Draft' };
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* HEADER */}
      <View style={styles.headerBar}>
        <Image
          source={require('../../assets/autocare-logo.png')}
          style={styles.headerLogo}
          resizeMode="contain"
          accessible
          accessibilityLabel="AutoCare 360 Logo"
        />
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.headerIconButton}
            onPress={() => onNotificationsPress?.()}
            activeOpacity={0.7}
            accessibilityLabel="Notifications"
          >
            <Ionicons name="notifications-outline" size={21} color="#0f172a" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.headerIconButton}
            onPress={() => onMenuPress?.()}
            activeOpacity={0.7}
            accessibilityLabel="Menu"
          >
            <Ionicons name="menu-outline" size={24} color="#0f172a" />
          </TouchableOpacity>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadData(true)}
              tintColor="#0056A2"
            />
          }
        >
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => onBackPress?.(buildFormData())}
            activeOpacity={0.7}
          >
            <Ionicons name="chevron-back" size={18} color="#0056A2" />
            <Text style={styles.backButtonText}>Back</Text>
          </TouchableOpacity>

          <View style={styles.pageIntro}>
            <Text style={styles.eyebrow}>GARAGE BILLING</Text>
            <Text style={styles.pageTitle}>Quotations</Text>
            <Text style={styles.pageSubtitle}>
              Create and send itemized service quotations to registered vehicle
              owners.
            </Text>
          </View>

          {formError ? (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle-outline" size={17} color="#dc2626" />
              <Text style={styles.errorBannerText}>{formError}</Text>
            </View>
          ) : null}

          {successMsg ? (
            <View style={styles.successBanner}>
              <Ionicons name="checkmark-circle" size={17} color="#15803d" />
              <Text style={styles.successBannerText}>{successMsg}</Text>
            </View>
          ) : null}

          {/* VEHICLE SELECTION CARD */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardIconBox}>
                <Ionicons name="car-sport-outline" size={17} color="#0056A2" />
              </View>
              <Text style={styles.cardTitle}>Vehicle</Text>
            </View>
            <View style={styles.divider} />

            {/* Lookup by registration / VIN */}
            <Text style={styles.fieldLabel}>Lookup registered vehicle</Text>
            <View style={styles.lookupRow}>
              <TextInput
                style={styles.lookupInput}
                value={lookupTerm}
                onChangeText={setLookupTerm}
                placeholder="Registration number or VIN"
                placeholderTextColor="#94a3b8"
                autoCapitalize="characters"
                onSubmitEditing={handleLookupVehicle}
              />
              <TouchableOpacity
                style={[styles.lookupBtn, lookupLoading && styles.disabledBtn]}
                onPress={handleLookupVehicle}
                disabled={lookupLoading}
              >
                {lookupLoading ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.lookupBtnText}>Lookup</Text>
                )}
              </TouchableOpacity>
            </View>
            {lookupError ? (
              <Text style={styles.errorText}>{lookupError}</Text>
            ) : null}

            {/* Linked vehicles dropdown */}
            <Text style={[styles.fieldLabel, { marginTop: 12 }]}>
              Selected vehicle
            </Text>
            <TouchableOpacity
              style={styles.selectorBox}
              onPress={() =>
                setOpenDropdown((p) => (p === 'vehicle' ? null : 'vehicle'))
              }
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.selectorText,
                  !vehicleLabel ? { color: '#94a3b8' } : null,
                ]}
                numberOfLines={1}
              >
                {vehicleLabel ||
                  (loadingVehicles
                    ? 'Loading customer vehicles...'
                    : 'Choose from customer vehicles or use lookup')}
              </Text>
              <Ionicons
                name={openDropdown === 'vehicle' ? 'chevron-up' : 'chevron-down'}
                size={18}
                color="#64748b"
              />
            </TouchableOpacity>

            {openDropdown === 'vehicle' ? (
              <View style={styles.dropdownMenu}>
                {vehicles.length === 0 ? (
                  <Text style={styles.emptyDropdownText}>
                    No linked customer vehicles yet. Use lookup above.
                  </Text>
                ) : (
                  vehicles.map((rec, idx) => {
                    const isSelected = rec.id === vehicleId;
                    return (
                      <TouchableOpacity
                        key={rec.id}
                        style={[
                          styles.dropdownOption,
                          idx < vehicles.length - 1
                            ? styles.dropdownOptionBorder
                            : null,
                          isSelected ? styles.dropdownOptionSelected : null,
                        ]}
                        onPress={() => handleSelectVehicle(rec)}
                      >
                        <View style={{ flex: 1 }}>
                          <Text
                            style={[
                              styles.dropdownOptionText,
                              isSelected ? styles.dropdownOptionTextSelected : null,
                            ]}
                          >
                            {formatVehicleLabel(rec)}
                          </Text>
                          <Text style={styles.dropdownOptionSubtext}>
                            Owner: {rec.owner}
                          </Text>
                        </View>
                        {isSelected ? (
                          <Ionicons name="checkmark" size={17} color="#0056A2" />
                        ) : null}
                      </TouchableOpacity>
                    );
                  })
                )}
              </View>
            ) : null}

            {owner ? (
              <Text style={styles.helperCaption}>
                Registered owner: {owner}
              </Text>
            ) : null}
          </View>

          {/* QUOTATION DETAILS CARD */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardIconBox}>
                <Ionicons name="document-text-outline" size={17} color="#0056A2" />
              </View>
              <Text style={styles.cardTitle}>Quotation details</Text>
            </View>
            <View style={styles.divider} />

            <View style={styles.twoColRow}>
              <View style={styles.halfCol}>
                <DateField
                  label="Valid until"
                  value={validUntil}
                  onChange={setValidUntil}
                />
              </View>
              <View style={styles.halfCol}>
                <Text style={styles.fieldLabel}>Estimated labour (LKR)</Text>
                <TextInput
                  style={styles.textInput}
                  value={estimatedLabour}
                  onChangeText={setEstimatedLabour}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor="#94a3b8"
                />
              </View>
            </View>

            <View style={{ marginTop: 12 }}>
              <Text style={styles.fieldLabel}>Service type</Text>
              <TouchableOpacity
                style={styles.selectorBox}
                onPress={() =>
                  setOpenDropdown((p) =>
                    p === 'serviceType' ? null : 'serviceType'
                  )
                }
              >
                <Text style={styles.selectorText} numberOfLines={1}>
                  {serviceType}
                </Text>
                <Ionicons
                  name={
                    openDropdown === 'serviceType' ? 'chevron-up' : 'chevron-down'
                  }
                  size={18}
                  color="#64748b"
                />
              </TouchableOpacity>
              {openDropdown === 'serviceType' ? (
                <View style={styles.dropdownMenu}>
                  {SERVICE_TYPE_OPTIONS.map((opt, idx) => (
                    <TouchableOpacity
                      key={opt}
                      style={[
                        styles.dropdownOption,
                        idx < SERVICE_TYPE_OPTIONS.length - 1
                          ? styles.dropdownOptionBorder
                          : null,
                        opt === serviceType ? styles.dropdownOptionSelected : null,
                      ]}
                      onPress={() => {
                        setServiceType(opt);
                        setOpenDropdown(null);
                      }}
                    >
                      <Text style={styles.dropdownOptionText}>{opt}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ) : null}
            </View>
          </View>

          {/* LINE ITEMS CARD */}
          <View style={styles.card}>
            <View style={styles.cardHeaderSpread}>
              <View style={styles.cardHeaderRow}>
                <View style={styles.cardIconBox}>
                  <Ionicons name="list-outline" size={17} color="#0056A2" />
                </View>
                <Text style={styles.cardTitle}>Itemized work &amp; parts</Text>
              </View>
              <TouchableOpacity style={styles.addRowBtn} onPress={handleAddItem}>
                <Ionicons name="add" size={16} color="#0056A2" />
                <Text style={styles.addRowBtnText}>Add item</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.divider} />

            {items.map((item, idx) => {
              const qty = parsePositiveQuantity(item.quantity);
              const unit = parseCostAmount(item.unitPrice);
              const rowTotal = qty !== null && unit !== null ? qty * unit : 0;
              return (
                <View key={item.id} style={styles.lineItemCard}>
                  <View style={styles.lineItemHeader}>
                    <Text style={styles.lineItemIndex}>Item #{idx + 1}</Text>
                    {items.length > 1 ? (
                      <TouchableOpacity onPress={() => handleRemoveItem(item.id)}>
                        <Ionicons name="trash-outline" size={16} color="#dc2626" />
                      </TouchableOpacity>
                    ) : null}
                  </View>

                  <TextInput
                    style={[styles.textInput, { marginBottom: 8 }]}
                    value={item.description}
                    onChangeText={(t) => handleUpdateItem(item.id, 'description', t)}
                    placeholder="Description (e.g. Engine oil & filter)"
                    placeholderTextColor="#94a3b8"
                  />

                  <View style={styles.twoColRow}>
                    <View style={{ width: 88 }}>
                      <Text style={styles.smallLabel}>Qty</Text>
                      <TextInput
                        style={styles.textInput}
                        value={item.quantity}
                        onChangeText={(t) => handleUpdateItem(item.id, 'quantity', t)}
                        keyboardType="numeric"
                        placeholder="1"
                        placeholderTextColor="#94a3b8"
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.smallLabel}>Unit price (LKR)</Text>
                      <TextInput
                        style={styles.textInput}
                        value={item.unitPrice}
                        onChangeText={(t) => handleUpdateItem(item.id, 'unitPrice', t)}
                        keyboardType="numeric"
                        placeholder="15000"
                        placeholderTextColor="#94a3b8"
                      />
                    </View>
                  </View>

                  <Text style={styles.rowTotalText}>
                    Line total: {formatLkr(rowTotal)}
                  </Text>
                </View>
              );
            })}

            <Text style={[styles.fieldLabel, { marginTop: 10 }]}>
              Notes (optional)
            </Text>
            <TextInput
              style={styles.notesInput}
              value={notes}
              onChangeText={setNotes}
              multiline
              textAlignVertical="top"
              placeholder="Warranty notes, parts availability, or validity terms"
              placeholderTextColor="#94a3b8"
            />

            <View style={styles.totalSummaryBox}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Items subtotal</Text>
                <Text style={styles.summaryValue}>
                  {formatLkr(totals.itemsSubtotal)}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Estimated labour</Text>
                <Text style={styles.summaryValue}>
                  {formatLkr(totals.labourNum)}
                </Text>
              </View>
              <View style={styles.totalDivider} />
              <View style={styles.summaryRow}>
                <Text style={styles.totalLabel}>Estimated total</Text>
                <Text style={styles.totalValue}>{formatLkr(totals.total)}</Text>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.primaryButton, submitting && styles.disabledBtn]}
              onPress={() => handleSubmitQuotation('sent')}
              disabled={submitting}
              activeOpacity={0.85}
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <>
                  <Ionicons name="paper-plane-outline" size={16} color="#ffffff" />
                  <Text style={styles.primaryButtonText}>
                    Create &amp; Send Quotation
                  </Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.secondaryButton, submitting && styles.disabledBtn]}
              onPress={() => handleSubmitQuotation('draft')}
              disabled={submitting}
              activeOpacity={0.8}
            >
              <Ionicons name="bookmark-outline" size={16} color="#0056A2" />
              <Text style={styles.secondaryButtonText}>Save as Draft</Text>
            </TouchableOpacity>
          </View>

          {/* RECENT QUOTATIONS LIST */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardIconBox}>
                <Ionicons name="time-outline" size={17} color="#0056A2" />
              </View>
              <Text style={styles.cardTitle}>
                Recent quotations ({quotations.length})
              </Text>
            </View>
            <View style={styles.divider} />

            {loadingQuotations ? (
              <View style={styles.centerState}>
                <ActivityIndicator size="small" color="#0056A2" />
                <Text style={styles.stateText}>Loading quotations...</Text>
              </View>
            ) : quotationsError ? (
              <View style={styles.centerState}>
                <Text style={styles.errorText}>{quotationsError}</Text>
                <TouchableOpacity
                  style={styles.retryBtn}
                  onPress={() => loadData()}
                >
                  <Text style={styles.retryBtnText}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : quotations.length === 0 ? (
              <View style={styles.centerState}>
                <Ionicons name="document-outline" size={26} color="#94a3b8" />
                <Text style={styles.stateText}>
                  No quotations created yet.
                </Text>
              </View>
            ) : (
              quotations.map((q) => {
                const badge = getStatusStyle(q.status);
                const isUpdating = updatingStatusId === q._id;
                return (
                  <View key={q._id} style={styles.quoteRowCard}>
                    <View style={styles.quoteRowTop}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.quoteNumber}>{q.quotationNumber}</Text>
                        <Text style={styles.quoteVehicle}>
                          {formatVehicleRefLabel(q.vehicleId)}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.statusBadge,
                          { backgroundColor: badge.bg },
                        ]}
                      >
                        <Text
                          style={[styles.statusBadgeText, { color: badge.text }]}
                        >
                          {badge.label}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.quoteMetaRow}>
                      <Text style={styles.quoteAmount}>
                        {formatLkr(q.totalAmount)}
                      </Text>
                      <Text style={styles.quoteDate}>
                        {q.validUntil
                          ? `Valid until ${formatShortDate(q.validUntil)}`
                          : q.createdAt
                          ? formatShortDate(q.createdAt)
                          : ''}
                      </Text>
                    </View>

                    {q.status === 'draft' || q.status === 'sent' ? (
                      <View style={styles.quoteActionsRow}>
                        {q.status === 'draft' ? (
                          <TouchableOpacity
                            style={styles.smallActionBtn}
                            disabled={isUpdating}
                            onPress={() =>
                              handleUpdateQuotationStatus(q._id, 'sent')
                            }
                          >
                            <Text style={styles.smallActionText}>
                              {isUpdating ? 'Updating...' : 'Mark Sent'}
                            </Text>
                          </TouchableOpacity>
                        ) : null}
                        <TouchableOpacity
                          style={styles.smallDangerBtn}
                          disabled={isUpdating}
                          onPress={() =>
                            handleUpdateQuotationStatus(q._id, 'cancelled')
                          }
                        >
                          <Text style={styles.smallDangerText}>Cancel</Text>
                        </TouchableOpacity>
                      </View>
                    ) : null}
                  </View>
                );
              })
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* BOTTOM NAV */}
      <View style={styles.bottomTabBar}>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onGaragePress?.()}
          activeOpacity={0.7}
        >
          <Ionicons name="construct-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Garage</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onVehiclesPress?.()}
          activeOpacity={0.7}
        >
          <Ionicons name="car-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Vehicles</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onJobsPress?.()}
          activeOpacity={0.7}
        >
          <Ionicons name="clipboard-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Jobs</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onBillingPress?.()}
          activeOpacity={0.7}
        >
          <Ionicons name="receipt" size={20} color="#0056A2" />
          <Text style={[styles.tabLabel, styles.tabLabelActive]}>Billing</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  headerLogo: { width: 132, height: 34 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  headerIconButton: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 28, gap: 14 },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingVertical: 4,
  },
  backButtonText: { fontSize: 14, fontWeight: '700', color: '#0056A2' },
  pageIntro: { gap: 4 },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0056A2',
    letterSpacing: 0.7,
  },
  pageTitle: { fontSize: 22, fontWeight: '800', color: '#0f172a' },
  pageSubtitle: { fontSize: 13, color: '#475569', lineHeight: 19 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 15,
  },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardHeaderSpread: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardIconBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  divider: { height: 1, backgroundColor: '#e2e8f0', marginVertical: 12 },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 5,
  },
  smallLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 4,
  },
  lookupRow: { flexDirection: 'row', gap: 8 },
  lookupInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13.5,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
  },
  lookupBtn: {
    backgroundColor: '#0056A2',
    borderRadius: 10,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 74,
  },
  lookupBtnText: { color: '#ffffff', fontSize: 13, fontWeight: '700' },
  selectorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: '#f8fafc',
    gap: 8,
  },
  selectorText: { flex: 1, fontSize: 13.5, color: '#0f172a', fontWeight: '600' },
  dropdownMenu: {
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    backgroundColor: '#ffffff',
    overflow: 'hidden',
  },
  dropdownOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  dropdownOptionBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  dropdownOptionSelected: { backgroundColor: '#eff6ff' },
  dropdownOptionText: { fontSize: 13.5, color: '#0f172a', fontWeight: '600' },
  dropdownOptionTextSelected: { color: '#0056A2' },
  dropdownOptionSubtext: { fontSize: 11.5, color: '#64748b', marginTop: 1 },
  emptyDropdownText: {
    padding: 12,
    fontSize: 12.5,
    color: '#64748b',
    textAlign: 'center',
  },
  helperCaption: { fontSize: 12, color: '#475569', marginTop: 6 },
  twoColRow: { flexDirection: 'row', gap: 10 },
  halfCol: { flex: 1 },
  textInput: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13.5,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
  },
  notesInput: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
    minHeight: 72,
    fontSize: 13,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
  },
  addRowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#eff6ff',
  },
  addRowBtnText: { fontSize: 12, fontWeight: '700', color: '#0056A2' },
  lineItemCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 11,
    marginBottom: 10,
  },
  lineItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 7,
  },
  lineItemIndex: { fontSize: 12, fontWeight: '700', color: '#475569' },
  rowTotalText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0056A2',
    marginTop: 8,
    textAlign: 'right',
  },
  totalSummaryBox: {
    marginTop: 14,
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 12,
    gap: 6,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: { fontSize: 12.5, color: '#475569' },
  summaryValue: { fontSize: 13, fontWeight: '700', color: '#0f172a' },
  totalDivider: { height: 1, backgroundColor: '#e2e8f0', marginVertical: 4 },
  totalLabel: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  totalValue: { fontSize: 16, fontWeight: '800', color: '#0056A2' },
  primaryButton: {
    marginTop: 14,
    backgroundColor: '#0056A2',
    borderRadius: 12,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryButtonText: { color: '#ffffff', fontSize: 14, fontWeight: '700' },
  secondaryButton: {
    marginTop: 8,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#0056A2',
    borderRadius: 12,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryButtonText: { color: '#0056A2', fontSize: 13.5, fontWeight: '700' },
  disabledBtn: { opacity: 0.6 },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 12,
    padding: 12,
  },
  errorBannerText: { flex: 1, fontSize: 13, color: '#b91c1c', fontWeight: '600' },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 12,
    padding: 12,
  },
  successBannerText: { flex: 1, fontSize: 13, color: '#15803d', fontWeight: '600' },
  errorText: { fontSize: 12, color: '#dc2626', marginTop: 4 },
  centerState: { alignItems: 'center', paddingVertical: 18, gap: 8 },
  stateText: { fontSize: 13, color: '#64748b', textAlign: 'center' },
  retryBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#eff6ff',
  },
  retryBtnText: { fontSize: 12.5, fontWeight: '700', color: '#0056A2' },
  quoteRowCard: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    backgroundColor: '#f8fafc',
    gap: 6,
  },
  quoteRowTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  quoteNumber: { fontSize: 13.5, fontWeight: '800', color: '#0f172a' },
  quoteVehicle: { fontSize: 12.5, color: '#475569', marginTop: 1 },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  quoteMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  quoteAmount: { fontSize: 14, fontWeight: '800', color: '#0056A2' },
  quoteDate: { fontSize: 11.5, color: '#64748b' },
  quoteActionsRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  smallActionBtn: {
    backgroundColor: '#eff6ff',
    borderRadius: 8,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  smallActionText: { fontSize: 12, fontWeight: '700', color: '#0056A2' },
  smallDangerBtn: {
    backgroundColor: '#fef2f2',
    borderRadius: 8,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  smallDangerText: { fontSize: 12, fontWeight: '700', color: '#dc2626' },
  bottomTabBar: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingVertical: 8,
  },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  tabLabel: { fontSize: 11, fontWeight: '600', color: '#64748b' },
  tabLabelActive: { color: '#0056A2', fontWeight: '700' },
});

export default GenerateQuotationScreen;
