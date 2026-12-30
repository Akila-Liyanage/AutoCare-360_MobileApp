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
import { ProtectedViewingStep1Data } from './ProtectedViewingSetupScreen';
import { servicesService } from '../services/services.service';
import { documentsService } from '../services/documents.service';
import { ApiError } from '../types/api.types';
import { SharePermissionLevel } from '../types/domain.types';
import {
  CANONICAL_SHARE_SECTIONS,
  CanonicalShareSection,
  formatAllowedSectionsSummary,
  formatPermissionLevelLabel,
} from '../utils/sharing';
import { InlineNotice, NotificationBellButton } from '../components/ui';

export type ProtectedViewingStep2Data = {
  permissionLevel: SharePermissionLevel;
  allowedSections: CanonicalShareSection[];
  notes: string;
};

export interface DataVisibilityScreenProps {
  step1Data?: ProtectedViewingStep1Data | null;
  unreadNotificationsCount?: number;
  initialDraft?: ProtectedViewingStep2Data | null;
  onBackPress?: (currentDraft: ProtectedViewingStep2Data) => void;
  onContinuePress?: (data: ProtectedViewingStep2Data) => void;
  onSaveDraftPress?: (draft: ProtectedViewingStep2Data) => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onHomePress?: () => void;
  onVehiclesPress?: () => void;
  onSharingPress?: () => void;
  onHealthPress?: () => void;
}

const VISIBILITY_LEVELS: ReadonlyArray<{
  level: SharePermissionLevel;
  title: string;
  subtitle: string;
  badge?: string;
}> = [
  {
    level: 'limited',
    title: 'Limited view (Minimum exposure)',
    subtitle:
      'Service dates, odometer readings, and workshop names only. Costs and documents are stripped by the server.',
  },
  {
    level: 'selected',
    title: 'Selected canonical sections',
    badge: 'Recommended',
    subtitle:
      'Choose service history and/or verified compliance documents. Costs and private "other" documents remain hidden.',
  },
  {
    level: 'full',
    title: 'Full read-only passport',
    subtitle:
      'All service history (including costs & parts) and verified documents. Owner phone, email, and ID stay hidden.',
  },
];

