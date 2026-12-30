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
import {
  SharePermissionLevel,
  vehicleToVehicleItem,
} from '../types/domain.types';
import { SHARE_EXPIRY_OPTIONS } from '../utils/sharing';
import { InlineNotice, NotificationBellButton } from '../components/ui';

export type AccessLevelStep1Data = {
  vehicleId: string;
  vehicle: string;
  recipientName: string;
  recipientEmail: string;
  permissionLevel: SharePermissionLevel;
  expiresIn: string;
};

export interface AccessLevelScreenProps {
  selectedVehicle?: VehicleItem | null;
  vehicles?: VehicleItem[];
  unreadNotificationsCount?: number;
  initialDraft?: AccessLevelStep1Data | null;
  onVehiclesLoaded?: (vehicles: VehicleItem[]) => void;
  onBackPress?: (currentDraft: AccessLevelStep1Data) => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onContinuePress?: (data: AccessLevelStep1Data) => void;
  onSaveDraftPress?: (draft: AccessLevelStep1Data) => void;
  onHomePress?: () => void;
  onVehiclesPress?: () => void;
  onSharingPress?: () => void;
  onHealthPress?: () => void;
}

type ValidationErrors = Partial<
  Record<
    'vehicleId' | 'recipientName' | 'recipientEmail' | 'permissionLevel' | 'expiresIn',
    string
  >
>;

