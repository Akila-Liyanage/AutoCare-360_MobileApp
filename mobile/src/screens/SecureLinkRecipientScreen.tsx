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
import { VehicleItem } from './VehiclesScreen';
import { vehiclesService } from '../services/vehicles.service';
import { ApiError } from '../types/api.types';
import { vehicleToVehicleItem } from '../types/domain.types';
import { InlineNotice, NotificationBellButton } from '../components/ui';

export type SecureLinkStep1Data = {
  vehicleId: string;
  recipientName: string;
  recipientEmail: string;
  vehicle: string;
  selectedRecords: string;
};

export interface SecureLinkRecipientScreenProps {
  selectedVehicle?: VehicleItem | null;
  vehicles?: VehicleItem[];
  unreadNotificationsCount?: number;
  initialDraft?: SecureLinkStep1Data | null;
  onVehiclesLoaded?: (vehicles: VehicleItem[]) => void;
  onBackPress?: (currentDraft: SecureLinkStep1Data) => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onContinuePress?: (data: SecureLinkStep1Data) => void;
  onSaveDraftPress?: (draft: SecureLinkStep1Data) => void;
  onHomePress?: () => void;
  onVehiclesPress?: () => void;
  onSharingPress?: () => void;
  onHealthPress?: () => void;
}

type ValidationErrors = Partial<
  Record<
    'recipientName' | 'recipientEmail' | 'vehicleId' | 'selectedRecords',
    string
  >
>;

