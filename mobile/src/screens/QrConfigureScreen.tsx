import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { VehicleItem } from './VehiclesScreen';
import { vehiclesService } from '../services/vehicles.service';
import { sharingService } from '../services/sharing.service';
import { ApiError } from '../types/api.types';
import {
  ShareLinkCreateResult,
  vehicleToVehicleItem,
} from '../types/domain.types';
import {
  buildCreateShareLinkPayload,
  createSingleFlightShareSubmitter,
  parseRecordScopeSelection,
  SHARE_EXPIRY_OPTIONS,
  SHARE_PURPOSE_OPTIONS,
} from '../utils/sharing';
import { InlineNotice, NotificationBellButton } from '../components/ui';

export type QrConfigData = {
  vehicleId: string;
  purpose: string;
  vehicle: string;
  selectedRecords: string;
  expiresIn: string;
  maxScans: string;
  requireViewerName: boolean;
  requireOtp: boolean;
};

export interface QrConfigureScreenProps {
  selectedVehicle?: VehicleItem | null;
  vehicles?: VehicleItem[];
  unreadNotificationsCount?: number;
  initialDraft?: QrConfigData | null;
  onVehiclesLoaded?: (vehicles: VehicleItem[]) => void;
  onBackPress?: (currentDraft: QrConfigData) => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onContinuePress?: (
    data: QrConfigData,
    created: ShareLinkCreateResult
  ) => void;
  onSaveDraftPress?: (draft: QrConfigData) => void;
  onHomePress?: () => void;
  onVehiclesPress?: () => void;
  onSharingPress?: () => void;
  onHealthPress?: () => void;
}

type ValidationErrors = Partial<
  Record<
    'purpose' | 'vehicleId' | 'selectedRecords' | 'expiresIn' | 'maxScans',
    string
  >
>;

const RECORD_SCOPE_OPTIONS: string[] = [
  'Service history & verified documents',
  'Service history only',
  'Verified documents only',
  'Full read-only passport',
];

function formatOwnerVehicleLabel(vehicle: VehicleItem): string {
  return `${vehicle.registration} · ${vehicle.name}`;
}

function isPositiveInteger(raw: string): boolean {
  return /^[1-9]\d*$/.test(raw.trim());
}