interface PermissionOptionConfig {
  id: SharePermissionLevel;
  title: string;
  badge?: string;
  description: string;
  points: string[];
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const PERMISSION_OPTIONS: PermissionOptionConfig[] = [
  {
    id: 'selected',
    title: 'Selected records',
    badge: 'Recommended',
    description:
      'Choose specific canonical sections (service history and/or verified documents).',
    points: [
      'Server-enforced section allowlist',
      'Costs & private owner contact hidden',
      'Time-limited & revocable anytime',
    ],
  },
  {
    id: 'limited',
    title: 'Limited view',
    description:
      'Share vehicle passport basics and service dates/mileage/workshops only.',
    points: [
      'Service costs & internal notes stripped',
      'All documents excluded by server',
      'Read-only watermarked viewing',
    ],
  },
  {
    id: 'full',
    title: 'Full read-only',
    description:
      'Share complete service history (including costs) and verified documents.',
    points: [
      'Full service & document visibility',
      'Owner email & phone remain private',
      'Strictly read-only (no edits)',
    ],
  },
];

function formatOwnerVehicleLabel(vehicle: VehicleItem): string {
  return `${vehicle.registration} · ${vehicle.name}`;
}

export const AccessLevelScreen: React.FC<AccessLevelScreenProps> = ({
  selectedVehicle,
  vehicles: propVehicles = [],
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
  const [ownerVehicles, setOwnerVehicles] = useState<VehicleItem[]>(propVehicles);
  const [loadingVehicles, setLoadingVehicles] = useState<boolean>(
    propVehicles.length === 0
  );
  const [loadError, setLoadError] = useState<string | null>(null);

  const resolveInitialVehicle = useCallback(
    (list: VehicleItem[]): VehicleItem | null => {
      if (initialDraft?.vehicleId) {
        const match = list.find((v) => v.id === initialDraft.vehicleId);
        if (match) return match;
      }
      if (selectedVehicle && list.some((v) => v.id === selectedVehicle.id)) {
        return selectedVehicle;
      }
      return list[0] ?? selectedVehicle ?? null;
    },
    [initialDraft?.vehicleId, selectedVehicle]
  );

  const initialVeh = resolveInitialVehicle(propVehicles);
  const [vehicleId, setVehicleId] = useState<string>(initialVeh?.id ?? '');
  const [vehicleLabel, setVehicleLabel] = useState<string>(
    initialVeh ? formatOwnerVehicleLabel(initialVeh) : ''
  );
  const [recipientName, setRecipientName] = useState<string>(
    initialDraft?.recipientName ?? ''
  );
  const [recipientEmail, setRecipientEmail] = useState<string>(
    initialDraft?.recipientEmail ?? ''
  );
  const [permissionLevel, setPermissionLevel] = useState<SharePermissionLevel>(
    initialDraft?.permissionLevel ?? 'selected'
  );
  const [expiresIn, setExpiresIn] = useState<string>(
    initialDraft?.expiresIn ?? '48 hours'
  );

  const [dropdownOpen, setDropdownOpen] = useState<boolean>(false);
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [draftSaved, setDraftSaved] = useState<boolean>(false);

  const fetchOwnerVehicles = useCallback(async () => {
    setLoadingVehicles(true);
    setLoadError(null);
    try {
      const list = await vehiclesService.getVehicles();
      const mapped = list.map(vehicleToVehicleItem);
      setOwnerVehicles(mapped);
      onVehiclesLoaded?.(mapped);
      if (mapped.length > 0) {
        const chosen = resolveInitialVehicle(mapped) ?? mapped[0];
        setVehicleId((prev) => prev || chosen.id);
        setVehicleLabel((prev) => prev || formatOwnerVehicleLabel(chosen));
      }
    } catch (err) {
      setLoadError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load your registered vehicles right now.'
      );
    } finally {
      setLoadingVehicles(false);
    }
  }, [onVehiclesLoaded, resolveInitialVehicle]);

  useEffect(() => {
    if (propVehicles.length > 0) {
      setOwnerVehicles(propVehicles);
      setLoadingVehicles(false);
      if (!vehicleId) {
        const chosen = resolveInitialVehicle(propVehicles);
        if (chosen) {
          setVehicleId(chosen.id);
          setVehicleLabel(formatOwnerVehicleLabel(chosen));
        }
      }
      return;
    }
    fetchOwnerVehicles();
  }, [propVehicles.length]);

  const clearFieldError = (field: keyof ValidationErrors) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const buildPayload = (): AccessLevelStep1Data => ({
    vehicleId: vehicleId.trim(),
    vehicle: vehicleLabel.trim(),
    recipientName: recipientName.trim(),
    recipientEmail: recipientEmail.trim(),
    permissionLevel,
    expiresIn,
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
    if (!expiresIn) {
      nextErrors.expiresIn = 'Please select an expiration window.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleContinue = () => {
    setDropdownOpen(false);
    if (!validateForm()) return;
    setDraftSaved(false);
    onContinuePress?.(buildPayload());
  };

  const handleSaveDraft = () => {
    setDropdownOpen(false);
    setDraftSaved(true);
    onSaveDraftPress?.(buildPayload());
  };

  return (
    <SafeAreaView style={styles.safeArea}>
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
            onPress={onNotificationsPress}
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
        style={{ flex: 1 }}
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
          >
            <Ionicons name="chevron-back" size={18} color="#0056A2" />
            <Text style={styles.backButtonText}>Back</Text>
          </TouchableOpacity>

          <View style={styles.pageIntro}>
            <Text style={styles.eyebrow}>BR-6 · ACCESS PERMISSIONS</Text>
            <Text style={styles.pageTitle}>Access level</Text>
            <Text style={styles.pageSubtitle}>
              Choose a recipient, vehicle, expiration window, and server-enforced read-only permission tier.
            </Text>
          </View>

          <View style={styles.stepSection}>
            <Text style={styles.stepLabel}>Step 1 of 3 · Access level</Text>
            <View style={styles.stepProgressRow}>
              <View style={[styles.stepSegment, styles.stepSegmentActive]} />
              <View style={styles.stepSegment} />
              <View style={styles.stepSegment} />
            </View>
          </View>

          {loadError ? (
            <InlineNotice
              tone="error"
              message={loadError}
              actionLabel="Retry"
              onAction={fetchOwnerVehicles}
            />
          ) : null}

          {!loadingVehicles && ownerVehicles.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="car-outline" size={28} color="#0056A2" />
              <Text style={styles.emptyTitle}>No vehicles registered yet</Text>
              <Text style={styles.emptySubtitle}>
                Register a vehicle in My Vehicles before granting record access permissions.
              </Text>
              <TouchableOpacity
                style={styles.primaryButton}
                onPress={() => onVehiclesPress?.()}
              >
                <Text style={styles.primaryButtonText}>Go to My Vehicles</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <View style={styles.card}>
                <View style={styles.cardHeaderRow}>
                  <View style={styles.cardIconBox}>
                    <Ionicons name="person-outline" size={17} color="#0056A2" />
                  </View>
                  <Text style={styles.cardTitle}>Recipient &amp; vehicle</Text>
                </View>

                <View style={styles.divider} />

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Vehicle *</Text>
                  {loadingVehicles ? (
                    <View style={styles.loadingRow}>
                      <ActivityIndicator size="small" color="#0056A2" />
                      <Text style={styles.loadingText}>Loading your vehicles...</Text>
                    </View>
                  ) : (
                    <>
                      <TouchableOpacity
                        style={[
                          styles.dropdownTrigger,
                          errors.vehicleId ? styles.inputError : null,
                        ]}
                        onPress={() => setDropdownOpen((p) => !p)}
                        activeOpacity={0.8}
                      >
                        <Text
                          style={[
                            styles.dropdownValue,
                            !vehicleLabel ? { color: '#94a3b8' } : null,
                          ]}
                          numberOfLines={1}
                        >
                          {vehicleLabel || 'Select a vehicle'}
                        </Text>
                        <Ionicons
                          name={dropdownOpen ? 'chevron-up' : 'chevron-down'}
                          size={18}
                          color="#64748b"
                        />
                      </TouchableOpacity>

                      {dropdownOpen ? (
                        <View style={styles.dropdownMenu}>
                          {ownerVehicles.map((v) => {
                            const label = formatOwnerVehicleLabel(v);
                            const active = v.id === vehicleId;
                            return (
                              <TouchableOpacity
                                key={v.id}
                                style={[
                                  styles.dropdownOption,
                                  active ? styles.dropdownOptionActive : null,
                                ]}
                                onPress={() => {
                                  setVehicleId(v.id);
                                  setVehicleLabel(label);
                                  setDropdownOpen(false);
                                  clearFieldError('vehicleId');
                                }}
                              >
                                <Text
                                  style={[
                                    styles.dropdownOptionText,
                                    active ? styles.dropdownOptionTextActive : null,
                                  ]}
                                >
                                  {label}
                                </Text>
                                {active ? (
                                  <Ionicons name="checkmark" size={16} color="#0056A2" />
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

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Recipient name or organization *</Text>
                  <TextInput
                    style={[
                      styles.textInput,
                      errors.recipientName ? styles.inputError : null,
                    ]}
                    placeholder="Enter recipient name or company"
                    placeholderTextColor="#94a3b8"
                    value={recipientName}
                    onChangeText={(val) => {
                      setRecipientName(val);
                      setDraftSaved(false);
                      clearFieldError('recipientName');
                    }}
                    returnKeyType="next"
                  />
                  {errors.recipientName ? (
                    <Text style={styles.errorText}>{errors.recipientName}</Text>
                  ) : null}
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Recipient email *</Text>
                  <TextInput
                    style={[
                      styles.textInput,
                      errors.recipientEmail ? styles.inputError : null,
                    ]}
                    placeholder="Enter recipient email address"
                    placeholderTextColor="#94a3b8"
                    value={recipientEmail}
                    onChangeText={(val) => {
                      setRecipientEmail(val);
                      setDraftSaved(false);
                      clearFieldError('recipientEmail');
                    }}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="done"
                  />
                  {errors.recipientEmail ? (
                    <Text style={styles.errorText}>{errors.recipientEmail}</Text>
                  ) : null}
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Access duration *</Text>
                  <View style={styles.expiryChipRow}>
                    {SHARE_EXPIRY_OPTIONS.map((opt) => {
                      const active = expiresIn === opt;
                      return (
                        <TouchableOpacity
                          key={opt}
                          style={[
                            styles.expiryChip,
                            active ? styles.expiryChipActive : null,
                          ]}
                          onPress={() => {
                            setExpiresIn(opt);
                            setDraftSaved(false);
                            clearFieldError('expiresIn');
                          }}
                        >
                          <Text
                            style={[
                              styles.expiryChipText,
                              active ? styles.expiryChipTextActive : null,
                            ]}
                          >
                            {opt}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              </View>

              <View style={styles.card}>
                <View style={styles.cardHeaderRow}>
                  <View style={styles.cardIconBox}>
                    <Ionicons name="shield-checkmark-outline" size={17} color="#0056A2" />
                  </View>
                  <Text style={styles.cardTitle}>Permission tier</Text>
                </View>

                <View style={styles.divider} />

                <View style={{ gap: 10 }}>
                  {PERMISSION_OPTIONS.map((option) => {
                    const selected = permissionLevel === option.id;
                    return (
                      <TouchableOpacity
                        key={option.id}
                        style={[
                          styles.optionCard,
                          selected ? styles.optionCardSelected : null,
                        ]}
                        onPress={() => {
                          setPermissionLevel(option.id);
                          setDraftSaved(false);
                        }}
                        activeOpacity={0.82}
                      >
                        <View style={styles.optionHeader}>
                          <View style={styles.optionTitleRow}>
                            <Text style={styles.optionTitle}>{option.title}</Text>
                            {option.badge ? (
                              <View style={styles.recommendedPill}>
                                <Text style={styles.recommendedPillText}>
                                  {option.badge}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                          <Ionicons
                            name={selected ? 'radio-button-on' : 'radio-button-off'}
                            size={20}
                            color={selected ? '#0056A2' : '#94a3b8'}
                          />
                        </View>
                        <Text style={styles.optionDesc}>{option.description}</Text>
                        <View style={styles.pointsCol}>
                          {option.points.map((pt) => (
                            <View key={pt} style={styles.pointRow}>
                              <Ionicons
                                name="checkmark-circle-outline"
                                size={14}
                                color={selected ? '#0056A2' : '#64748b'}
                              />
                              <Text style={styles.pointText}>{pt}</Text>
                            </View>
                          ))}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View style={styles.infoNote}>
                  <Ionicons name="information-circle-outline" size={15} color="#0056A2" />
                  <Text style={styles.infoNoteText}>
                    All permissions are server-enforced read-only access links. Recipient writeback/approval is not supported by the backend.
                  </Text>
                </View>
              </View>

              {draftSaved ? (
                <Text style={styles.draftHintText}>Draft saved locally</Text>
              ) : null}

              <View style={styles.actionsCol}>
                <TouchableOpacity
                  style={styles.primaryButton}
                  onPress={handleContinue}
                  activeOpacity={0.85}
                >
                  <Text style={styles.primaryButtonText}>Continue</Text>
                  <Ionicons name="arrow-forward" size={16} color="#ffffff" />
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.secondaryButton}
                  onPress={handleSaveDraft}
                  activeOpacity={0.8}
                >
                  <Text style={styles.secondaryButtonText}>Save draft</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <View style={styles.bottomTabBar}>
        <TouchableOpacity style={styles.tabItem} onPress={() => onHomePress?.()}>
          <Ionicons name="home-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => onVehiclesPress?.()}>
          <Ionicons name="car-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Vehicles</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => onSharingPress?.()}>
          <Ionicons name="share-social" size={20} color="#0056A2" />
          <Text style={[styles.tabLabel, styles.tabLabelActive]}>Sharing</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => onHealthPress?.()}>
          <Ionicons name="pulse-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Health</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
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
  headerLogo: { height: 36, width: 152 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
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
  scrollView: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 28, gap: 12 },
  backButton: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  backButtonText: { fontSize: 13.5, fontWeight: '700', color: '#0056A2' },
  pageIntro: { gap: 4 },
  eyebrow: { fontSize: 10.5, fontWeight: '800', color: '#0056A2', letterSpacing: 0.8 },
  pageTitle: { fontSize: 22, fontWeight: '800', color: '#0f172a' },
  pageSubtitle: { fontSize: 12.5, color: '#64748b', lineHeight: 18 },
  stepSection: { gap: 6 },
  stepLabel: { fontSize: 12, fontWeight: '700', color: '#334155' },
  stepProgressRow: { flexDirection: 'row', gap: 6 },
  stepSegment: { flex: 1, height: 4, borderRadius: 2, backgroundColor: '#e2e8f0' },
  stepSegmentActive: { backgroundColor: '#0056A2' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 15,
    gap: 12,
  },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  cardIconBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#ebf5ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  divider: { height: 1, backgroundColor: '#f1f5f9' },
  fieldGroup: { gap: 6 },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: '#334155' },
  textInput: {
    height: 44,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 13.5,
    color: '#0f172a',
    backgroundColor: '#ffffff',
  },
  inputError: { borderColor: '#dc2626' },
  errorText: { fontSize: 11.5, color: '#dc2626', fontWeight: '600' },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },
  loadingText: { fontSize: 12.5, color: '#64748b' },
  dropdownTrigger: {
    height: 44,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
  },
  dropdownValue: { flex: 1, fontSize: 13.5, color: '#0f172a', fontWeight: '600' },
  dropdownMenu: {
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
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  dropdownOptionActive: { backgroundColor: '#ebf5ff' },
  dropdownOptionText: { fontSize: 13, color: '#0f172a', fontWeight: '500' },
  dropdownOptionTextActive: { color: '#0056A2', fontWeight: '700' },
  expiryChipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  expiryChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
  },
  expiryChipActive: { backgroundColor: '#0056A2', borderColor: '#0056A2' },
  expiryChipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  expiryChipTextActive: { color: '#ffffff', fontWeight: '700' },
  optionCard: {
    borderWidth: 1.2,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 13,
    backgroundColor: '#f8fafc',
    gap: 6,
  },
  optionCardSelected: { borderColor: '#0056A2', backgroundColor: '#f0f7ff' },
  optionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  optionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  optionTitle: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  recommendedPill: {
    backgroundColor: '#dbeafe',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  recommendedPillText: { fontSize: 10, fontWeight: '700', color: '#0056A2' },
  optionDesc: { fontSize: 12, color: '#475569', lineHeight: 17 },
  pointsCol: { gap: 4, marginTop: 2 },
  pointRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pointText: { fontSize: 11.5, color: '#334155', fontWeight: '500' },
  infoNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    backgroundColor: '#ebf5ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 10,
    padding: 10,
  },
  infoNoteText: { flex: 1, fontSize: 11.5, color: '#004684', lineHeight: 16 },
  draftHintText: { fontSize: 12, color: '#15803d', fontWeight: '600', textAlign: 'center' },
  actionsCol: { gap: 10 },
  primaryButton: {
    minHeight: 46,
    backgroundColor: '#0056A2',
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 16,
  },
  primaryButtonText: { fontSize: 14, fontWeight: '700', color: '#ffffff' },
  secondaryButton: {
    minHeight: 44,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: { fontSize: 13.5, fontWeight: '700', color: '#334155' },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: { fontSize: 15.5, fontWeight: '800', color: '#0f172a' },
  emptySubtitle: { fontSize: 12.5, color: '#64748b', textAlign: 'center', lineHeight: 18 },
  bottomTabBar: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingVertical: 8,
  },
  tabItem: { flex: 1, alignItems: 'center', gap: 3 },
  tabLabel: { fontSize: 10.5, fontWeight: '600', color: '#64748b' },
  tabLabelActive: { color: '#0056A2', fontWeight: '700' },
});

export default AccessLevelScreen;
