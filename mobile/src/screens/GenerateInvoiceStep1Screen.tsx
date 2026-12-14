import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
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
import {
  PreparedQuotation,
  QuotationFormData,
} from './GenerateQuotationScreen';
import { garageService } from '../services/garage.service';
import { vehiclesService } from '../services/vehicles.service';
import { servicesService } from '../services/services.service';
import { ApiError } from '../types/api.types';
import { formatShortDate, ServiceRecord } from '../types/domain.types';

export type InvoiceStep1Data = {
  vehicleId: string;
  vehicleLabel: string;
  registration?: string;
  owner: string;
  ownerContact: string;
  serviceRecordId?: string;
  serviceDate: string;
  serviceType: string;
  workPerformed: string;
  partsReplaced?: string;
  technician: string;
  odometer: string;
  dueDate?: string;
  invoiceNumber: string;
};

export interface GenerateInvoiceStep1ScreenProps {
  selectedVehicle?: GarageVehicleRecord | null;
  initialDraft?: InvoiceStep1Data | null;
  linkedQuotation?: QuotationFormData | PreparedQuotation | null;
  onBackPress?: (currentDraft: InvoiceStep1Data) => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onContinuePress?: (data: InvoiceStep1Data) => void;
  onSaveDraftPress?: (data: InvoiceStep1Data) => void;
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

function parsePositiveOdometer(raw: string): number | null {
  const cleaned = raw
    .trim()
    .replace(/\s*km$/i, '')
    .replace(/,/g, '')
    .trim();
  if (!cleaned || !/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

export const GenerateInvoiceStep1Screen: React.FC<
  GenerateInvoiceStep1ScreenProps
> = ({
  selectedVehicle,
  initialDraft,
  linkedQuotation,
  onBackPress,
  onNotificationsPress,
  onMenuPress,
  onContinuePress,
  onSaveDraftPress,
  onGaragePress,
  onVehiclesPress,
  onJobsPress,
  onBillingPress,
}) => {
  const [vehicles, setVehicles] = useState<GarageVehicleRecord[]>(
    selectedVehicle ? [selectedVehicle] : []
  );
  const [loadingVehicles, setLoadingVehicles] = useState<boolean>(true);
  const [lookupTerm, setLookupTerm] = useState<string>('');
  const [lookupLoading, setLookupLoading] = useState<boolean>(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const [vehicleServices, setVehicleServices] = useState<ServiceRecord[]>([]);
  const [loadingServices, setLoadingServices] = useState<boolean>(false);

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
  const [serviceRecordId, setServiceRecordId] = useState<string>(
    initialDraft?.serviceRecordId ?? ''
  );
  const [serviceDate, setServiceDate] = useState<string>(
    initialDraft?.serviceDate ?? getTodayIso()
  );
  const [dueDate, setDueDate] = useState<string>(
    initialDraft?.dueDate ?? getFutureIso(7)
  );
  const [serviceType, setServiceType] = useState<string>(
    initialDraft?.serviceType ?? SERVICE_TYPE_OPTIONS[0]
  );
  const [workPerformed, setWorkPerformed] = useState<string>(
    initialDraft?.workPerformed ?? ''
  );
  const [partsReplaced, setPartsReplaced] = useState<string>(
    initialDraft?.partsReplaced ?? ''
  );
  const [technician, setTechnician] = useState<string>(
    initialDraft?.technician ?? ''
  );
  const [odometer, setOdometer] = useState<string>(
    initialDraft?.odometer ??
      (selectedVehicle?.currentMileage !== undefined
        ? String(selectedVehicle.currentMileage)
        : '')
  );

  const [openDropdown, setOpenDropdown] = useState<
    'vehicle' | 'serviceType' | 'serviceRecord' | null
  >(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [draftSaved, setDraftSaved] = useState<boolean>(false);
  const [quotationApplied, setQuotationApplied] = useState<boolean>(false);

  const loadCustomerVehicles = useCallback(async () => {
    setLoadingVehicles(true);
    try {
      const res = await garageService.getCustomerVehicles();
      const mapped = res.vehicles.map(customerVehicleToGarageRecord);
      setVehicles((prev) => {
        const map = new Map<string, GarageVehicleRecord>();
        if (selectedVehicle) map.set(selectedVehicle.id, selectedVehicle);
        mapped.forEach((v) => map.set(v.id, v));
        prev.forEach((v) => {
          if (!map.has(v.id)) map.set(v.id, v);
        });
        return Array.from(map.values());
      });
    } catch {
      // Lookup still available even if customer-vehicles fails
    } finally {
      setLoadingVehicles(false);
    }
  }, [selectedVehicle]);

  useEffect(() => {
    loadCustomerVehicles();
  }, [loadCustomerVehicles]);

  useEffect(() => {
    if (!vehicleId) {
      setVehicleServices([]);
      return;
    }
    let active = true;
    setLoadingServices(true);
    servicesService
      .getVehicleServices(vehicleId)
      .then((list) => {
        if (!active) return;
        setVehicleServices(list);
      })
      .catch(() => {
        if (!active) return;
        setVehicleServices([]);
      })
      .finally(() => {
        if (active) setLoadingServices(false);
      });
    return () => {
      active = false;
    };
  }, [vehicleId]);

  const buildPayload = (): InvoiceStep1Data => ({
    vehicleId,
    vehicleLabel: vehicleLabel.trim(),
    registration: registration.trim(),
    owner: owner.trim(),
    ownerContact: '',
    serviceRecordId: serviceRecordId || undefined,
    serviceDate: serviceDate.trim(),
    serviceType: serviceType.trim(),
    workPerformed: workPerformed.trim(),
    partsReplaced: partsReplaced.trim(),
    technician: technician.trim(),
    odometer: odometer.trim(),
    dueDate: dueDate.trim(),
    invoiceNumber: initialDraft?.invoiceNumber ?? '',
  });

  const handleSelectVehicle = (rec: GarageVehicleRecord) => {
    setVehicleId(rec.id);
    setVehicleLabel(formatVehicleLabel(rec));
    setRegistration(rec.registration);
    setOwner(rec.owner);
    setServiceRecordId('');
    if (rec.currentMileage !== undefined) {
      setOdometer(String(rec.currentMileage));
    }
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

  const handleLinkServiceRecord = (rec: ServiceRecord) => {
    setServiceRecordId(rec._id);
    setServiceDate(rec.serviceDate ? rec.serviceDate.slice(0, 10) : getTodayIso());
    setServiceType(rec.serviceType || SERVICE_TYPE_OPTIONS[0]);
    setWorkPerformed(rec.workPerformed || '');
    setTechnician(rec.technicianName || '');
    setOdometer(String(rec.mileage ?? 0));
    setPartsReplaced((rec.partsReplaced || []).join(', '));
    setOpenDropdown(null);
    setFormError(null);
  };

  const handleApplyQuotation = () => {
    if (!linkedQuotation) return;
    if (linkedQuotation.vehicleId) {
      setVehicleId(linkedQuotation.vehicleId);
      setVehicleLabel(linkedQuotation.vehicleLabel);
      setOwner(linkedQuotation.owner);
      setRegistration(linkedQuotation.registration || '');
    }
    if (linkedQuotation.serviceType) {
      setServiceType(linkedQuotation.serviceType);
    }
    const itemDesc = linkedQuotation.items
      .map((i) => i.description.trim())
      .filter(Boolean)
      .join('; ');
    if (itemDesc && !workPerformed.trim()) {
      setWorkPerformed(itemDesc);
    }
    setQuotationApplied(true);
    setFormError(null);
  };

  const handleContinue = () => {
    setOpenDropdown(null);
    if (!vehicleId) {
      setFormError('Select or look up a registered vehicle first.');
      return;
    }
    if (!serviceDate.trim()) {
      setFormError('Service date is required (YYYY-MM-DD).');
      return;
    }
    if (!serviceType.trim()) {
      setFormError('Service type is required.');
      return;
    }
    if (!workPerformed.trim()) {
      setFormError(
        'Work performed summary is required so the owner can import this invoice into their passport.'
      );
      return;
    }
    if (parsePositiveOdometer(odometer) === null) {
      setFormError('Enter a valid non-negative odometer reading (km).');
      return;
    }
    setFormError(null);
    onContinuePress?.(buildPayload());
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
        >
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => onBackPress?.(buildPayload())}
            activeOpacity={0.7}
          >
            <Ionicons name="chevron-back" size={18} color="#0056A2" />
            <Text style={styles.backButtonText}>Back</Text>
          </TouchableOpacity>

          <View style={styles.pageIntro}>
            <Text style={styles.eyebrow}>GARAGE BILLING</Text>
            <Text style={styles.pageTitle}>Generate invoice</Text>
          </View>

          {/* STEP INDICATOR */}
          <View style={styles.stepSection}>
            <Text style={styles.stepLabel}>
              Step 1 of 2 · Vehicle &amp; structured service details
            </Text>
            <View style={styles.stepProgressRow}>
              <View style={[styles.stepSegment, styles.stepSegmentActive]} />
              <View style={[styles.stepSegment, styles.stepSegmentInactive]} />
            </View>
          </View>

          {formError ? (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle-outline" size={17} color="#dc2626" />
              <Text style={styles.errorBannerText}>{formError}</Text>
            </View>
          ) : null}

          {/* REAL LINKED QUOTATION BANNER (ONLY IF PROVIDED) */}
          {linkedQuotation ? (
            <View style={styles.linkedQuotationCard}>
              <View style={styles.linkedQuotationTopRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.linkedQuotationLabel}>
                    Recent quotation available
                  </Text>
                  <Text style={styles.linkedQuotationCode}>
                    {linkedQuotation.quotationNumber || 'Draft quotation'}
                  </Text>
                  <Text style={styles.linkedQuotationMeta} numberOfLines={1}>
                    {linkedQuotation.vehicleLabel} · {linkedQuotation.serviceType}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.useQuotationButton}
                  onPress={handleApplyQuotation}
                >
                  <Text style={styles.useQuotationButtonText}>Prefill</Text>
                </TouchableOpacity>
              </View>
              {quotationApplied ? (
                <Text style={styles.appliedHintText}>
                  Quotation details applied.
                </Text>
              ) : null}
            </View>
          ) : null}

          {/* VEHICLE CARD */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardIconBox}>
                <Ionicons name="car-sport-outline" size={17} color="#0056A2" />
              </View>
              <Text style={styles.cardTitle}>Customer vehicle</Text>
            </View>
            <View style={styles.divider} />

            <Text style={styles.fieldLabel}>Lookup by registration or VIN</Text>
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

            <Text style={[styles.fieldLabel, { marginTop: 12 }]}>Vehicle *</Text>
            <TouchableOpacity
              style={styles.selectorBox}
              onPress={() =>
                setOpenDropdown((p) => (p === 'vehicle' ? null : 'vehicle'))
              }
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
                    : 'Select customer vehicle')}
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
                  vehicles.map((rec, idx) => (
                    <TouchableOpacity
                      key={rec.id}
                      style={[
                        styles.dropdownOption,
                        idx < vehicles.length - 1
                          ? styles.dropdownOptionBorder
                          : null,
                        rec.id === vehicleId ? styles.dropdownOptionSelected : null,
                      ]}
                      onPress={() => handleSelectVehicle(rec)}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.dropdownOptionText}>
                          {formatVehicleLabel(rec)}
                        </Text>
                        <Text style={styles.dropdownOptionSubtext}>
                          Owner: {rec.owner}
                        </Text>
                      </View>
                      {rec.id === vehicleId ? (
                        <Ionicons name="checkmark" size={17} color="#0056A2" />
                      ) : null}
                    </TouchableOpacity>
                  ))
                )}
              </View>
            ) : null}

            {/* Optional link to existing service record */}
            {vehicleId ? (
              <View style={{ marginTop: 12 }}>
                <Text style={styles.fieldLabel}>
                  Link existing service record (optional)
                </Text>
                <TouchableOpacity
                  style={styles.selectorBox}
                  onPress={() =>
                    setOpenDropdown((p) =>
                      p === 'serviceRecord' ? null : 'serviceRecord'
                    )
                  }
                >
                  <Text
                    style={[
                      styles.selectorText,
                      !serviceRecordId ? { color: '#64748b' } : null,
                    ]}
                    numberOfLines={1}
                  >
                    {loadingServices
                      ? 'Loading service history...'
                      : serviceRecordId
                      ? `Linked: ${
                          vehicleServices.find((s) => s._id === serviceRecordId)
                            ?.serviceType || serviceRecordId
                        }`
                      : vehicleServices.length > 0
                      ? 'Optional — choose a service record to prefill'
                      : 'No prior service records on this vehicle'}
                  </Text>
                  <Ionicons
                    name={
                      openDropdown === 'serviceRecord'
                        ? 'chevron-up'
                        : 'chevron-down'
                    }
                    size={18}
                    color="#64748b"
                  />
                </TouchableOpacity>
                {openDropdown === 'serviceRecord' && vehicleServices.length > 0 ? (
                  <View style={styles.dropdownMenu}>
                    <TouchableOpacity
                      style={[styles.dropdownOption, styles.dropdownOptionBorder]}
                      onPress={() => {
                        setServiceRecordId('');
                        setOpenDropdown(null);
                      }}
                    >
                      <Text style={styles.dropdownOptionSubtext}>
                        None (enter service details below)
                      </Text>
                    </TouchableOpacity>
                    {vehicleServices.slice(0, 6).map((srv, idx) => (
                      <TouchableOpacity
                        key={srv._id}
                        style={[
                          styles.dropdownOption,
                          idx < Math.min(vehicleServices.length, 6) - 1
                            ? styles.dropdownOptionBorder
                            : null,
                          srv._id === serviceRecordId
                            ? styles.dropdownOptionSelected
                            : null,
                        ]}
                        onPress={() => handleLinkServiceRecord(srv)}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={styles.dropdownOptionText}>
                            {srv.serviceType}
                          </Text>
                          <Text style={styles.dropdownOptionSubtext}>
                            {formatShortDate(srv.serviceDate)} ·{' '}
                            {(srv.mileage || 0).toLocaleString()} km
                          </Text>
                        </View>
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>

          {/* STRUCTURED SERVICE DETAILS CARD */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardIconBox}>
                <Ionicons name="construct-outline" size={17} color="#0056A2" />
              </View>
              <Text style={styles.cardTitle}>Service details</Text>
            </View>
            <View style={styles.divider} />

            <View style={styles.twoColRow}>
              <View style={styles.halfCol}>
                <DateField
                  label="Service date *"
                  value={serviceDate}
                  onChange={setServiceDate}
                />
              </View>
              <View style={styles.halfCol}>
                <DateField
                  label="Due date"
                  value={dueDate}
                  onChange={setDueDate}
                />
              </View>
            </View>

            <View style={{ marginTop: 12 }}>
              <Text style={styles.fieldLabel}>Service type *</Text>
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

            <View style={[styles.twoColRow, { marginTop: 12 }]}>
              <View style={styles.halfCol}>
                <Text style={styles.fieldLabel}>Odometer (km) *</Text>
                <TextInput
                  style={styles.textInput}
                  value={odometer}
                  onChangeText={setOdometer}
                  keyboardType="numeric"
                  placeholder="e.g. 54200"
                  placeholderTextColor="#94a3b8"
                />
              </View>
              <View style={styles.halfCol}>
                <Text style={styles.fieldLabel}>Technician</Text>
                <TextInput
                  style={styles.textInput}
                  value={technician}
                  onChangeText={setTechnician}
                  placeholder="Technician name"
                  placeholderTextColor="#94a3b8"
                />
              </View>
            </View>

            <View style={{ marginTop: 12 }}>
              <Text style={styles.fieldLabel}>Work performed *</Text>
              <TextInput
                style={styles.notesInput}
                value={workPerformed}
                onChangeText={setWorkPerformed}
                multiline
                textAlignVertical="top"
                placeholder="Describe completed work for the service record & invoice"
                placeholderTextColor="#94a3b8"
              />
            </View>

            <View style={{ marginTop: 12 }}>
              <Text style={styles.fieldLabel}>
                Parts replaced (comma-separated, optional)
              </Text>
              <TextInput
                style={styles.textInput}
                value={partsReplaced}
                onChangeText={setPartsReplaced}
                placeholder="e.g. Oil filter, Engine oil 5W-30"
                placeholderTextColor="#94a3b8"
              />
            </View>
          </View>

          {/* ACTIONS */}
          <View style={styles.actionsSection}>
            <TouchableOpacity
              style={styles.continueButton}
              onPress={handleContinue}
              activeOpacity={0.85}
            >
              <Text style={styles.continueButtonText}>
                Continue to Charges &amp; Issue Invoice
              </Text>
              <Ionicons name="arrow-forward" size={16} color="#ffffff" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.saveDraftButton}
              onPress={() => {
                setDraftSaved(true);
                onSaveDraftPress?.(buildPayload());
              }}
              activeOpacity={0.8}
            >
              <Ionicons name="bookmark-outline" size={16} color="#0056A2" />
              <Text style={styles.saveDraftButtonText}>Save draft</Text>
            </TouchableOpacity>

            {draftSaved ? (
              <Text style={styles.draftHintText}>Draft saved locally.</Text>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* BOTTOM NAV */}
      <View style={styles.bottomTabBar}>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onGaragePress?.()}
        >
          <Ionicons name="construct-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Garage</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onVehiclesPress?.()}
        >
          <Ionicons name="car-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Vehicles</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onJobsPress?.()}
        >
          <Ionicons name="clipboard-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Jobs</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onBillingPress?.()}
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
  pageIntro: { gap: 3 },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0056A2',
    letterSpacing: 0.7,
  },
  pageTitle: { fontSize: 22, fontWeight: '800', color: '#0f172a' },
  stepSection: { gap: 6 },
  stepLabel: { fontSize: 12.5, fontWeight: '700', color: '#475569' },
  stepProgressRow: { flexDirection: 'row', gap: 8 },
  stepSegment: { flex: 1, height: 5, borderRadius: 999 },
  stepSegmentActive: { backgroundColor: '#0056A2' },
  stepSegmentInactive: { backgroundColor: '#cbd5e1' },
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
  linkedQuotationCard: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 14,
    padding: 13,
    gap: 6,
  },
  linkedQuotationTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  linkedQuotationLabel: { fontSize: 11, fontWeight: '700', color: '#0056A2' },
  linkedQuotationCode: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  linkedQuotationMeta: { fontSize: 12, color: '#475569' },
  useQuotationButton: {
    backgroundColor: '#0056A2',
    borderRadius: 9,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  useQuotationButtonText: { color: '#ffffff', fontSize: 12.5, fontWeight: '700' },
  appliedHintText: { fontSize: 12, color: '#15803d', fontWeight: '600' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 15,
  },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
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
  disabledBtn: { opacity: 0.6 },
  errorText: { fontSize: 12, color: '#dc2626', marginTop: 4 },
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
  dropdownOptionBorder: { borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  dropdownOptionSelected: { backgroundColor: '#eff6ff' },
  dropdownOptionText: { fontSize: 13.5, color: '#0f172a', fontWeight: '600' },
  dropdownOptionSubtext: { fontSize: 11.5, color: '#64748b', marginTop: 1 },
  emptyDropdownText: {
    padding: 12,
    fontSize: 12.5,
    color: '#64748b',
    textAlign: 'center',
  },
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
    minHeight: 74,
    fontSize: 13,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
  },
  actionsSection: { gap: 9 },
  continueButton: {
    backgroundColor: '#0056A2',
    borderRadius: 12,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  continueButtonText: { color: '#ffffff', fontSize: 14, fontWeight: '700' },
  saveDraftButton: {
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
  saveDraftButtonText: { color: '#0056A2', fontSize: 13.5, fontWeight: '700' },
  draftHintText: {
    fontSize: 12,
    color: '#15803d',
    fontWeight: '600',
    textAlign: 'center',
  },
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

export default GenerateInvoiceStep1Screen;