const RECORD_SCOPE_OPTIONS: string[] = [
  'Service history & verified documents',
  'Service history only',
  'Verified documents only',
  'Full read-only passport',
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatOwnerVehicleLabel(vehicle: VehicleItem): string {
  return `${vehicle.registration} · ${vehicle.name}`;
}

export const SecureLinkRecipientScreen: React.FC<
  SecureLinkRecipientScreenProps
> = ({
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
  const [recipientName, setRecipientName] = useState<string>(
    initialDraft?.recipientName ?? ''
  );
  const [recipientEmail, setRecipientEmail] = useState<string>(
    initialDraft?.recipientEmail ?? ''
  );
  const [selectedRecords, setSelectedRecords] = useState<string>(
    initialDraft?.selectedRecords &&
      RECORD_SCOPE_OPTIONS.includes(initialDraft.selectedRecords)
      ? initialDraft.selectedRecords
      : RECORD_SCOPE_OPTIONS[0]
  );

  const [openDropdown, setOpenDropdown] = useState<
    'vehicle' | 'records' | null
  >(null);
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [draftSaved, setDraftSaved] = useState<boolean>(false);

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

  const clearFieldError = (field: keyof ValidationErrors) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const buildPayload = (): SecureLinkStep1Data => ({
    vehicleId: vehicleId.trim(),
    recipientName: recipientName.trim(),
    recipientEmail: recipientEmail.trim(),
    vehicle: vehicle.trim(),
    selectedRecords: selectedRecords.trim(),
  });

  const validateForm = (): boolean => {
    const nextErrors: ValidationErrors = {};

    if (!recipientName.trim()) {
      nextErrors.recipientName = 'Recipient name or organization is required.';
    }
    if (!recipientEmail.trim()) {
      nextErrors.recipientEmail = 'Recipient email address is required.';
    } else if (!EMAIL_REGEX.test(recipientEmail.trim())) {
      nextErrors.recipientEmail = 'Please enter a valid email address.';
    }
    if (!vehicleId.trim()) {
      nextErrors.vehicleId = 'Please select one of your registered vehicles.';
    }
    if (!selectedRecords.trim()) {
      nextErrors.selectedRecords = 'Please select a record scope.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleContinue = () => {
    setOpenDropdown(null);
    if (!validateForm()) return;
    onContinuePress?.(buildPayload());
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
            <Text style={styles.eyebrow}>BR-5 · SECURE LINK</Text>
            <Text style={styles.pageTitle}>Recipient &amp; records</Text>
            <View style={styles.vehicleSubtitleRow}>
              <Ionicons name="car-sport-outline" size={14} color="#0056A2" />
              <Text style={styles.vehicleSubtitleText} numberOfLines={1}>
                {vehicle || 'Select one of your registered vehicles'}
              </Text>
            </View>
          </View>

          <View style={styles.stepSection}>
            <Text style={styles.stepLabel}>
              Step 1 of 3 · Recipient &amp; records
            </Text>
            <View style={styles.stepProgressRow}>
              <View style={[styles.stepSegment, styles.stepSegmentActive]} />
              <View style={[styles.stepSegment, styles.stepSegmentInactive]} />
              <View style={[styles.stepSegment, styles.stepSegmentInactive]} />
            </View>
          </View>

          {vehiclesError ? (
            <InlineNotice
              tone="error"
              message={vehiclesError}
              actionLabel="Retry"
              onAction={loadVehicles}
            />
          ) : null}

          {/* RECIPIENT CARD */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardIconBox}>
                <Ionicons name="person-outline" size={17} color="#0056A2" />
              </View>
              <Text style={styles.cardTitle}>Recipient</Text>
            </View>

            <View style={styles.divider} />

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>NAME / ENTITY</Text>
              <View
                style={[
                  styles.inputBox,
                  errors.recipientName ? styles.inputErrorBorder : null,
                ]}
              >
                <Ionicons
                  name="business-outline"
                  size={16}
                  color="#64748b"
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.textInput}
                  value={recipientName}
                  onChangeText={(text) => {
                    setRecipientName(text);
                    setDraftSaved(false);
                    clearFieldError('recipientName');
                  }}
                  placeholder="Enter recipient name or organization"
                  placeholderTextColor="#94a3b8"
                  accessibilityLabel="Recipient name or entity"
                />
              </View>
              {errors.recipientName ? (
                <Text style={styles.errorText}>{errors.recipientName}</Text>
              ) : null}
            </View>

            <View style={styles.fieldGroupLast}>
              <Text style={styles.fieldLabel}>EMAIL</Text>
              <View
                style={[
                  styles.inputBox,
                  errors.recipientEmail ? styles.inputErrorBorder : null,
                ]}
              >
                <Ionicons
                  name="mail-outline"
                  size={16}
                  color="#64748b"
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.textInput}
                  value={recipientEmail}
                  onChangeText={(text) => {
                    setRecipientEmail(text);
                    setDraftSaved(false);
                    clearFieldError('recipientEmail');
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  placeholder="recipient@example.com"
                  placeholderTextColor="#94a3b8"
                  accessibilityLabel="Recipient email"
                />
              </View>
              {errors.recipientEmail ? (
                <Text style={styles.errorText}>{errors.recipientEmail}</Text>
              ) : null}
            </View>
          </View>

          {/* VEHICLE & RECORD SCOPE CARD */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardIconBox}>
                <Ionicons
                  name="shield-checkmark-outline"
                  size={17}
                  color="#0056A2"
                />
              </View>
              <Text style={styles.cardTitle}>Vehicle &amp; record scope</Text>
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
                  message="No vehicles found. Register a vehicle before creating a secure link."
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

          {/* ACTIONS */}
          <View style={styles.actionsSection}>
            <TouchableOpacity
              style={[
                styles.continueButton,
                ownerVehicles.length === 0 ? styles.disabledButton : null,
              ]}
              onPress={handleContinue}
              disabled={ownerVehicles.length === 0}
              activeOpacity={0.85}
            >
              <Text style={styles.continueButtonText}>
                Continue to protection
              </Text>
              <Ionicons name="arrow-forward" size={16} color="#ffffff" />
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
                message="Draft saved for this session."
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
  vehicleSubtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  vehicleSubtitleText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    flexShrink: 1,
  },
  stepSection: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 13,
    marginBottom: 16,
  },
  stepLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 9,
  },
  stepProgressRow: {
    flexDirection: 'row',
    gap: 6,
  },
  stepSegment: {
    flex: 1,
    height: 6,
    borderRadius: 999,
  },
  stepSegmentActive: {
    backgroundColor: '#0056A2',
  },
  stepSegmentInactive: {
    backgroundColor: '#dbeafe',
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
  actionsSection: {
    gap: 10,
    marginTop: 4,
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
