import React, { useRef, useState } from 'react';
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
import { SecureLinkStep1Data } from './SecureLinkRecipientScreen';
import { VehicleItem } from './VehiclesScreen';
import { sharingService } from '../services/sharing.service';
import { ShareLinkCreateResult } from '../types/domain.types';
import {
  buildCreateShareLinkPayload,
  createSingleFlightShareSubmitter,
  parseRecordScopeSelection,
  SERVER_ENFORCED_SHARE_PROTECTIONS,
  SHARE_EXPIRY_OPTIONS,
  UNSUPPORTED_SHARE_CONTROLS,
} from '../utils/sharing';
import { InlineNotice, NotificationBellButton } from '../components/ui';

export type SecureLinkStep2Data = {
  expiresIn: string;
  maxViews: string;
  requireViewerName: boolean;
  requireOtp: boolean;
  allowDownload: boolean;
};

export interface SecureLinkProtectionScreenProps {
  step1Data?: SecureLinkStep1Data | null;
  selectedVehicle?: VehicleItem | null;
  vehicles?: VehicleItem[];
  unreadNotificationsCount?: number;
  initialDraft?: SecureLinkStep2Data | null;
  onBackPress?: (currentDraft: SecureLinkStep2Data) => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onContinuePress?: (
    data: SecureLinkStep2Data,
    created: ShareLinkCreateResult
  ) => void;
  onSaveDraftPress?: (draft: SecureLinkStep2Data) => void;
  onHomePress?: () => void;
  onVehiclesPress?: () => void;
  onSharingPress?: () => void;
  onHealthPress?: () => void;
}

type ValidationErrors = Partial<Record<'expiresIn' | 'maxViews', string>>;

function isPositiveInteger(raw: string): boolean {
  const trimmed = raw.trim();
  return /^[1-9]\d*$/.test(trimmed);
}

export const SecureLinkProtectionScreen: React.FC<
  SecureLinkProtectionScreenProps
