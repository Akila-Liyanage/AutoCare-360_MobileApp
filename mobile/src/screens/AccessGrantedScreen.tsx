import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { sharingService } from '../services/sharing.service';
import {
  formatShortDate,
  formatVehicleRefLabel,
  ShareLink,
} from '../types/domain.types';
import {
  formatAllowedSectionsSummary,
  formatPermissionLevelLabel,
  formatShareAccessId,
  mapShareApiErrorMessage,
  resolveEffectiveShareStatus,
} from '../utils/sharing';
import { InlineNotice, NotificationBellButton } from '../components/ui';

export interface AccessGrantedScreenProps {
  shareLink?: ShareLink | null;
  rawToken?: string | null;
  vehicleLabelFallback?: string;
  unreadNotificationsCount?: number;
  onLinkUpdated?: (updated: ShareLink) => void;
  onBackPress?: () => void;
  onDonePress?: () => void;
  onViewDetailsPress?: () => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onHomePress?: () => void;
  onVehiclesPress?: () => void;
  onSharingPress?: () => void;
  onHealthPress?: () => void;
}

export const AccessGrantedScreen: React.FC<AccessGrantedScreenProps> = ({
  shareLink: initialShareLink,
  rawToken,
  vehicleLabelFallback,
  unreadNotificationsCount = 0,
  onLinkUpdated,
  onBackPress,
  onDonePress,
  onNotificationsPress,
  onMenuPress,
  onHomePress,
  onVehiclesPress,
  onSharingPress,
  onHealthPress,
}) => {
  const [link, setLink] = useState<ShareLink | null>(initialShareLink ?? null);
  const [revoking, setRevoking] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const effectiveStatus = resolveEffectiveShareStatus(link);
  const isRevoked = effectiveStatus === 'revoked';
  const isExpired = effectiveStatus === 'expired';
  const isActive = effectiveStatus === 'active';

  const webShareUrlResult = rawToken
    ? sharingService.resolvePublicShareUrl(rawToken)
    : { url: null, error: null };
  const shareUrl = webShareUrlResult.url;
  const webUrlConfigError =
    rawToken && isActive && !shareUrl ? webShareUrlResult.error : null;

  const accessId = formatShareAccessId(link?._id);
  const vehicleText = link
    ? formatVehicleRefLabel(link.vehicleId, vehicleLabelFallback || 'Registered vehicle')
    : vehicleLabelFallback || 'Not available';

  const handleShareAccess = async () => {
    if (!link) return;
    try {
      const lines = [
        'AutoCare 360 Protected Access Permission',
        `Access ID: ${accessId}`,
        `Vehicle: ${vehicleText}`,
        `Permission: ${formatPermissionLevelLabel(link.permissionLevel)}`,
        `Expires: ${formatShortDate(link.expiresAt)}`,
      ];
      if (shareUrl) {
        lines.push(`Secure Link: ${shareUrl}`);
      }
      await Share.share({ message: lines.join('\n') });
    } catch {
      // Safe no-op if native share sheet dismissed
    }
  };

  const handleRevoke = async () => {
    if (!link || revoking || !isActive) return;
    setRevoking(true);
    setErrorMsg(null);
    setStatusNotice(null);
    try {
      const updated = await sharingService.revokeShareLink(link._id);
      setLink(updated);
      onLinkUpdated?.(updated);
      setStatusNotice('Access permission revoked on AutoCare 360.');
    } catch (err) {
      setErrorMsg(
        mapShareApiErrorMessage(
          err,
          'Unable to revoke access permission right now.'
        )
      );
    } finally {
      setRevoking(false);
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
        >
          <Ionicons name="chevron-back" size={18} color="#0056A2" />
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>

        <View style={styles.pageIntro}>
          <Text style={styles.eyebrow}>BR-6 · ACCESS PERMISSIONS</Text>
          <Text style={styles.pageTitle}>
            {isRevoked ? 'Access revoked' : isExpired ? 'Access expired' : 'Access granted'}
          </Text>
          <Text style={styles.pageSubtitle}>
            {isActive
              ? 'Server-enforced access permission has been created and persisted.'
              : 'This permission is no longer active and cannot expose vehicle records.'}
          </Text>
        </View>

        {errorMsg ? (
          <InlineNotice
            tone="error"
            message={errorMsg}
            onDismiss={() => setErrorMsg(null)}
          />
        ) : null}

        {webUrlConfigError ? (
          <InlineNotice tone="warning" message={webUrlConfigError} />
        ) : null}

        {statusNotice ? (
          <InlineNotice
            tone="success"
            message={statusNotice}
            onDismiss={() => setStatusNotice(null)}
          />
        ) : null}

        {!link ? (
          <View style={styles.card}>
            <Text style={styles.emptyTitle}>No persisted permission found</Text>
            <Text style={styles.emptySubtitle}>
              Return to Secure Sharing Hub to create or view active access permissions.
            </Text>
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={() => onDonePress?.()}
            >
              <Text style={styles.primaryButtonText}>Go to Sharing Hub</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <View
              style={[
                styles.heroCard,
                isRevoked || isExpired ? styles.heroCardDanger : null,
              ]}
            >
              <View
                style={[
                  styles.heroIconCircle,
                  isRevoked || isExpired ? { backgroundColor: '#dc2626' } : null,
                ]}
              >
                <Ionicons
                  name={isRevoked || isExpired ? 'close-circle' : 'shield-checkmark'}
                  size={28}
                  color="#ffffff"
                />
              </View>
              <View
                style={[
                  styles.statusBadge,
                  isRevoked || isExpired ? styles.statusBadgeDanger : null,
                ]}
              >
                <Text
                  style={[
                    styles.statusBadgeText,
                    isRevoked || isExpired ? { color: '#dc2626' } : null,
                  ]}
                >
                  {effectiveStatus.toUpperCase()}
                </Text>
              </View>
              <Text style={styles.heroTitle}>{accessId}</Text>
              <Text style={styles.heroHelper}>
                Expires {formatShortDate(link.expiresAt)} · Views: {link.viewCount}
              </Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Permission details</Text>
              <View style={styles.divider} />
              {[
                { label: 'Access ID', value: accessId },
                { label: 'Status', value: effectiveStatus.toUpperCase() },
                { label: 'Vehicle', value: vehicleText },
                { label: 'Recipient', value: link.recipientName || 'Not specified' },
                { label: 'Email', value: link.recipientEmail || 'Not specified' },
                {
                  label: 'Permission tier',
                  value: formatPermissionLevelLabel(link.permissionLevel),
                },
                {
                  label: 'Allowed sections',
                  value: formatAllowedSectionsSummary(
                    link.permissionLevel,
                    link.allowedSections
                  ),
                },
                { label: 'Expires on', value: formatShortDate(link.expiresAt) },
                ...(link.revokedAt
                  ? [{ label: 'Revoked on', value: formatShortDate(link.revokedAt) }]
                  : []),
              ].map((row) => (
                <View key={row.label} style={styles.detailRow}>
                  <Text style={styles.detailLabel}>{row.label}</Text>
                  <Text style={styles.detailValue}>{row.value}</Text>
                </View>
              ))}
            </View>

            {shareUrl && isActive ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>One-time secure access URL</Text>
                <Text style={styles.tokenHint}>
                  For security, the raw token is returned by the backend only once at creation.
                </Text>
                <View style={styles.urlBox}>
                  <Text style={styles.urlText} selectable>
                    {shareUrl}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.secondaryButton}
                  onPress={handleShareAccess}
                  activeOpacity={0.8}
                >
                  <Ionicons name="share-outline" size={16} color="#0056A2" />
                  <Text style={styles.secondaryButtonText}>Share access link</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            <View style={styles.actionsCol}>
              {isActive ? (
                <TouchableOpacity
                  style={[styles.dangerButton, revoking ? { opacity: 0.65 } : null]}
                  onPress={handleRevoke}
                  disabled={revoking}
                  activeOpacity={0.85}
                >
                  {revoking ? (
                    <ActivityIndicator size="small" color="#dc2626" />
                  ) : (
                    <>
                      <Ionicons name="ban-outline" size={16} color="#dc2626" />
                      <Text style={styles.dangerButtonText}>Revoke access</Text>
                    </>
                  )}
                </TouchableOpacity>
              ) : null}

              <TouchableOpacity
                style={styles.primaryButton}
                onPress={() => onDonePress?.()}
                activeOpacity={0.85}
              >
                <Text style={styles.primaryButtonText}>Done</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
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
  heroCard: {
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  heroCardDanger: { backgroundColor: '#fef2f2', borderColor: '#fecaca' },
  heroIconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#16a34a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBadge: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusBadgeDanger: { backgroundColor: '#fee2e2' },
  statusBadgeText: { fontSize: 11, fontWeight: '800', color: '#15803d', letterSpacing: 0.6 },
  heroTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  heroHelper: { fontSize: 12.5, color: '#475569' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 15,
    gap: 10,
  },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  divider: { height: 1, backgroundColor: '#f1f5f9' },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  detailLabel: { fontSize: 12.5, color: '#64748b', fontWeight: '500' },
  detailValue: { flex: 1, textAlign: 'right', fontSize: 12.5, fontWeight: '700', color: '#0f172a' },
  tokenHint: { fontSize: 11.5, color: '#64748b', lineHeight: 16 },
  urlBox: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    padding: 10,
  },
  urlText: { fontSize: 11.5, color: '#0f172a', fontFamily: 'monospace' },
  actionsCol: { gap: 10 },
  primaryButton: {
    minHeight: 46,
    backgroundColor: '#0056A2',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: { fontSize: 14, fontWeight: '700', color: '#ffffff' },
  secondaryButton: {
    minHeight: 42,
    backgroundColor: '#ebf5ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryButtonText: { fontSize: 13, fontWeight: '700', color: '#0056A2' },
  dangerButton: {
    minHeight: 44,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  dangerButtonText: { fontSize: 13.5, fontWeight: '700', color: '#dc2626' },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  emptySubtitle: { fontSize: 12.5, color: '#64748b', lineHeight: 18 },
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

export default AccessGrantedScreen;
