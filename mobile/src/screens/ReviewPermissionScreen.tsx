import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AccessLevelStep1Data } from './AccessLevelScreen';
import { SelectedRecordsStep2Data } from './SelectedRecordsScreen';
import { sharingService } from '../services/sharing.service';
import { ShareLinkCreateResult } from '../types/domain.types';
import {
  buildCreateShareLinkPayload,
  formatAllowedSectionsSummary,
  formatPermissionLevelLabel,
  mapShareApiErrorMessage,
} from '../utils/sharing';
import { InlineNotice, NotificationBellButton } from '../components/ui';

export interface ReviewPermissionScreenProps {
  step1Data?: AccessLevelStep1Data | null;
  step2Data?: SelectedRecordsStep2Data | null;
  unreadNotificationsCount?: number;
  onBackPress?: () => void;
  onEditAccessLevelPress?: () => void;
  onEditSelectedRecordsPress?: () => void;
  onGrantAccessPress?: (created: ShareLinkCreateResult) => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onHomePress?: () => void;
  onVehiclesPress?: () => void;
  onSharingPress?: () => void;
  onHealthPress?: () => void;
}

export const ReviewPermissionScreen: React.FC<ReviewPermissionScreenProps> = ({
  step1Data,
  step2Data,
  unreadNotificationsCount = 0,
  onBackPress,
  onEditAccessLevelPress,
  onEditSelectedRecordsPress,
  onGrantAccessPress,
  onNotificationsPress,
  onMenuPress,
  onHomePress,
  onVehiclesPress,
  onSharingPress,
  onHealthPress,
}) => {
  const [confirmed, setConfirmed] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const vehicleId = step1Data?.vehicleId || '';
  const vehicle = step1Data?.vehicle || 'Not selected';
  const recipientName = step1Data?.recipientName || 'Not provided';
  const recipientEmail = step1Data?.recipientEmail || 'Not provided';
  const permissionLevel = step1Data?.permissionLevel ?? 'selected';
  const expiresIn = step1Data?.expiresIn || '48 hours';
  const allowedSections = step2Data?.allowedSections ?? ['services', 'documents'];
  const savedNote = step2Data?.notes?.trim() || '';

  const handleGrantAccess = async () => {
    if (submitting) return;
    if (!confirmed) {
      setErrorMsg('Please confirm permission settings before granting access.');
      return;
    }
    if (!vehicleId) {
      setErrorMsg('Please select one of your vehicles before granting access.');
      return;
    }
    if (permissionLevel === 'selected' && allowedSections.length === 0) {
      setErrorMsg('Please select at least one record section to share.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const payload = buildCreateShareLinkPayload({
        vehicleId,
        recipientName: step1Data?.recipientName,
        recipientEmail: step1Data?.recipientEmail,
        purpose: 'Access permission',
        permissionLevel,
        allowedSections,
        expiresIn,
        notes: savedNote,
      });
      const created = await sharingService.createShareLink(payload);
      onGrantAccessPress?.(created);
    } catch (err) {
      setErrorMsg(
        mapShareApiErrorMessage(
          err,
          'Unable to create access permission right now. Please try again.'
        )
      );
    } finally {
      setSubmitting(false);
    }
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

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => onBackPress?.()}
          activeOpacity={0.7}
          disabled={submitting}
        >
          <Ionicons name="chevron-back" size={18} color="#0056A2" />
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>

        <View style={styles.pageIntro}>
          <Text style={styles.eyebrow}>BR-6 · ACCESS PERMISSIONS</Text>
          <Text style={styles.pageTitle}>Review permission</Text>
          <Text style={styles.pageSubtitle}>
            Confirm details before persisting a server-enforced secure access link.
          </Text>
        </View>

        <View style={styles.stepSection}>
          <Text style={styles.stepLabel}>Step 3 of 3 · Review &amp; create</Text>
          <View style={styles.stepProgressRow}>
            <View style={[styles.stepSegment, styles.stepSegmentActive]} />
            <View style={[styles.stepSegment, styles.stepSegmentActive]} />
            <View style={[styles.stepSegment, styles.stepSegmentActive]} />
          </View>
        </View>

        {errorMsg ? (
          <InlineNotice
            tone="error"
            message={errorMsg}
            onDismiss={() => setErrorMsg(null)}
          />
        ) : null}

        <View style={styles.card}>
          <View style={styles.cardHeaderSpread}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardIconBox}>
                <Ionicons name="person-outline" size={17} color="#0056A2" />
              </View>
              <Text style={styles.cardTitle}>Recipient &amp; vehicle</Text>
            </View>
            <TouchableOpacity
              onPress={() => onEditAccessLevelPress?.()}
              disabled={submitting}
            >
              <Text style={styles.editLinkText}>Edit</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.divider} />

          {[
            { label: 'Name / entity', value: recipientName },
            { label: 'Email', value: recipientEmail },
            { label: 'Vehicle', value: vehicle },
            {
              label: 'Permission tier',
              value: formatPermissionLevelLabel(permissionLevel),
              accent: true,
            },
            { label: 'Duration', value: expiresIn },
          ].map((row) => (
            <View key={row.label} style={styles.detailRow}>
              <Text style={styles.detailLabel}>{row.label}</Text>
              <Text
                style={[
                  styles.detailValue,
                  row.accent ? { color: '#0056A2' } : null,
                ]}
              >
                {row.value}
              </Text>
            </View>
          ))}
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeaderSpread}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardIconBox}>
                <Ionicons name="folder-open-outline" size={17} color="#0056A2" />
              </View>
              <Text style={styles.cardTitle}>Permitted sections</Text>
            </View>
            <TouchableOpacity
              onPress={() => onEditSelectedRecordsPress?.()}
              disabled={submitting}
            >
              <Text style={styles.editLinkText}>Edit</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.divider} />

          <Text style={styles.scopeText}>
            {formatAllowedSectionsSummary(permissionLevel, allowedSections)}
          </Text>

          {savedNote ? (
            <View style={styles.noteBox}>
              <Text style={styles.noteLabel}>Note</Text>
              <Text style={styles.noteValue}>{savedNote}</Text>
            </View>
          ) : null}
        </View>

        <TouchableOpacity
          style={styles.confirmRow}
          onPress={() => {
            setConfirmed((prev) => !prev);
            setErrorMsg(null);
          }}
          disabled={submitting}
          activeOpacity={0.8}
        >
          <Ionicons
            name={confirmed ? 'checkbox' : 'square-outline'}
            size={22}
            color={confirmed ? '#0056A2' : '#94a3b8'}
          />
          <Text style={styles.confirmText}>
            I confirm granting time-limited, read-only access to the selected records for this vehicle.
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.primaryButton,
            submitting ? styles.primaryButtonDisabled : null,
          ]}
          onPress={handleGrantAccess}
          disabled={submitting}
          activeOpacity={0.85}
        >
          {submitting ? (
            <ActivityIndicator color="#ffffff" size="small" />
          ) : (
            <>
              <Ionicons name="shield-checkmark-outline" size={17} color="#ffffff" />
              <Text style={styles.primaryButtonText}>Grant access</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>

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
    gap: 10,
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
  editLinkText: { fontSize: 13, fontWeight: '700', color: '#0056A2' },
  divider: { height: 1, backgroundColor: '#f1f5f9' },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  detailLabel: { fontSize: 12.5, color: '#64748b', fontWeight: '500' },
  detailValue: { flex: 1, textAlign: 'right', fontSize: 13, fontWeight: '700', color: '#0f172a' },
  scopeText: { fontSize: 13, color: '#334155', lineHeight: 19, fontWeight: '600' },
  noteBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 10,
    gap: 3,
  },
  noteLabel: { fontSize: 11, fontWeight: '700', color: '#64748b' },
  noteValue: { fontSize: 12.5, color: '#334155', lineHeight: 18 },
  confirmRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 12,
  },
  confirmText: { flex: 1, fontSize: 12.5, color: '#334155', lineHeight: 18 },
  primaryButton: {
    minHeight: 46,
    backgroundColor: '#0056A2',
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryButtonDisabled: { opacity: 0.65 },
  primaryButtonText: { fontSize: 14, fontWeight: '700', color: '#ffffff' },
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

export default ReviewPermissionScreen;