export const QrConfigureScreen: React.FC<QrConfigureScreenProps> = ({
  selectedVehicle,
  vehicles = [],
  unreadNotificationsCount = 0,
  initialDraft,
  onVehiclesLoaded,
  onBackPress,
  onNotificationsPress,
  onMenuPress,
  onContinuePress,
  onSaveDraftPress,
  onHomePress,
  onVehiclesPress,
  onSharingPress,
  onHealthPress,
}) => {
  const [ownerVehicles, setOwnerVehicles] = useState<VehicleItem[]>(vehicles);
  const [loadingVehicles, setLoadingVehicles] = useState<boolean>(
    vehicles.length === 0
  );
  const [vehiclesError, setVehiclesError] = useState<string | null>(null);

  const initialVehObj =
    (initialDraft?.vehicleId
      ? vehicles.find((v) => v.id === initialDraft.vehicleId)
      : undefined) ||
    selectedVehicle ||
    vehicles[0] ||
    null;

  const [vehicleId, setVehicleId] = useState<string>(
    initialDraft?.vehicleId || initialVehObj?.id || ''
  );
  const [vehicle, setVehicle] = useState<string>(
    initialDraft?.vehicle ||
      (initialVehObj ? formatOwnerVehicleLabel(initialVehObj) : '')
  );
  const [purpose, setPurpose] = useState<string>(
    initialDraft?.purpose ?? SHARE_PURPOSE_OPTIONS[0]
  );
  const [selectedRecords, setSelectedRecords] = useState<string>(
    initialDraft?.selectedRecords &&
      RECORD_SCOPE_OPTIONS.includes(initialDraft.selectedRecords)
      ? initialDraft.selectedRecords
      : RECORD_SCOPE_OPTIONS[0]
  );
  const [expiresIn, setExpiresIn] = useState<string>(
    initialDraft?.expiresIn ?? '48 hours'
  );
  const [maxScans, setMaxScans] = useState<string>(
    initialDraft?.maxScans ?? '10'
  );

  const [openDropdown, setOpenDropdown] = useState<
    'purpose' | 'vehicle' | 'records' | 'expiry' | null
  >(null);
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [draftSaved, setDraftSaved] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [timedOutWarning, setTimedOutWarning] = useState<string | null>(null);
  const submitterRef = useRef(
    createSingleFlightShareSubmitter<ShareLinkCreateResult>()
  );

  const loadVehicles = useCallback(async () => {
    setLoadingVehicles(true);
    setVehiclesError(null);
    try {
      const apiVehicles = await vehiclesService.getVehicles();
      const mapped = apiVehicles.map(vehicleToVehicleItem);
      setOwnerVehicles(mapped);
      onVehiclesLoaded?.(mapped);
      if (!vehicleId && mapped.length > 0) {
        const chosen =
          (selectedVehicle
            ? mapped.find((v) => v.id === selectedVehicle.id)
            : undefined) || mapped[0];
        setVehicleId(chosen.id);
        setVehicle(formatOwnerVehicleLabel(chosen));
      }
    } catch (err) {
      setVehiclesError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load your registered vehicles.'
      );
    } finally {
      setLoadingVehicles(false);
    }
  }, [onVehiclesLoaded, selectedVehicle, vehicleId]);

  useEffect(() => {
    if (vehicles.length > 0) {
      setOwnerVehicles(vehicles);
      setLoadingVehicles(false);
      if (!vehicleId) {
        const chosen = selectedVehicle || vehicles[0];
        setVehicleId(chosen.id);
        setVehicle(formatOwnerVehicleLabel(chosen));
      }
    } else {
      loadVehicles();
    }
  }, [vehicles, selectedVehicle, vehicleId, loadVehicles]);

  const validMaxScans = isPositiveInteger(maxScans) ? maxScans.trim() : null;

  const clearFieldError = (field: keyof ValidationErrors) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const buildPayload = (): QrConfigData => ({
    vehicleId: vehicleId.trim(),
    purpose: purpose.trim(),
    vehicle: vehicle.trim(),
    selectedRecords: selectedRecords.trim(),
    expiresIn: expiresIn.trim(),
    maxScans: maxScans.trim(),
    requireViewerName: false,
    requireOtp: false,
  });

  const validateForm = (): boolean => {
    const nextErrors: ValidationErrors = {};

    if (!purpose.trim()) {
      nextErrors.purpose = 'Please select a QR purpose.';
    }
    if (!vehicleId.trim()) {
      nextErrors.vehicleId = 'Please select one of your registered vehicles.';
    }
    if (!selectedRecords.trim()) {
      nextErrors.selectedRecords = 'Please select a record scope.';
    }
    if (!expiresIn.trim()) {
      nextErrors.expiresIn = 'Please select an expiry duration.';
    }
    if (!maxScans.trim()) {
      nextErrors.maxScans = 'Maximum scans is required.';
    } else if (!isPositiveInteger(maxScans)) {
      nextErrors.maxScans = 'Enter a positive whole number (e.g. 10).';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleGenerateQr = async () => {
    setOpenDropdown(null);
    if (submitting || submitterRef.current.isInFlight()) return;
    if (!validateForm()) return;

    const configPayload = buildPayload();
    setSubmitting(true);
    setSubmitError(null);
    setTimedOutWarning(null);

    const { permissionLevel, allowedSections } = parseRecordScopeSelection(
      configPayload.selectedRecords
    );
    const parsedMaxScans = Number(configPayload.maxScans);

    const requestPayload = buildCreateShareLinkPayload({
      vehicleId: configPayload.vehicleId,
      purpose: configPayload.purpose || 'QR Vehicle Verification',
      permissionLevel,
      allowedSections,
      expiresIn: configPayload.expiresIn,
      maxViews:
        Number.isFinite(parsedMaxScans) && parsedMaxScans >= 1
          ? parsedMaxScans
          : undefined,
    });

    const outcome = await submitterRef.current.submit(() =>
      sharingService.createShareLink(requestPayload)
    );

    setSubmitting(false);

    if (outcome.status === 'skipped_in_flight') return;

    if (outcome.status === 'timeout_ambiguous') {
      setTimedOutWarning(
        outcome.errorMessage ||
          'Request timed out — check Secure Sharing Hub before generating another QR.'
      );
      return;
    }

    if (outcome.status === 'error' || !outcome.data) {
      setSubmitError(
        outcome.errorMessage ||
          'Unable to generate QR share link right now. Please try again.'
      );
      return;
    }

    onContinuePress?.(configPayload, outcome.data);
  };

  const handleSaveDraft = () => {
    setOpenDropdown(null);
    setDraftSaved(true);
    onSaveDraftPress?.(buildPayload());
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
          <NotificationBellButton
            unreadCount={unreadNotificationsCount}
            onPress={() => onNotificationsPress?.()}
          />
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
        style={styles.flexOne}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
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
            accessibilityLabel="Back to Secure Sharing Hub"
          >
            <Ionicons name="chevron-back" size={18} color="#0056A2" />
            <Text style={styles.backButtonText}>Back</Text>
          </TouchableOpacity>

          <View style={styles.pageIntro}>
            <Text style={styles.eyebrow}>BR-5 · QR SHARING</Text>
            <Text style={styles.pageTitle}>Configure QR access</Text>
            <Text style={styles.pageSubtitle}>
              Create a protected QR code for temporary read-only access to
              selected vehicle records.
            </Text>
          </View>

          {vehiclesError ? (
            <InlineNotice
              tone="error"
              message={vehiclesError}
              actionLabel="Retry"
              onAction={loadVehicles}
            />
          ) : null}

          {/* QR PURPOSE CARD */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardIconBox}>
                <Ionicons name="qr-code-outline" size={17} color="#0056A2" />
              </View>
              <Text style={styles.cardTitle}>QR purpose</Text>
            </View>

            <View style={styles.divider} />

            <Text style={styles.fieldLabel}>PURPOSE</Text>
            <TouchableOpacity
              style={[
                styles.selectorBox,
                errors.purpose ? styles.inputErrorBorder : null,
              ]}
              onPress={() =>
                setOpenDropdown((prev) =>
                  prev === 'purpose' ? null : 'purpose'
                )
              }
              activeOpacity={0.8}
              accessibilityLabel="Select QR purpose"
            >
              <Text style={styles.selectorText} numberOfLines={1}>
                {purpose}
              </Text>
              <Ionicons
                name={
                  openDropdown === 'purpose' ? 'chevron-up' : 'chevron-down'
                }
                size={18}
                color="#64748b"
              />
            </TouchableOpacity>
            {errors.purpose ? (
              <Text style={styles.errorText}>{errors.purpose}</Text>
            ) : null}

            {openDropdown === 'purpose' ? (
              <View style={styles.dropdownMenu}>
                {SHARE_PURPOSE_OPTIONS.map((option, idx) => {
                  const isSelected = option === purpose;
                  return (
                    <TouchableOpacity
                      key={option}
                      style={[
                        styles.dropdownOption,
                        idx < SHARE_PURPOSE_OPTIONS.length - 1
                          ? styles.dropdownOptionBorder
                          : null,
                        isSelected ? styles.dropdownOptionSelected : null,
                      ]}
                      onPress={() => {
                        setPurpose(option);
                        setOpenDropdown(null);
                        setDraftSaved(false);
                        clearFieldError('purpose');
                      }}
                      activeOpacity={0.75}
                    >
                      <Text
                        style={[
                          styles.dropdownOptionText,
                          isSelected
                            ? styles.dropdownOptionTextSelected
                            : null,
                        ]}
                      >
                        {option}
                      </Text>
                      {isSelected ? (
                        <Ionicons name="checkmark" size={17} color="#0056A2" />
                      ) : null}
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : null}
          </View>

          {/* VEHICLE & RECORDS CARD */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardIconBox}>
                <Ionicons name="car-sport-outline" size={17} color="#0056A2" />
              </View>
              <Text style={styles.cardTitle}>Vehicle &amp; records</Text>
            </View>

            <View style={styles.divider} />

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>VEHICLE</Text>
              {loadingVehicles ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator size="small" color="#0056A2" />
                  <Text style={styles.loadingText}>Loading your vehicles...</Text>
                </View>
              ) : ownerVehicles.length === 0 ? (
                <InlineNotice
                  tone="warning"
                  message="No vehicles found. Register a vehicle before generating a QR code."
                />
              ) : (
                <>
                  <TouchableOpacity
                    style={[
                      styles.selectorBox,
                      errors.vehicleId ? styles.inputErrorBorder : null,
                    ]}
                    onPress={() =>
                      setOpenDropdown((prev) =>
                        prev === 'vehicle' ? null : 'vehicle'
                      )
                    }
                    activeOpacity={0.8}
                    accessibilityLabel="Select vehicle"
                  >
                    <Text style={styles.selectorText} numberOfLines={1}>
                      {vehicle || 'Select a vehicle'}
                    </Text>
                    <Ionicons
                      name={
                        openDropdown === 'vehicle'
                          ? 'chevron-up'
                          : 'chevron-down'
                      }
                      size={18}
                      color="#64748b"
                    />
                  </TouchableOpacity>
                  {openDropdown === 'vehicle' ? (
                    <View style={styles.dropdownMenu}>
                      {ownerVehicles.map((item, idx) => {
                        const optionLabel = formatOwnerVehicleLabel(item);
                        const isSelected = item.id === vehicleId;
                        return (
                          <TouchableOpacity
                            key={item.id}
                            style={[
                              styles.dropdownOption,
                              idx < ownerVehicles.length - 1
                                ? styles.dropdownOptionBorder
                                : null,
                              isSelected ? styles.dropdownOptionSelected : null,
                            ]}
                            onPress={() => {
                              setVehicleId(item.id);
                              setVehicle(optionLabel);
                              setOpenDropdown(null);
                              setDraftSaved(false);
                              clearFieldError('vehicleId');
                            }}
                            activeOpacity={0.75}
                          >
                            <Text
                              style={[
                                styles.dropdownOptionText,
                                isSelected
                                  ? styles.dropdownOptionTextSelected
                                  : null,
                              ]}
                            >
                              {optionLabel}
                            </Text>
                            {isSelected ? (
                              <Ionicons
                                name="checkmark"
                                size={17}
                                color="#0056A2"
                              />
                            ) : null}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  ) : null}
                </>
              )}
              {errors.vehicleId ? (
                <Text style={styles.errorText}>{errors.vehicleId}</Text>
              ) : null}
            </View>

            <View style={styles.fieldGroupLast}>
              <Text style={styles.fieldLabel}>RECORD SCOPE</Text>
              <TouchableOpacity
                style={[
                  styles.selectorBox,
                  errors.selectedRecords ? styles.inputErrorBorder : null,
                ]}
                onPress={() =>
                  setOpenDropdown((prev) =>
                    prev === 'records' ? null : 'records'
                  )
                }
                activeOpacity={0.8}
                accessibilityLabel="Select record scope"
              >
                <Text style={styles.selectorText}>{selectedRecords}</Text>
                <Ionicons
                  name={
                    openDropdown === 'records' ? 'chevron-up' : 'chevron-down'
                  }
                  size={18}
                  color="#64748b"
                />
              </TouchableOpacity>
              {errors.selectedRecords ? (
                <Text style={styles.errorText}>{errors.selectedRecords}</Text>
              ) : null}

              {openDropdown === 'records' ? (
                <View style={styles.dropdownMenu}>
                  {RECORD_SCOPE_OPTIONS.map((option, idx) => {
                    const isSelected = option === selectedRecords;
                    return (
                      <TouchableOpacity
                        key={option}
                        style={[
                          styles.dropdownOption,
                          idx < RECORD_SCOPE_OPTIONS.length - 1
                            ? styles.dropdownOptionBorder
                            : null,
                          isSelected ? styles.dropdownOptionSelected : null,
                        ]}
                        onPress={() => {
                          setSelectedRecords(option);
                          setOpenDropdown(null);
                          setDraftSaved(false);
                          clearFieldError('selectedRecords');
                        }}
                        activeOpacity={0.75}
                      >
                        <Text
                          style={[
                            styles.dropdownOptionText,
                            isSelected
                              ? styles.dropdownOptionTextSelected
                              : null,
                          ]}
                        >
                          {option}
                        </Text>
                        {isSelected ? (
                          <Ionicons name="checkmark" size={17} color="#0056A2" />
                        ) : null}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : null}
            </View>
          </View>

          {/* ACCESS DURATION CARD */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardIconBox}>
                <Ionicons name="time-outline" size={17} color="#0056A2" />
              </View>
              <Text style={styles.cardTitle}>Access duration</Text>
            </View>

            <View style={styles.divider} />

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>EXPIRES IN</Text>
              <TouchableOpacity
                style={[
                  styles.selectorBox,
                  errors.expiresIn ? styles.inputErrorBorder : null,
                ]}
                onPress={() =>
                  setOpenDropdown((prev) =>
                    prev === 'expiry' ? null : 'expiry'
                  )
                }
                activeOpacity={0.8}
                accessibilityLabel="Select expiry duration"
              >
                <Text style={styles.selectorText}>{expiresIn}</Text>
                <Ionicons
                  name={
                    openDropdown === 'expiry' ? 'chevron-up' : 'chevron-down'
                  }
                  size={18}
                  color="#64748b"
                />
              </TouchableOpacity>
              {errors.expiresIn ? (
                <Text style={styles.errorText}>{errors.expiresIn}</Text>
              ) : null}

              {openDropdown === 'expiry' ? (
                <View style={styles.dropdownMenu}>
                  {SHARE_EXPIRY_OPTIONS.map((option, idx) => {
                    const isSelected = option === expiresIn;
                    return (
                      <TouchableOpacity
                        key={option}
                        style={[
                          styles.dropdownOption,
                          idx < SHARE_EXPIRY_OPTIONS.length - 1
                            ? styles.dropdownOptionBorder
                            : null,
                          isSelected ? styles.dropdownOptionSelected : null,
                        ]}
                        onPress={() => {
                          setExpiresIn(option);
                          setOpenDropdown(null);
                          setDraftSaved(false);
                          clearFieldError('expiresIn');
                        }}
                        activeOpacity={0.75}
                      >
                        <Text
                          style={[
                            styles.dropdownOptionText,
                            isSelected
                              ? styles.dropdownOptionTextSelected
                              : null,
                          ]}
                        >
                          {option}
                        </Text>
                        {isSelected ? (
                          <Ionicons name="checkmark" size={17} color="#0056A2" />
                        ) : null}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : null}
            </View>

            <View style={styles.fieldGroupLast}>
              <Text style={styles.fieldLabel}>MAXIMUM SCANS</Text>
              <View
                style={[
                  styles.inputBox,
                  errors.maxScans ? styles.inputErrorBorder : null,
                ]}
              >
                <Ionicons
                  name="scan-outline"
                  size={16}
                  color="#64748b"
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.textInput}
                  value={maxScans}
                  onChangeText={(text) => {
                    setMaxScans(text);
                    setDraftSaved(false);
                    if (text.trim() && !isPositiveInteger(text)) {
                      setErrors((prev) => ({
                        ...prev,
                        maxScans: 'Enter a positive whole number (e.g. 10).',
                      }));
                    } else {
                      clearFieldError('maxScans');
                    }
                  }}
                  keyboardType="number-pad"
                  placeholder="10"
                  placeholderTextColor="#94a3b8"
                  accessibilityLabel="Maximum scans"
                />
              </View>
              {errors.maxScans ? (
                <Text style={styles.errorText}>{errors.maxScans}</Text>
              ) : (
                <Text style={styles.helperText}>
                  QR automatically locks when this scan limit is reached.
                </Text>
              )}
            </View>
          </View>

          {/* SUMMARY CARD */}
          <View style={styles.summaryCard}>
            <View style={styles.cardHeaderSpread}>
              <Text style={styles.cardTitle}>QR access summary</Text>
              <View style={styles.protectedBadge}>
                <Ionicons name="shield-checkmark" size={12} color="#15803d" />
                <Text style={styles.protectedBadgeText}>Server-enforced</Text>
              </View>
            </View>

            <View style={styles.summaryDivider} />

            <View style={styles.summaryList}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Purpose:</Text>
                <Text style={styles.summaryValue}>{purpose || '—'}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Vehicle:</Text>
                <Text style={styles.summaryValue}>{vehicle || '—'}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Scope:</Text>
                <Text style={styles.summaryValue}>{selectedRecords}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Expires:</Text>
                <Text style={styles.summaryValue}>{expiresIn || '—'}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Max views:</Text>
                <Text style={styles.summaryValue}>
                  {validMaxScans ? `${validMaxScans} maximum` : '—'}
                </Text>
              </View>
            </View>
          </View>

          {timedOutWarning ? (
            <InlineNotice
              tone="warning"
              message={timedOutWarning}
              actionLabel="Check Sharing Hub"
              onAction={() => onSharingPress?.()}
            />
          ) : null}

          {submitError ? (
            <InlineNotice
              tone="error"
              message={submitError}
              onDismiss={() => setSubmitError(null)}
            />
          ) : null}

          {/* ACTIONS */}
          <View style={styles.actionsSection}>
            <TouchableOpacity
              style={[
                styles.continueButton,
                ownerVehicles.length === 0 || submitting
                  ? styles.disabledButton
                  : null,
              ]}
              onPress={handleGenerateQr}
              disabled={ownerVehicles.length === 0 || submitting}
              activeOpacity={0.85}
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Ionicons name="qr-code-outline" size={17} color="#ffffff" />
              )}
              <Text style={styles.continueButtonText}>
                {submitting ? 'Generating QR...' : 'Generate QR'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.saveDraftButton}
              onPress={handleSaveDraft}
              activeOpacity={0.8}
            >
              <Ionicons name="bookmark-outline" size={16} color="#0056A2" />
              <Text style={styles.saveDraftButtonText}>Save draft</Text>
            </TouchableOpacity>

            {draftSaved ? (
              <InlineNotice
                tone="success"
                message="QR draft saved for this session."
              />
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* BOTTOM NAV */}
      <View style={styles.bottomTabBar}>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onHomePress?.()}
          activeOpacity={0.7}
          accessibilityLabel="Home"
        >
          <Ionicons name="home-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Home</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onVehiclesPress?.()}
          activeOpacity={0.7}
          accessibilityLabel="Vehicles"
        >
          <Ionicons name="car-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Vehicles</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onSharingPress?.()}
          activeOpacity={0.7}
          accessibilityLabel="Sharing"
        >
          <Ionicons name="share-social" size={20} color="#0056A2" />
          <Text style={[styles.tabLabel, styles.tabLabelActive]}>Sharing</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onHealthPress?.()}
          activeOpacity={0.7}
          accessibilityLabel="Health"
        >
          <Ionicons name="pulse-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Health</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  flexOne: {
    flex: 1,
  },
  headerBar: {
    height: 58,
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  headerLogo: {
    height: 36,
    width: 152,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerIconButton: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 24,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 2,
    paddingVertical: 4,
    paddingRight: 8,
    marginBottom: 10,
  },
  backButtonText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0056A2',
  },
  pageIntro: {
    marginBottom: 14,
  },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: '#0056A2',
    marginBottom: 4,
  },
  pageTitle: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  pageSubtitle: {
    fontSize: 13.5,
    color: '#475569',
    lineHeight: 19,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 16,
    marginBottom: 14,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  cardHeaderSpread: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardIconBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#ebf5ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0f172a',
    flexShrink: 1,
  },
  divider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginVertical: 13,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  loadingText: {
    fontSize: 13,
    color: '#475569',
  },
  fieldGroup: {
    marginBottom: 13,
  },
  fieldGroupLast: {
    marginBottom: 0,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: '#475569',
    marginBottom: 6,
  },
  inputBox: {
    height: 46,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  inputIcon: {
    marginRight: 8,
  },
  textInput: {
    flex: 1,
    height: '100%',
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0f172a',
    padding: 0,
  },
  selectorBox: {
    minHeight: 46,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  selectorText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: '600',
    color: '#0f172a',
  },
  inputErrorBorder: {
    borderColor: '#dc2626',
    backgroundColor: '#fef2f2',
  },
  errorText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#dc2626',
    marginTop: 5,
  },
  helperText: {
    fontSize: 11.5,
    color: '#64748b',
    marginTop: 5,
  },
  dropdownMenu: {
    marginTop: 6,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    overflow: 'hidden',
  },
  dropdownOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: 12,
    gap: 8,
  },
  dropdownOptionBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  dropdownOptionSelected: {
    backgroundColor: '#eff6ff',
  },
  dropdownOptionText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: '#334155',
  },
  dropdownOptionTextSelected: {
    color: '#0056A2',
    fontWeight: '700',
  },
  summaryCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    padding: 15,
    marginBottom: 14,
  },
  protectedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  protectedBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#15803d',
  },
  summaryDivider: {
    height: 1,
    backgroundColor: '#e2e8f0',
    marginVertical: 11,
  },
  summaryList: {
    gap: 7,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  summaryLabel: {
    fontSize: 12.5,
    color: '#64748b',
    fontWeight: '500',
  },
  summaryValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
    textAlign: 'right',
    flex: 1,
  },
  actionsSection: {
    gap: 10,
  },
  continueButton: {
    backgroundColor: '#0056A2',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  disabledButton: {
    opacity: 0.5,
  },
  continueButtonText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#ffffff',
  },
  saveDraftButton: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  saveDraftButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0056A2',
  },
  bottomTabBar: {
    height: 60,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748b',
  },
  tabLabelActive: {
    color: '#0056A2',
    fontWeight: '700',
  },
});
