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
import { AccessLevelStep1Data } from './AccessLevelScreen';
import { servicesService } from '../services/services.service';
import { documentsService } from '../services/documents.service';
import { ApiError } from '../types/api.types';
import {
  CANONICAL_SHARE_SECTIONS,
  CanonicalShareSection,
  formatPermissionLevelLabel,
} from '../utils/sharing';
import { InlineNotice, NotificationBellButton } from '../components/ui';

export type SelectedRecordsStep2Data = {
  allowedSections: CanonicalShareSection[];
  notes: string;
};

export interface SelectedRecordsScreenProps {
  step1Data?: AccessLevelStep1Data | null;
  unreadNotificationsCount?: number;
  initialDraft?: SelectedRecordsStep2Data | null;
  onBackPress?: (currentDraft: SelectedRecordsStep2Data) => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onContinuePress?: (data: SelectedRecordsStep2Data) => void;
  onSaveDraftPress?: (draft: SelectedRecordsStep2Data) => void;
  onHomePress?: () => void;
  onVehiclesPress?: () => void;
  onSharingPress?: () => void;
  onHealthPress?: () => void;
}

export const SelectedRecordsScreen: React.FC<SelectedRecordsScreenProps> = ({
  step1Data,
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
  const permissionLevel = step1Data?.permissionLevel ?? 'selected';
  const isSelectedMode = permissionLevel === 'selected';

  const [selectedSections, setSelectedSections] = useState<CanonicalShareSection[]>(
    initialDraft?.allowedSections && initialDraft.allowedSections.length > 0
      ? initialDraft.allowedSections
      : ['services', 'documents']
  );
  const [notes, setNotes] = useState<string>(initialDraft?.notes ?? '');
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const [draftSaved, setDraftSaved] = useState<boolean>(false);

  const [serviceCount, setServiceCount] = useState<number | null>(null);
  const [documentCount, setDocumentCount] = useState<number | null>(null);
  const [loadingCounts, setLoadingCounts] = useState<boolean>(false);
  const [countsError, setCountsError] = useState<string | null>(null);

  const loadVehicleRecordCounts = useCallback(async () => {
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
      setDocumentCount(docs.length);
    } catch (err) {
      setCountsError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load available vehicle records right now.'
      );
    } finally {
      setLoadingCounts(false);
    }
  }, [step1Data?.vehicleId]);

  useEffect(() => {
    loadVehicleRecordCounts();
  }, [loadVehicleRecordCounts]);

  const buildPayload = (): SelectedRecordsStep2Data => ({
    allowedSections: isSelectedMode
      ? selectedSections
      : permissionLevel === 'full'
      ? ['services', 'documents']
      : ['services'],
    notes: notes.trim(),
  });

  const handleToggleSection = (key: CanonicalShareSection) => {
    if (!isSelectedMode) return;
    setDraftSaved(false);
    setSelectionError(null);
    setSelectedSections((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const handleContinue = () => {
    if (isSelectedMode && selectedSections.length === 0) {
      setSelectionError(
        'Select at least one canonical section (Service history or Verified documents) to continue.'
      );
      return;
    }
    setSelectionError(null);
    onContinuePress?.(buildPayload());
  };

  const handleSaveDraft = () => {
    setDraftSaved(true);
    onSaveDraftPress?.(buildPayload());
  };

  const getCountMeta = (key: CanonicalShareSection): string => {
    if (loadingCounts) return 'Checking available records...';
    if (key === 'services') {
      return serviceCount !== null
        ? `${serviceCount} service record${serviceCount === 1 ? '' : 's'} available`
        : 'Service history records';
    }
    return documentCount !== null
      ? `${documentCount} vehicle document${documentCount === 1 ? '' : 's'} available`
      : 'Vehicle compliance & service documents';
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
            <Text style={styles.pageTitle}>Selected records</Text>
            <Text style={styles.pageSubtitle}>
              Confirm which server-enforced record sections will be accessible under this permission.
            </Text>
          </View>

          <View style={styles.stepSection}>
            <Text style={styles.stepLabel}>Step 2 of 3 · Record scope</Text>
            <View style={styles.stepProgressRow}>
              <View style={[styles.stepSegment, styles.stepSegmentActive]} />
              <View style={[styles.stepSegment, styles.stepSegmentActive]} />
              <View style={styles.stepSegment} />
            </View>
          </View>

          <View style={styles.summaryCard}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Recipient</Text>
              <Text style={styles.summaryValue} numberOfLines={1}>
                {step1Data?.recipientName || 'Not set'}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Vehicle</Text>
              <Text style={styles.summaryValue} numberOfLines={1}>
                {step1Data?.vehicle || 'Not set'}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Permission tier</Text>
              <Text style={[styles.summaryValue, { color: '#0056A2' }]}>
                {formatPermissionLevelLabel(permissionLevel)} · {step1Data?.expiresIn || '48 hours'}
              </Text>
            </View>
          </View>

          {countsError ? (
            <InlineNotice
              tone="error"
              message={countsError}
              actionLabel="Retry"
              onAction={loadVehicleRecordCounts}
            />
          ) : null}

          <View style={styles.card}>
            <View style={styles.cardHeaderSpread}>
              <View style={styles.cardHeaderRow}>
                <View style={styles.cardIconBox}>
                  <Ionicons name="folder-open-outline" size={17} color="#0056A2" />
                </View>
                <Text style={styles.cardTitle}>Server-enforced sections</Text>
              </View>
              {loadingCounts ? <ActivityIndicator size="small" color="#0056A2" /> : null}
            </View>

            <View style={styles.divider} />

            {!isSelectedMode ? (
              <View style={styles.infoNote}>
                <Ionicons name="lock-closed-outline" size={15} color="#0056A2" />
                <Text style={styles.infoNoteText}>
                  {permissionLevel === 'full'
                    ? 'Full read-only mode automatically includes all service history (with costs) and verified documents.'
                    : 'Limited view mode automatically includes service dates, mileage, and workshop names while strictly hiding costs and documents.'}
                </Text>
              </View>
            ) : null}

            <View style={{ gap: 10 }}>
              {CANONICAL_SHARE_SECTIONS.map((sec) => {
                const isChecked = isSelectedMode
                  ? selectedSections.includes(sec.key)
                  : permissionLevel === 'full' || sec.key === 'services';

                return (
                  <TouchableOpacity
                    key={sec.key}
                    style={[
                      styles.sectionRow,
                      isChecked ? styles.sectionRowSelected : null,
                      !isSelectedMode ? { opacity: 0.8 } : null,
                    ]}
                    onPress={() => handleToggleSection(sec.key)}
                    disabled={!isSelectedMode}
                    activeOpacity={0.8}
                  >
                    <View style={styles.sectionTextCol}>
                      <Text style={styles.sectionTitle}>{sec.title}</Text>
                      <Text style={styles.sectionDesc}>{sec.description}</Text>
                      <Text style={styles.sectionCount}>{getCountMeta(sec.key)}</Text>
                    </View>
                    <Ionicons
                      name={isChecked ? 'checkbox' : 'square-outline'}
                      size={22}
                      color={isChecked ? '#0056A2' : '#94a3b8'}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>

            {selectionError ? (
              <Text style={styles.errorText}>{selectionError}</Text>
            ) : null}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Optional note for this permission</Text>
            <TextInput
              style={styles.notesInput}
              placeholder="Add an optional note stored with this share link..."
              placeholderTextColor="#94a3b8"
              value={notes}
              onChangeText={(val) => {
                setNotes(val);
                setDraftSaved(false);
              }}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />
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
              <Text style={styles.primaryButtonText}>Review permission</Text>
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
  summaryCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 13,
    gap: 6,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  summaryLabel: { fontSize: 12, color: '#64748b', fontWeight: '600' },
  summaryValue: { flex: 1, textAlign: 'right', fontSize: 12.5, fontWeight: '700', color: '#0f172a' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 15,
    gap: 12,
  },
  cardHeaderSpread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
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
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderWidth: 1.2,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 12,
    backgroundColor: '#f8fafc',
  },
  sectionRowSelected: { borderColor: '#0056A2', backgroundColor: '#f0f7ff' },
  sectionTextCol: { flex: 1, gap: 3 },
  sectionTitle: { fontSize: 13.5, fontWeight: '800', color: '#0f172a' },
  sectionDesc: { fontSize: 12, color: '#475569', lineHeight: 17 },
  sectionCount: { fontSize: 11.5, fontWeight: '700', color: '#0056A2', marginTop: 2 },
  errorText: { fontSize: 12, color: '#dc2626', fontWeight: '600' },
  notesInput: {
    minHeight: 78,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#0f172a',
    backgroundColor: '#ffffff',
  },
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

export default SelectedRecordsScreen;
