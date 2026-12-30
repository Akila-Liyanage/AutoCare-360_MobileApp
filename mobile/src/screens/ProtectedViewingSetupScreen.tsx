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
import {
  SHARE_EXPIRY_OPTIONS,
  SHARE_PURPOSE_OPTIONS,
} from '../utils/sharing';
import { InlineNotice, NotificationBellButton } from '../components/ui';

export type ProtectedViewingStep1Data = {
  vehicleId: string;
  vehicle: string;
  recipientName: string;
  recipientEmail: string;
  purpose: string;
  expiresIn: string;
  maxViews: string;
};

export interface ProtectedViewingSetupScreenProps {
  selectedVehicle?: VehicleItem | null;
  vehicles?: VehicleItem[];
  unreadNotificationsCount?: number;
  initialDraft?: ProtectedViewingStep1Data | null;
  onVehiclesLoaded?: (vehicles: VehicleItem[]) => void;
  onBackPress?: (currentDraft: ProtectedViewingStep1Data) => void;
  onContinuePress?: (data: ProtectedViewingStep1Data) => void;
  onSaveDraftPress?: (draft: ProtectedViewingStep1Data) => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onHomePress?: () => void;
  onVehiclesPress?: () => void;
  onSharingPress?: () => void;
  onHealthPress?: () => void;
}

type ValidationErrors = Partial<
  Record<
    | 'vehicleId'
    | 'recipientName'
    | 'recipientEmail'
    | 'purpose'
    | 'expiresIn'
    | 'maxViews',
    string
  >
>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatOwnerVehicleLabel(vehicle: VehicleItem): string {
  return `${vehicle.registration} · ${vehicle.name}`;
}

export const ProtectedViewingSetupScreen: React.FC<
  ProtectedViewingSetupScreenProps