export const DataVisibilityScreen: React.FC<DataVisibilityScreenProps> = ({
  step1Data,
  unreadNotificationsCount = 0,
  initialDraft,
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
  const [permissionLevel, setPermissionLevel] = useState<SharePermissionLevel>(
    initialDraft?.permissionLevel ?? 'selected'
  );
  const [allowedSections, setAllowedSections] = useState<CanonicalShareSection[]>(
    initialDraft?.allowedSections && initialDraft.allowedSections.length > 0
      ? initialDraft.allowedSections
      : ['services', 'documents']
  );
  const [notes, setNotes] = useState<string>(initialDraft?.notes ?? '');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [draftSaved, setDraftSaved] = useState<boolean>(false);

  const [serviceCount, setServiceCount] = useState<number | null>(null);
  const [documentCount, setDocumentCount] = useState<number | null>(null);
  const [loadingCounts, setLoadingCounts] = useState<boolean>(false);
  const [countsError, setCountsError] = useState<string | null>(null);

  const loadCounts = useCallback(async () => {
    const vid = step1Data?.vehicleId;
    if (!vid) return;
    setLoadingCounts(true);
    setCountsError(null);
    try {
      const [services, docs] = await Promise.all([
        servicesService.getVehicleServices(vid),
        documentsService.getVehicleDocuments(vid),
      ]);
      setServiceCount(services.length);
      setDocumentCount(
        docs.filter((d) => d.documentType !== 'other').length
      );
    } catch (err) {
      setCountsError(
        err instanceof ApiError
          ? err.message
          : 'Unable to fetch vehicle record counts right now.'
      );
    } finally {
      setLoadingCounts(false);
    }
  }, [step1Data?.vehicleId]);

  useEffect(() => {
    loadCounts();
  }, [loadCounts]);

  const buildPayload = (): ProtectedViewingStep2Data => ({
    permissionLevel,
    allowedSections:
      permissionLevel === 'selected' ? allowedSections : ['services', 'documents'],
    notes: notes.trim(),
  });

  const handleToggleSection = (section: CanonicalShareSection) => {
    setDraftSaved(false);
    setValidationError(null);
    setAllowedSections((prev) =>
      prev.includes(section)
        ? prev.filter((s) => s !== section)
        : [...prev, section]
    );
  };

  const handleContinue = () => {
    if (permissionLevel === 'selected' && allowedSections.length === 0) {
      setValidationError(
        'Select at least one server-supported section to continue.'
      );
      return;
    }
    setValidationError(null);
    setDraftSaved(false);
    onContinuePress?.(buildPayload());
  };

  const handleSaveDraft = () => {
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
            accessibilityLabel="Back to Protected Viewing Setup"
          >
            <Ionicons name="chevron-back" size={18} color="#0056A2" />
            <Text style={styles.backButtonText}>Back</Text>
          </TouchableOpacity>

          <View style={styles.pageIntro}>
            <Text style={styles.eyebrow}>BR-7 · PROTECTED VIEWING</Text>
            <Text style={styles.pageTitle}>Data visibility</Text>
            <Text style={styles.pageSubtitle}>
              Choose the server-enforced visibility scope for this protected
              viewer.
            </Text>
          </View>

          <View style={styles.stepSection}>
            <Text style={styles.stepLabel}>Step 2 of 3 · Data visibility</Text>
            <View style={styles.stepProgressRow}>
              <View style={[styles.stepSegment, styles.stepSegmentActive]} />
              <View style={[styles.stepSegment, styles.stepSegmentActive]} />
              <View style={styles.stepSegment} />
            </View>
          </View>

          {/* CONTEXT CARD */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardIconBox}>
                <Ionicons name="eye-outline" size={17} color="#0056A2" />
              </View>
              <Text style={styles.cardTitle}>Viewing context</Text>
            </View>

            <View style={styles.divider} />

            <View style={styles.detailsList}>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Vehicle</Text>
                <Text style={styles.detailValue}>
                  {step1Data?.vehicle || 'Not selected'}
                </Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Recipient</Text>
                <Text style={styles.detailValue}>
                  {step1Data?.recipientName || 'Not specified'}
                </Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Purpose</Text>
                <Text style={styles.detailValue}>
                  {step1Data?.purpose || 'Not specified'}
                </Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Expires</Text>
                <Text style={[styles.detailValue, styles.detailAccentValue]}>
                  {step1Data?.expiresIn || '48 hours'}
                </Text>
              </View>
            </View>
          </View>

          {countsError ? (
            <InlineNotice
              tone="warning"
              message={countsError}
              actionLabel="Retry"
              onAction={loadCounts}
            />
          ) : null}

          {/* SERVER VISIBILITY LEVEL */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardIconBox}>
                <Ionicons
                  name="shield-checkmark-outline"
                  size={17}
                  color="#0056A2"
                />
              </View>
              <Text style={styles.cardTitle}>Visibility level</Text>
            </View>

            <View style={styles.divider} />

            {VISIBILITY_LEVELS.map((opt, idx) => {
              const selected = permissionLevel === opt.level;
              return (
                <View key={opt.level}>
                  <TouchableOpacity
                    style={[
                      styles.levelOption,
                      selected ? styles.levelOptionSelected : null,
                    ]}
                    onPress={() => {
                      setPermissionLevel(opt.level);
                      setDraftSaved(false);
                      setValidationError(null);
                    }}
                    activeOpacity={0.8}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                  >
                    <View style={styles.levelTopRow}>
                      <View
                        style={[
                          styles.radioOuter,
                          selected ? styles.radioOuterSelected : null,
                        ]}
                      >
                        {selected ? <View style={styles.radioInner} /> : null}
                      </View>

                      <Text style={styles.levelTitle}>{opt.title}</Text>

                      {opt.badge ? (
                        <View style={styles.recommendedPill}>
                          <Text style={styles.recommendedPillText}>
                            {opt.badge}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    <Text style={styles.levelSubtitle}>{opt.subtitle}</Text>
                  </TouchableOpacity>
                  {idx < VISIBILITY_LEVELS.length - 1 ? (
                    <View style={styles.optionGap} />
                  ) : null}
                </View>
              );
            })}
          </View>

          {/* CANONICAL SECTIONS (WHEN SELECTED MODE) */}
          {permissionLevel === 'selected' ? (
            <View style={styles.card}>
              <View style={styles.cardHeaderSpread}>
                <View style={styles.cardHeaderRow}>
                  <View style={styles.cardIconBox}>
                    <Ionicons
                      name="folder-open-outline"
                      size={17}
                      color="#0056A2"
                    />
                  </View>
                  <Text style={styles.cardTitle}>Allowed sections</Text>
                </View>

                {loadingCounts ? (
                  <ActivityIndicator size="small" color="#0056A2" />
                ) : null}
              </View>

              <View style={styles.divider} />

              {CANONICAL_SHARE_SECTIONS.map((sec, idx) => {
                const isChecked = allowedSections.includes(sec.key);
                const count =
                  sec.key === 'services' ? serviceCount : documentCount;
                return (
                  <View key={sec.key}>
                    <TouchableOpacity
                      style={styles.recordRow}
                      onPress={() => handleToggleSection(sec.key)}
                      activeOpacity={0.78}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: isChecked }}
                    >
                      <View
                        style={[
                          styles.recordIconBox,
                          isChecked ? styles.recordIconBoxActive : null,
                        ]}
                      >
                        <Ionicons
                          name={
                            sec.key === 'services'
                              ? 'construct-outline'
                              : 'document-attach-outline'
                          }
                          size={17}
                          color={isChecked ? '#0056A2' : '#64748b'}
                        />
                      </View>

                      <View style={styles.recordTextCol}>
                        <View style={styles.sectionTitleRow}>
                          <Text style={styles.toggleTitle}>{sec.title}</Text>
                          {count !== null ? (
                            <View style={styles.countChip}>
                              <Text style={styles.countChipText}>
                                {count} {count === 1 ? 'item' : 'items'}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={styles.toggleDescription}>
                          {sec.description}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.checkboxBox,
                          isChecked ? styles.checkboxBoxChecked : null,
                        ]}
                      >
                        {isChecked ? (
                          <Ionicons name="checkmark" size={14} color="#ffffff" />
                        ) : null}
                      </View>
                    </TouchableOpacity>
                    {idx < CANONICAL_SHARE_SECTIONS.length - 1 ? (
                      <View style={styles.rowDivider} />
                    ) : null}
                  </View>
                );
              })}
            </View>
          ) : null}

          {/* ALWAYS-ON SERVER PROTECTION NOTICE */}
          <View style={styles.protectionCard}>
            <View style={styles.protectionHeaderRow}>
              <Ionicons name="lock-closed" size={16} color="#15803d" />
              <Text style={styles.protectionHeaderTitle}>
                Always-on server protection
              </Text>
            </View>
            <Text style={styles.protectionBody}>
              Owner phone number, email address, and account ID are never
              returned by the protected endpoint. Download, print, copy, and
              export controls are enforced as disabled, and every view is
              watermarked and logged in the audit trail.
            </Text>
          </View>

          {/* OPTIONAL NOTES */}
          <View style={styles.card}>
            <Text style={styles.fieldLabel}>OWNER NOTE (OPTIONAL)</Text>
            <TextInput
              style={styles.notesInput}
              value={notes}
              onChangeText={(t) => {
                setNotes(t);
                setDraftSaved(false);
              }}
              placeholder="Add an internal note for your audit record"
              placeholderTextColor="#94a3b8"
              multiline
              numberOfLines={2}
            />
          </View>

          {/* SUMMARY */}
          <View style={styles.summaryCard}>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Permission</Text>
              <Text style={styles.detailAccentValue}>
                {formatPermissionLevelLabel(permissionLevel)}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Viewer will see</Text>
              <Text style={styles.detailValue}>
                {formatAllowedSectionsSummary(permissionLevel, allowedSections)}
              </Text>
            </View>
          </View>

          {validationError ? (
            <InlineNotice tone="error" message={validationError} />
          ) : null}

          {/* ACTIONS */}
          <View style={styles.actionsSection}>
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={handleContinue}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryButtonText}>
                Continue to protected viewer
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
                message="Visibility draft saved for this session."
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
  },
  cardHeaderSpread: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  detailsList: {
    gap: 8,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  detailLabel: {
    fontSize: 12.5,
    color: '#64748b',
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0f172a',
    textAlign: 'right',
    flex: 1,
  },
  detailAccentValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0056A2',
  },
  levelOption: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 12,
    backgroundColor: '#f8fafc',
    gap: 6,
  },
  levelOptionSelected: {
    borderColor: '#0056A2',
    backgroundColor: '#eff6ff',
  },
  levelTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#94a3b8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: {
    borderColor: '#0056A2',
  },
  radioInner: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: '#0056A2',
  },
  levelTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0f172a',
    flex: 1,
  },
  recommendedPill: {
    backgroundColor: '#dcfce7',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  recommendedPillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#15803d',
  },
  levelSubtitle: {
    fontSize: 12.5,
    color: '#475569',
    lineHeight: 17.5,
    paddingLeft: 26,
  },
  optionGap: {
    height: 10,
  },
  recordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 4,
  },
  recordIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordIconBoxActive: {
    backgroundColor: '#e6f0f9',
  },
  recordTextCol: {
    flex: 1,
    gap: 3,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  toggleTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0f172a',
  },
  countChip: {
    backgroundColor: '#eff6ff',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  countChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0056A2',
  },
  toggleDescription: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 17,
  },
  checkboxBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#cbd5e1',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
  },
  checkboxBoxChecked: {
    backgroundColor: '#0056A2',
    borderColor: '#0056A2',
  },
  rowDivider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginVertical: 10,
  },
  protectionCard: {
    backgroundColor: '#f0fdf4',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#bbf7d0',
    gap: 6,
  },
  protectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  protectionHeaderTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#15803d',
  },
  protectionBody: {
    fontSize: 12.5,
    color: '#166534',
    lineHeight: 18,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: '#475569',
    marginBottom: 6,
  },
  notesInput: {
    minHeight: 62,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: '#0f172a',
    textAlignVertical: 'top',
  },
  summaryCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    gap: 8,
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