> = ({
  step1Data,
  selectedVehicle,
  vehicles = [],
  unreadNotificationsCount = 0,
  initialDraft,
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
  const [expiresIn, setExpiresIn] = useState<string>(
    initialDraft?.expiresIn ?? '48 hours'
  );
  const [maxViews, setMaxViews] = useState<string>(
    initialDraft?.maxViews ?? '10'
  );
  const [expiryDropdownOpen, setExpiryDropdownOpen] = useState<boolean>(false);
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [draftSaved, setDraftSaved] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [timedOutWarning, setTimedOutWarning] = useState<string | null>(null);

  const submitterRef = useRef(
    createSingleFlightShareSubmitter<ShareLinkCreateResult>()
  );

  const validMaxViews = isPositiveInteger(maxViews) ? maxViews.trim() : null;

  const clearFieldError = (field: keyof ValidationErrors) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const buildPayload = (): SecureLinkStep2Data => ({
    expiresIn: expiresIn.trim(),
    maxViews: maxViews.trim(),
    // Unsupported backend toggles are always kept false so UI never claims active enforcement
    requireViewerName: false,
    requireOtp: false,
    allowDownload: false,
  });

  const resolveVehicleId = (): string | undefined => {
    if (step1Data?.vehicleId) return step1Data.vehicleId;
    if (selectedVehicle?.id) return selectedVehicle.id;
    if (step1Data?.vehicle) {
      const found = vehicles.find(
        (v) =>
          step1Data.vehicle.includes(v.registration) ||
          step1Data.vehicle.includes(v.name)
      );
      if (found) return found.id;
    }
    return vehicles[0]?.id;
  };

  const validateForm = (): boolean => {
    const nextErrors: ValidationErrors = {};

    if (!expiresIn.trim()) {
      nextErrors.expiresIn = 'Please choose an expiry duration.';
    }
    if (!maxViews.trim()) {
      nextErrors.maxViews = 'Maximum views is required.';
    } else if (!isPositiveInteger(maxViews)) {
      nextErrors.maxViews = 'Enter a positive whole number (e.g. 10).';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleCreateSecureLink = async () => {
    setExpiryDropdownOpen(false);
    if (submitting || submitterRef.current.isInFlight()) return;
    if (!validateForm()) return;

    const targetVehicleId = resolveVehicleId();
    if (!targetVehicleId) {
      setSubmitError(
        'Please select a registered vehicle in Step 1 before creating a secure link.'
      );
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    setTimedOutWarning(null);

    const step2Payload = buildPayload();
    const { permissionLevel, allowedSections } = parseRecordScopeSelection(
      step1Data?.selectedRecords
    );
    const parsedMaxViews = Number(step2Payload.maxViews);

    const requestPayload = buildCreateShareLinkPayload({
      vehicleId: targetVehicleId,
      recipientName: step1Data?.recipientName,
      recipientEmail: step1Data?.recipientEmail,
      purpose: step1Data?.selectedRecords || 'Vehicle passport verification',
      permissionLevel,
      allowedSections,
      expiresIn: step2Payload.expiresIn,
      maxViews:
        Number.isFinite(parsedMaxViews) && parsedMaxViews >= 1
          ? parsedMaxViews
          : undefined,
    });

    const outcome = await submitterRef.current.submit(() =>
      sharingService.createShareLink(requestPayload)
    );

    setSubmitting(false);

    if (outcome.status === 'skipped_in_flight') {
      return;
    }

    if (outcome.status === 'timeout_ambiguous') {
      setTimedOutWarning(
        outcome.errorMessage ||
          'Request timed out — check Secure Sharing Hub before creating another link.'
      );
      return;
    }

    if (outcome.status === 'error' || !outcome.data) {
      setSubmitError(
        outcome.errorMessage ||
          'Unable to create secure share link right now. Please try again.'
      );
      return;
    }

    onContinuePress?.(step2Payload, outcome.data);
  };

  const handleSaveDraft = () => {
    setExpiryDropdownOpen(false);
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
          {/* BACK + PAGE INTRO */}
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => onBackPress?.(buildPayload())}
            activeOpacity={0.7}
            disabled={submitting}
            accessibilityLabel="Back to Recipient and Records"
          >
            <Ionicons name="chevron-back" size={18} color="#0056A2" />
            <Text style={styles.backButtonText}>Back</Text>
          </TouchableOpacity>

          <View style={styles.pageIntro}>
            <Text style={styles.eyebrow}>BR-5 · SECURE LINK</Text>
            <Text style={styles.pageTitle}>Protection</Text>
            <Text style={styles.pageSubtitle}>
              Configure server-enforced expiry and viewing limits before
              generating your secure link.
            </Text>
          </View>

          {/* STEP INDICATOR */}
          <View style={styles.stepSection}>
            <Text style={styles.stepLabel}>Step 2 of 3 · Protection</Text>
            <View style={styles.stepProgressRow}>
              <View style={[styles.stepSegment, styles.stepSegmentActive]} />
              <View style={[styles.stepSegment, styles.stepSegmentActive]} />
              <View style={[styles.stepSegment, styles.stepSegmentInactive]} />
            </View>
          </View>

          {/* LINK EXPIRY CARD */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardIconBox}>
                <Ionicons name="time-outline" size={17} color="#0056A2" />
              </View>
              <Text style={styles.cardTitle}>Link expiry</Text>
            </View>

            <View style={styles.divider} />

            <Text style={styles.fieldLabel}>EXPIRES IN</Text>
            <TouchableOpacity
              style={[
                styles.selectorBox,
                errors.expiresIn ? styles.inputErrorBorder : null,
              ]}
              onPress={() => setExpiryDropdownOpen((prev) => !prev)}
              disabled={submitting}
              activeOpacity={0.8}
              accessibilityLabel="Select link expiry"
            >
              <Text style={styles.selectorText}>{expiresIn}</Text>
              <Ionicons
                name={expiryDropdownOpen ? 'chevron-up' : 'chevron-down'}
                size={18}
                color="#64748b"
              />
            </TouchableOpacity>
            {errors.expiresIn ? (
              <Text style={styles.errorText}>{errors.expiresIn}</Text>
            ) : null}

            {expiryDropdownOpen ? (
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
                        setExpiryDropdownOpen(false);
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

          {/* VIEWING LIMIT CARD */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardIconBox}>
                <Ionicons name="eye-outline" size={17} color="#0056A2" />
              </View>
              <Text style={styles.cardTitle}>Viewing limit</Text>
            </View>

            <View style={styles.divider} />

            <Text style={styles.fieldLabel}>MAXIMUM VIEWS</Text>
            <View
              style={[
                styles.inputBox,
                errors.maxViews ? styles.inputErrorBorder : null,
              ]}
            >
              <Ionicons
                name="stats-chart-outline"
                size={16}
                color="#64748b"
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.textInput}
                value={maxViews}
                editable={!submitting}
                onChangeText={(text) => {
                  setMaxViews(text);
                  setDraftSaved(false);
                  if (text.trim() && !isPositiveInteger(text)) {
                    setErrors((prev) => ({
                      ...prev,
                      maxViews: 'Enter a positive whole number (e.g. 10).',
                    }));
                  } else {
                    clearFieldError('maxViews');
                  }
                }}
                keyboardType="number-pad"
                placeholder="10"
                placeholderTextColor="#94a3b8"
                accessibilityLabel="Maximum views"
              />
            </View>
            {errors.maxViews ? (
              <Text style={styles.errorText}>{errors.maxViews}</Text>
            ) : (
              <Text style={styles.helperText}>
                Enforced on the server — access is blocked (HTTP 403) once this
                view count is reached.
              </Text>
            )}
          </View>

          {/* SERVER-ENFORCED PROTECTION CARD */}
          <View style={styles.card}>
            <View style={styles.cardHeaderSpread}>
              <View style={styles.cardHeaderRow}>
                <View style={styles.cardIconBoxSuccess}>
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={17}
                    color="#15803d"
                  />
                </View>
                <Text style={styles.cardTitle}>Server-enforced protection</Text>
              </View>

              <View style={styles.protectedBadge}>
                <Ionicons name="checkmark-circle" size={12} color="#15803d" />
                <Text style={styles.protectedBadgeText}>Active</Text>
              </View>
            </View>

            <View style={styles.divider} />

            {SERVER_ENFORCED_SHARE_PROTECTIONS.map((item, idx) => (
              <View key={item.id}>
                <View style={styles.enforcedRow}>
                  <Ionicons
                    name="checkmark-circle"
                    size={16}
                    color="#15803d"
                    style={styles.enforcedIcon}
                  />
                  <View style={styles.toggleTextCol}>
                    <Text style={styles.toggleTitle}>{item.label}</Text>
                    <Text style={styles.toggleHelper}>{item.detail}</Text>
                  </View>
                </View>
                {idx < SERVER_ENFORCED_SHARE_PROTECTIONS.length - 1 ? (
                  <View style={styles.rowDivider} />
                ) : null}
              </View>
            ))}
          </View>

          {/* UNAVAILABLE / SERVER-LOCKED CONTROLS CARD (HONEST — NOT FAKE SWITCHES) */}
          <View style={styles.card}>
            <View style={styles.cardHeaderSpread}>
              <View style={styles.cardHeaderRow}>
                <View style={styles.cardIconBoxMuted}>
                  <Ionicons
                    name="information-circle-outline"
                    size={17}
                    color="#64748b"
                  />
                </View>
                <Text style={styles.cardTitle}>
                  Unavailable &amp; locked controls
                </Text>
              </View>
            </View>

            <View style={styles.divider} />

            {UNSUPPORTED_SHARE_CONTROLS.map((ctrl, idx) => (
              <View key={ctrl.id}>
                <View
                  style={styles.disabledControlRow}
                  accessible
                  accessibilityLabel={`${ctrl.title}: ${ctrl.badge}. ${ctrl.reason}`}
                  accessibilityState={{ disabled: true }}
                >
                  <View style={styles.toggleTextCol}>
                    <View style={styles.controlHeaderLine}>
                      <Text style={styles.disabledControlTitle}>
                        {ctrl.title}
                      </Text>
                      <View style={styles.unavailableBadge}>
                        <Text style={styles.unavailableBadgeText}>
                          {ctrl.badge}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.toggleHelper}>{ctrl.reason}</Text>
                  </View>
                </View>
                {idx < UNSUPPORTED_SHARE_CONTROLS.length - 1 ? (
                  <View style={styles.rowDivider} />
                ) : null}
              </View>
            ))}
          </View>

          {/* PROTECTION SUMMARY CARD */}
          <View style={styles.summaryCard}>
            <View style={styles.cardHeaderSpread}>
              <Text style={styles.cardTitle}>Protection summary</Text>
              <View style={styles.protectedBadge}>
                <Ionicons name="shield-checkmark" size={12} color="#15803d" />
                <Text style={styles.protectedBadgeText}>Server-backed</Text>
              </View>
            </View>

            <View style={styles.summaryDivider} />

            <View style={styles.summaryList}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Expires:</Text>
                <Text style={styles.summaryValue}>{expiresIn || '—'}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Maximum views:</Text>
                <Text style={styles.summaryValue}>
                  {validMaxViews ? `${validMaxViews} maximum` : '—'}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Access mode:</Text>
                <Text style={styles.summaryValue}>Read-only web viewer</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Revocation:</Text>
                <Text style={styles.summaryValue}>Instant (HTTP 403)</Text>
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

          {/* PRIMARY & SECONDARY ACTIONS */}
          <View style={styles.actionsSection}>
            <TouchableOpacity
              style={[
                styles.continueButton,
                submitting ? styles.disabledButton : null,
              ]}
              onPress={handleCreateSecureLink}
              disabled={submitting}
              activeOpacity={0.85}
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Ionicons name="link-outline" size={17} color="#ffffff" />
              )}
              <Text style={styles.continueButtonText}>
                {submitting
                  ? 'Creating secure link...'
                  : 'Create secure link'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.saveDraftButton}
              onPress={handleSaveDraft}
              disabled={submitting}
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
    gap: 8,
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
    gap: 14,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 2,
    paddingVertical: 4,
    paddingRight: 8,
  },
  backButtonText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0056A2',
  },
  pageIntro: {
    gap: 4,
  },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: '#0056A2',
  },
  pageTitle: {
    fontSize: 24,
    lineHeight: 30,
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
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 13,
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
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    flexShrink: 1,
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
  cardIconBoxSuccess: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#dcfce7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardIconBoxMuted: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    flexShrink: 1,
  },
  divider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginVertical: 13,
  },
  rowDivider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginVertical: 11,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: '#475569',
    marginBottom: 6,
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
    fontWeight: '600',
    color: '#0f172a',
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
    lineHeight: 16.5,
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
  enforcedRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
  },
  enforcedIcon: {
    marginTop: 2,
  },
  disabledControlRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    opacity: 0.85,
  },
  controlHeaderLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 3,
    flexWrap: 'wrap',
  },
  disabledControlTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#475569',
  },
  unavailableBadge: {
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  unavailableBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#475569',
  },
  toggleTextCol: {
    flex: 1,
    gap: 2,
  },
  toggleTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0f172a',
  },
  toggleHelper: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 17.5,
  },
  summaryCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    padding: 15,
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
    opacity: 0.6,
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
