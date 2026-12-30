import React, { useEffect, useState } from 'react';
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

export interface ProtectedAccessReadyScreenProps {
  shareLink?: ShareLink | null;
  rawToken?: string | null;
  vehicleLabelFallback?: string;
  unreadNotificationsCount?: number;
  onLinkUpdated?: (updated: ShareLink) => void;
  onBackPress?: () => void;
  onDonePress?: () => void;
  onViewPassportPress?: () => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onHomePress?: () => void;
  onVehiclesPress?: () => void;
  onSharingPress?: () => void;
  onHealthPress?: () => void;
}

export const ProtectedAccessReadyScreen: React.FC<
  ProtectedAccessReadyScreenProps
> = ({
  shareLink: initialShareLink,
  rawToken,
  vehicleLabelFallback,
  unreadNotificationsCount = 0,
  onLinkUpdated,
  onBackPress,
  onDonePress,
  onViewPassportPress,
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

  useEffect(() => {
    setLink(initialShareLink ?? null);
  }, [initialShareLink]);

  const effectiveStatus = resolveEffectiveShareStatus(link);
  const isRevoked = effectiveStatus === 'revoked';
  const isExpired = effectiveStatus === 'expired';
  const isActive = effectiveStatus === 'active';

  const hasRawToken = Boolean(rawToken && rawToken.trim());
  const webShareUrlResult =
    hasRawToken && rawToken
      ? sharingService.resolvePublicShareUrl(rawToken.trim())
      : { url: null, error: null };
  const shareUrl = webShareUrlResult.url;
  const webUrlConfigError =
    hasRawToken && isActive && !shareUrl ? webShareUrlResult.error : null;

  const accessId = formatShareAccessId(link?._id);
  const vehicleText = link
    ? formatVehicleRefLabel(
        link.vehicleId,
        vehicleLabelFallback || 'Registered vehicle'
      )
    : vehicleLabelFallback || 'Not available';

  const handleShareLink = async () => {
    if (!link) return;
    try {
      const lines = [
        'AutoCare 360 Protected Vehicle Passport',
        `Access ID: ${accessId}`,
        `Vehicle: ${vehicleText}`,
        `Purpose: ${link.purpose || 'Protected verification'}`,
        `Permission: ${formatPermissionLevelLabel(link.permissionLevel)}`,
        `Expires: ${formatShortDate(link.expiresAt)}`,
      ];
      if (shareUrl && isActive) {
        lines.push(`Protected Link: ${shareUrl}`);
      }
      await Share.share({ message: lines.join('\n') });
    } catch {
      // Safe no-op if native share sheet is dismissed
    }
  };

  const handleRevoke = async () => {
    if (!link?._id || revoking || !isActive) return;
    setRevoking(true);
    setErrorMsg(null);
    setStatusNotice(null);
    try {
      const updated = await sharingService.revokeShareLink(link._id);
      const merged: ShareLink = {
        ...link,
        ...updated,
        vehicleId: link.vehicleId,
      };
      setLink(merged);
      onLinkUpdated?.(merged);
      setStatusNotice(
        'Protected viewing access has been revoked on the server. All future public views are blocked (HTTP 403).'
      );
    } catch (err) {
      setErrorMsg(
        mapShareApiErrorMessage(
          err,
          'Unable to revoke protected access right now.'
        )
      );
    } finally {
      setRevoking(false);
    }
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

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => onBackPress?.()}
          activeOpacity={0.7}
          accessibilityLabel="Back to Protected Sharing Overview"
        >
          <Ionicons name="chevron-back" size={18} color="#0056A2" />
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>

        <View style={styles.pageIntro}>
          <Text style={styles.eyebrow}>BR-7 · PROTECTED VIEWING</Text>
          <Text style={styles.pageTitle}>
            {isRevoked
              ? 'Protected access revoked'
              : isExpired
              ? 'Protected access expired'
              : 'Protected access active'}
          </Text>
          <Text style={styles.pageSubtitle}>
            Manage this server-backed protected vehicle passport link.
          </Text>
        </View>

        {!link ? (
          <InlineNotice
            tone="warning"
            message="No protected share link selected. Return to Protected Data Sharing to select or create one."
          />
        ) : (
          <>
            {/* HERO STATUS CARD */}
            <View
              style={[
                styles.successHeroCard,
                isRevoked ? styles.revokedHeroCard : null,
                isExpired ? styles.expiredHeroCard : null,
              ]}
            >
              <View
                style={[
                  styles.heroIconHalo,
                  isRevoked ? styles.heroIconHaloRevoked : null,
                  isExpired ? styles.heroIconHaloExpired : null,
                ]}
              >
                <View
                  style={[
                    styles.heroIconCircle,
                    isRevoked ? styles.heroIconCircleRevoked : null,
                    isExpired ? styles.heroIconCircleExpired : null,
                  ]}
                >
                  <Ionicons
                    name={
                      isRevoked
                        ? 'close-circle'
                        : isExpired
                        ? 'time'
                        : 'shield-checkmark'
                    }
                    size={28}
                    color="#ffffff"
                  />
                </View>
              </View>

              <View
                style={[
                  styles.statusBadge,
                  isRevoked ? styles.revokedBadge : null,
                  isExpired ? styles.expiredBadge : null,
                ]}
              >
                <Text
                  style={[
                    styles.statusBadgeText,
                    isRevoked ? styles.revokedBadgeText : null,
                    isExpired ? styles.expiredBadgeText : null,
                  ]}
                >
                  {isRevoked
                    ? 'Revoked'
                    : isExpired
                    ? 'Expired'
                    : 'Active · Server-enforced'}
                </Text>
              </View>

              <Text style={styles.heroTitle}>{accessId}</Text>
              <Text style={styles.heroHelper}>
                {isRevoked
                  ? 'This link was revoked and can no longer be viewed by any recipient.'
                  : isExpired
                  ? 'This link has passed its expiry date and is locked by the server.'
                  : 'This protected link is stored on the server with SHA-256 token hashing and audit logging.'}
              </Text>
            </View>

            {errorMsg ? (
              <InlineNotice tone="error" message={errorMsg} />
            ) : null}

            {statusNotice ? (
              <InlineNotice tone="success" message={statusNotice} />
            ) : null}

            {/* RECIPIENT & VEHICLE DETAILS */}
            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <View style={styles.cardIconBox}>
                  <Ionicons name="person-outline" size={17} color="#0056A2" />
                </View>
                <Text style={styles.cardTitle}>Access details</Text>
              </View>

              <View style={styles.divider} />

              <View style={styles.detailsList}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Vehicle</Text>
                  <Text style={styles.detailValue}>{vehicleText}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Recipient</Text>
                  <Text style={styles.detailValue}>
                    {link.recipientName || 'Not specified'}
                  </Text>
                </View>
                {link.recipientEmail ? (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Email</Text>
                    <Text style={styles.detailValue}>
                      {link.recipientEmail}
                    </Text>
                  </View>
                ) : null}
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Purpose</Text>
                  <Text style={styles.detailValue}>
                    {link.purpose || 'Protected verification'}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Permission</Text>
                  <Text style={styles.detailAccentValue}>
                    {formatPermissionLevelLabel(link.permissionLevel)}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Visible sections</Text>
                  <Text style={styles.detailValue}>
                    {formatAllowedSectionsSummary(
                      link.permissionLevel,
                      link.allowedSections
                    )}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Expires on</Text>
                  <Text style={styles.detailValue}>
                    {formatShortDate(link.expiresAt)}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Views</Text>
                  <Text style={styles.detailValue}>
                    {link.viewCount}
                    {link.maxViews ? ` / ${link.maxViews}` : ' (unlimited)'}
                  </Text>
                </View>
              </View>
            </View>

            {/* ONE-TIME TOKEN NOTICE */}
            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <View style={styles.cardIconBox}>
                  <Ionicons name="link-outline" size={17} color="#0056A2" />
                </View>
                <Text style={styles.cardTitle}>Protected share token</Text>
              </View>

              <View style={styles.divider} />

              {shareUrl && isActive ? (
                <Text style={styles.tokenHint}>
                  One-time protected web viewer link is ready. Share it directly
                  with the recipient using the button below. For security, the
                  raw token is never stored in plaintext on the server.
                </Text>
              ) : webUrlConfigError ? (
                <Text style={[styles.tokenHint, { color: '#b45309' }]}>
                  {webUrlConfigError}
                </Text>
              ) : (
                <Text style={styles.tokenHint}>
                  {isActive
                    ? 'The raw share token is only returned once at creation because the server stores only its SHA-256 hash. Create a new protected link if you need a fresh shareable URL.'
                    : 'This link is no longer active and cannot be shared.'}
                </Text>
              )}
            </View>

            {/* ACTIONS */}
            <View style={styles.actionsSection}>
              <TouchableOpacity
                style={styles.primaryButton}
                onPress={() => onDonePress?.()}
                activeOpacity={0.85}
              >
                <Ionicons
                  name="checkmark-circle-outline"
                  size={18}
                  color="#ffffff"
                />
                <Text style={styles.primaryButtonText}>Done</Text>
              </TouchableOpacity>

              {hasRawToken ? (
                <TouchableOpacity
                  style={styles.secondaryButton}
                  onPress={() => onViewPassportPress?.()}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name="document-text-outline"
                    size={17}
                    color="#0056A2"
                  />
                  <Text style={styles.secondaryButtonText}>
                    Open live protected viewer
                  </Text>
                </TouchableOpacity>
              ) : null}

              {shareUrl && isActive ? (
                <TouchableOpacity
                  style={styles.shareButton}
                  onPress={handleShareLink}
                  activeOpacity={0.75}
                >
                  <Ionicons name="share-outline" size={16} color="#334155" />
                  <Text style={styles.shareButtonText}>
                    Share protected link
                  </Text>
                </TouchableOpacity>
              ) : null}

              {isActive ? (
                <TouchableOpacity
                  style={[
                    styles.revokeButton,
                    revoking ? styles.disabledButton : null,
                  ]}
                  onPress={handleRevoke}
                  disabled={revoking}
                  activeOpacity={0.75}
                >
                  {revoking ? (
                    <ActivityIndicator size="small" color="#dc2626" />
                  ) : (
                    <Ionicons name="ban-outline" size={15} color="#dc2626" />
                  )}
                  <Text style={styles.revokeButtonText}>
                    {revoking
                      ? 'Revoking protected access...'
                      : 'Revoke protected access'}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </>
        )}
      </ScrollView>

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
  successHeroCard: {
    backgroundColor: '#f0fdf4',
    borderRadius: 16,
    paddingVertical: 20,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#bbf7d0',
    alignItems: 'center',
  },
  revokedHeroCard: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  expiredHeroCard: {
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
  },
  heroIconHalo: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#dcfce7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  heroIconHaloRevoked: {
    backgroundColor: '#fee2e2',
  },
  heroIconHaloExpired: {
    backgroundColor: '#fef3c7',
  },
  heroIconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#15803d',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroIconCircleRevoked: {
    backgroundColor: '#dc2626',
  },
  heroIconCircleExpired: {
    backgroundColor: '#d97706',
  },
  statusBadge: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 8,
  },
  revokedBadge: {
    borderColor: '#fecaca',
  },
  expiredBadge: {
    borderColor: '#fde68a',
  },
  statusBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#15803d',
  },
  revokedBadgeText: {
    color: '#dc2626',
  },
  expiredBadgeText: {
    color: '#b45309',
  },
  heroTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 5,
  },
  heroHelper: {
    fontSize: 13,
    color: '#334155',
    textAlign: 'center',
    lineHeight: 18.5,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: '#e2e8f0',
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
    gap: 9,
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
  tokenHint: {
    fontSize: 12.5,
    color: '#475569',
    lineHeight: 18.5,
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
  shareButton: {
    backgroundColor: '#f8fafc',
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
  shareButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#334155',
  },
  revokeButton: {
    backgroundColor: '#fef2f2',
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#fecaca',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  revokeButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#dc2626',
  },
  disabledButton: {
    opacity: 0.6,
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