> = ({
  selectedVehicle,
  vehicles = [],
  unreadNotificationsCount = 0,
  initialDraft,
  onVehiclesLoaded,
  onBackPress,
  onContinuePress,
  onSaveDraftPress,
  onNotificationsPress,
  onMenuPress,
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
  const [purpose, setPurpose] = useState<string>(
    initialDraft?.purpose ?? SHARE_PURPOSE_OPTIONS[0]
  );
  const [expiresIn, setExpiresIn] = useState<string>(
    initialDraft?.expiresIn ?? '48 hours'
  );
  const [maxViews, setMaxViews] = useState<string>(
    initialDraft?.maxViews ?? ''
  );

  const [vehicleDropdownOpen, setVehicleDropdownOpen] =
    useState<boolean>(false);
  const [purposeDropdownOpen, setPurposeDropdownOpen] =
    useState<boolean>(false);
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

  const buildPayload = (): ProtectedViewingStep1Data => ({
    vehicleId: vehicleId.trim(),
    vehicle: vehicle.trim(),
    recipientName: recipientName.trim(),
    recipientEmail: recipientEmail.trim(),
    purpose: purpose.trim(),
    expiresIn: expiresIn.trim(),
    maxViews: maxViews.trim(),
  });

  const validateForm = (): boolean => {
    const nextErrors: ValidationErrors = {};

    if (!vehicleId.trim()) {
      nextErrors.vehicleId = 'Please select one of your registered vehicles.';
    }
    if (!recipientName.trim()) {
      nextErrors.recipientName = 'Recipient name or organization is required.';
    }
    if (!recipientEmail.trim()) {
      nextErrors.recipientEmail = 'Recipient email address is required.';
    } else if (!EMAIL_REGEX.test(recipientEmail.trim())) {
      nextErrors.recipientEmail = 'Please enter a valid email address.';
    }
    if (!purpose.trim()) {
      nextErrors.purpose = 'Please select an access purpose.';
    }
    if (!expiresIn.trim()) {
      nextErrors.expiresIn = 'Please select an access duration.';
    }
    if (maxViews.trim() && !/^[1-9]\d*$/.test(maxViews.trim())) {
      nextErrors.maxViews = 'Enter a positive whole number or leave blank for unlimited.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleContinue = () => {
    setVehicleDropdownOpen(false);
    setPurposeDropdownOpen(false);
    if (!validateForm()) return;
    setDraftSaved(false);
    onContinuePress?.(buildPayload());
  };

  const handleSaveDraft = () => {
    setVehicleDropdownOpen(false);
    setPurposeDropdownOpen(false);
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
            accessibilityLabel="Back to Protected Data Sharing Overview"
          >
            <Ionicons name="chevron-back" size={18} color="#0056A2" />
            <Text style={styles.backButtonText}>Back</Text>
          </TouchableOpacity>

          <View style={styles.pageIntro}>
            <Text style={styles.eyebrow}>BR-7 · PROTECTED VIEWING</Text>
            <Text style={styles.pageTitle}>Protected viewing setup</Text>
            <Text style={styles.pageSubtitle}>
              Define who will receive protected access and how long it should
              remain available.
            </Text>
          </View>

          <View style={styles.stepSection}>
            <Text style={styles.stepLabel}>Step 1 of 3 · Viewing setup</Text>
            <View style={styles.stepProgressRow}>
              <View style={[styles.stepSegment, styles.stepSegmentActive]} />
              <View style={styles.stepSegment} />
              <View style={styles.stepSegment} />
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

          {/* VEHICLE CARD */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardIconBox}>
                <Ionicons name="car-outline" size={17} color="#0056A2" />
              </View>
              <Text style={styles.cardTitle}>Vehicle</Text>
            </View>

            <View style={styles.divider} />

            <Text style={styles.fieldLabel}>VEHICLE</Text>
            {loadingVehicles ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color="#0056A2" />
                <Text style={styles.loadingText}>Loading your vehicles...</Text>
              </View>
            ) : ownerVehicles.length === 0 ? (
              <InlineNotice
                tone="warning"
                message="No vehicles found in your account. Register a vehicle before creating protected access."
              />
            ) : (
              <>
                <TouchableOpacity
                  style={[
                    styles.dropdownTrigger,
                    errors.vehicleId ? styles.inputError : null,
                  ]}
                  onPress={() => {
                    setPurposeDropdownOpen(false);
                    setVehicleDropdownOpen((prev) => !prev);
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={styles.dropdownValue} numberOfLines={1}>
                    {vehicle || 'Select a vehicle'}
                  </Text>
                  <Ionicons
                    name={vehicleDropdownOpen ? 'chevron-up' : 'chevron-down'}
                    size={18}
                    color="#64748b"
                  />
                </TouchableOpacity>

                {vehicleDropdownOpen ? (
                  <View style={styles.dropdownMenu}>
                    {ownerVehicles.map((item, idx) => {
                      const label = formatOwnerVehicleLabel(item);
                      const isSelected = item.id === vehicleId;
                      return (
                        <TouchableOpacity
                          key={item.id}
                          style={[
                            styles.dropdownItem,
                            idx < ownerVehicles.length - 1
                              ? styles.dropdownItemBorder
                              : null,
                            isSelected ? styles.dropdownItemSelected : null,
                          ]}
                          onPress={() => {
                            setVehicleId(item.id);
                            setVehicle(label);
                            setVehicleDropdownOpen(false);
                            setDraftSaved(false);
                            clearFieldError('vehicleId');
                          }}
                          activeOpacity={0.75}
                        >
                          <Text
                            style={[
                              styles.dropdownItemText,
                              isSelected ? styles.dropdownItemTextSelected : null,
                            ]}
                          >
                            {label}
                          </Text>
                          {isSelected ? (
                            <Ionicons
                              name="checkmark-circle"
                              size={16}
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
              <TextInput
                style={[
                  styles.textInput,
                  errors.recipientName ? styles.inputError : null,
                ]}
                value={recipientName}
                onChangeText={(text) => {
                  setRecipientName(text);
                  setDraftSaved(false);
                  clearFieldError('recipientName');
                }}
                placeholder="Enter recipient name or organization"
                placeholderTextColor="#94a3b8"
                autoCapitalize="words"
              />
              {errors.recipientName ? (
                <Text style={styles.errorText}>{errors.recipientName}</Text>
              ) : null}
            </View>

            <View style={styles.fieldGroupLast}>
              <Text style={styles.fieldLabel}>EMAIL</Text>
              <TextInput
                style={[
                  styles.textInput,
                  errors.recipientEmail ? styles.inputError : null,
                ]}
                value={recipientEmail}
                onChangeText={(text) => {
                  setRecipientEmail(text);
                  setDraftSaved(false);
                  clearFieldError('recipientEmail');
                }}
                placeholder="recipient@example.com"
                placeholderTextColor="#94a3b8"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
              {errors.recipientEmail ? (
                <Text style={styles.errorText}>{errors.recipientEmail}</Text>
              ) : null}
            </View>
          </View>

          {/* ACCESS PURPOSE CARD */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardIconBox}>
                <Ionicons name="briefcase-outline" size={17} color="#0056A2" />
              </View>
              <Text style={styles.cardTitle}>Access purpose</Text>
            </View>

            <View style={styles.divider} />

            <Text style={styles.fieldLabel}>PURPOSE</Text>
            <TouchableOpacity
              style={[
                styles.dropdownTrigger,
                errors.purpose ? styles.inputError : null,
              ]}
              onPress={() => {
                setVehicleDropdownOpen(false);
                setPurposeDropdownOpen((prev) => !prev);
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.dropdownValue} numberOfLines={1}>
                {purpose || 'Select purpose'}
              </Text>
              <Ionicons
                name={purposeDropdownOpen ? 'chevron-up' : 'chevron-down'}
                size={18}
                color="#64748b"
              />
            </TouchableOpacity>

            {purposeDropdownOpen ? (
              <View style={styles.dropdownMenu}>
                {SHARE_PURPOSE_OPTIONS.map((option, idx) => {
                  const isSelected = option === purpose;
                  return (
                    <TouchableOpacity
                      key={option}
                      style={[
                        styles.dropdownItem,
                        idx < SHARE_PURPOSE_OPTIONS.length - 1
                          ? styles.dropdownItemBorder
                          : null,
                        isSelected ? styles.dropdownItemSelected : null,
                      ]}
                      onPress={() => {
                        setPurpose(option);
                        setPurposeDropdownOpen(false);
                        setDraftSaved(false);
                        clearFieldError('purpose');
                      }}
                      activeOpacity={0.75}
                    >
                      <Text
                        style={[
                          styles.dropdownItemText,
                          isSelected ? styles.dropdownItemTextSelected : null,
                        ]}
                      >
                        {option}
                      </Text>
                      {isSelected ? (
                        <Ionicons
                          name="checkmark-circle"
                          size={16}
                          color="#0056A2"
                        />
                      ) : null}
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : null}

            {errors.purpose ? (
              <Text style={styles.errorText}>{errors.purpose}</Text>
            ) : null}
          </View>

          {/* ACCESS DURATION & VIEW LIMIT CARD */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardIconBox}>
                <Ionicons name="time-outline" size={17} color="#0056A2" />
              </View>
              <Text style={styles.cardTitle}>Access duration &amp; limits</Text>
            </View>

            <View style={styles.divider} />

            <Text style={styles.fieldLabel}>EXPIRES IN</Text>
            <View style={styles.durationChipsGrid}>
              {SHARE_EXPIRY_OPTIONS.map((option) => {
                const isSelected = option === expiresIn;
                return (
                  <TouchableOpacity
                    key={option}
                    style={[
                      styles.durationChip,
                      isSelected ? styles.durationChipActive : null,
                    ]}
                    onPress={() => {
                      setExpiresIn(option);
                      setDraftSaved(false);
                      clearFieldError('expiresIn');
                    }}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name={isSelected ? 'checkmark-circle' : 'time-outline'}
                      size={15}
                      color={isSelected ? '#0056A2' : '#64748b'}
                    />
                    <Text
                      style={[
                        styles.durationChipText,
                        isSelected ? styles.durationChipTextActive : null,
                      ]}
                    >
                      {option}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {errors.expiresIn ? (
              <Text style={styles.errorText}>{errors.expiresIn}</Text>
            ) : null}

            <View style={[styles.fieldGroupLast, { marginTop: 14 }]}>
              <Text style={styles.fieldLabel}>MAXIMUM VIEWS (OPTIONAL)</Text>
              <TextInput
                style={[
                  styles.textInput,
                  errors.maxViews ? styles.inputError : null,
                ]}
                value={maxViews}
                onChangeText={(text) => {
                  setMaxViews(text.replace(/[^0-9]/g, ''));
                  setDraftSaved(false);
                  clearFieldError('maxViews');
                }}
                placeholder="Leave blank for unlimited views"
                placeholderTextColor="#94a3b8"
                keyboardType="number-pad"
              />
              {errors.maxViews ? (
                <Text style={styles.errorText}>{errors.maxViews}</Text>
              ) : null}
            </View>
          </View>

          {/* ACTIONS */}
          <View style={styles.actionsSection}>
            <TouchableOpacity
              style={[
                styles.primaryButton,
                ownerVehicles.length === 0 ? styles.disabledButton : null,
              ]}
              onPress={handleContinue}
              disabled={ownerVehicles.length === 0}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryButtonText}>
                Continue to data visibility
              </Text>
              <Ionicons name="arrow-forward" size={17} color="#ffffff" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={handleSaveDraft}
              activeOpacity={0.8}
            >
              <Ionicons name="bookmark-outline" size={16} color="#0056A2" />
              <Text style={styles.secondaryButtonText}>Save draft</Text>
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
    width: 142,
    height: 36,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerIconButton: {
    width: 44,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: {
    flex: 1,
    backgroundColor: '#f4f7fb',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 28,
    gap: 14,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 3,
    paddingVertical: 4,
    paddingRight: 8,
  },
  backButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0056A2',
  },
  pageIntro: {
    gap: 4,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: '#0056A2',
  },
  pageTitle: {
    fontSize: 23,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.3,
  },
  pageSubtitle: {
    fontSize: 13.5,
    color: '#475569',
    lineHeight: 19,
  },
  stepSection: {
    gap: 7,
  },
  stepLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  stepProgressRow: {
    flexDirection: 'row',
    gap: 6,
  },
  stepSegment: {
    flex: 1,
    height: 5,
    borderRadius: 999,
    backgroundColor: '#dbeafe',
  },
  stepSegmentActive: {
    backgroundColor: '#0056A2',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  cardIconBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#e6f0f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  divider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginVertical: 12,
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
    marginBottom: 12,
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
  textInput: {
    height: 46,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '600',
    color: '#0f172a',
  },
  inputError: {
    borderColor: '#dc2626',
    backgroundColor: '#fef2f2',
  },
  errorText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#dc2626',
    marginTop: 5,
  },
  dropdownTrigger: {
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
  dropdownValue: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#0f172a',
  },
  dropdownMenu: {
    marginTop: 6,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    overflow: 'hidden',
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: 12,
    gap: 8,
  },
  dropdownItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  dropdownItemSelected: {
    backgroundColor: '#eff6ff',
  },
  dropdownItemText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: '#334155',
  },
  dropdownItemTextSelected: {
    color: '#0056A2',
    fontWeight: '700',
  },
  durationChipsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  durationChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  durationChipActive: {
    backgroundColor: '#eff6ff',
    borderColor: '#0056A2',
  },
  durationChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  durationChipTextActive: {
    color: '#0056A2',
    fontWeight: '700',
  },
  actionsSection: {
    gap: 10,
  },
  primaryButton: {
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
  primaryButtonText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#ffffff',
  },
  secondaryButton: {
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
  secondaryButtonText: {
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
