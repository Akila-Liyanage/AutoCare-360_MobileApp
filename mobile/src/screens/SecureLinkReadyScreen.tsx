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
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { SecureLinkStep1Data } from './SecureLinkRecipientScreen';
import { SecureLinkStep2Data } from './SecureLinkProtectionScreen';
import { VehicleItem } from './VehiclesScreen';
import { sharingService } from '../services/sharing.service';
import {
  formatShortDate,
  formatVehicleRefLabel,
  ShareLink,
  ShareLinkCreateResult,
} from '../types/domain.types';
import {
  formatAllowedSectionsSummary,
  formatPermissionLevelLabel,
  formatShareAccessId,
  mapShareApiErrorMessage,
  resolveEffectiveShareStatus,
} from '../utils/sharing';
import { InlineNotice, NotificationBellButton } from '../components/ui';

export interface SecureLinkReadyScreenProps {
  selectedVehicle?: VehicleItem | null;
  step1Data?: SecureLinkStep1Data | null;
  step2Data?: SecureLinkStep2Data | null;
  createdResult?: ShareLinkCreateResult | null;
  existingLink?: ShareLink | null;
  unreadNotificationsCount?: number;
  onLinkUpdated?: (updated: ShareLink) => void;
  onBackPress?: () => void;
  onDonePress?: () => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onHomePress?: () => void;
  onVehiclesPress?: () => void;
  onSharingPress?: () => void;
  onHealthPress?: () => void;
}

export const SecureLinkReadyScreen: React.FC<SecureLinkReadyScreenProps> = ({
  selectedVehicle,
  step1Data,
  createdResult,
  existingLink,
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
  const initialLink = existingLink ?? createdResult?.shareLink ?? null;
  const rawToken = existingLink ? null : createdResult?.rawToken ?? null;

  const [shareLink, setShareLink] = useState<ShareLink | null>(initialLink);
  const [revoking, setRevoking] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [linkShared, setLinkShared] = useState<boolean>(false);

  useEffect(() => {
    setShareLink(existingLink ?? createdResult?.shareLink ?? null);
  }, [existingLink, createdResult]);

  const effectiveStatus = resolveEffectiveShareStatus(shareLink);
  const isRevoked = effectiveStatus === 'revoked';
  const isExpired = effectiveStatus === 'expired';
  const isActive = effectiveStatus === 'active';

  const webUrlResult = rawToken
    ? sharingService.resolvePublicShareUrl(rawToken)
    : { url: null, error: null };
  const shareUrl = webUrlResult.url;
  const webUrlConfigError =
    rawToken && isActive && !shareUrl ? webUrlResult.error : null;

  const accessId = formatShareAccessId(shareLink?._id);
  const recipientName =
    shareLink?.recipientName || step1Data?.recipientName || 'Not specified';
  const recipientEmail =
    shareLink?.recipientEmail || step1Data?.recipientEmail || 'Not specified';
  const vehicleLabel = shareLink
    ? formatVehicleRefLabel(
        shareLink.vehicleId,
        step1Data?.vehicle ||
          (selectedVehicle
            ? `${selectedVehicle.registration} · ${selectedVehicle.name}`
            : 'Registered vehicle')
      )
    : step1Data?.vehicle || 'Not specified';
  const maxViews = shareLink?.maxViews ? String(shareLink.maxViews) : 'Unlimited';

  const handleShareLink = async () => {
    if (!shareUrl || !isActive) return;
    try {
      await Share.share({
        message: [
          `AutoCare 360 Protected Vehicle Passport (${accessId})`,
          `Vehicle: ${vehicleLabel}`,
          `Expires: ${formatShortDate(shareLink?.expiresAt)}`,
          `View Link: ${shareUrl}`,
        ].join('\n'),
      });
      setLinkShared(true);
    } catch {
      // Safe no-op if native share sheet is dismissed
    }
  };

  const handleRevokeLink = async () => {
    if (!shareLink?._id || revoking || !isActive) return;
    setRevoking(true);
    setErrorMsg(null);
    try {
      const updated = await sharingService.revokeShareLink(shareLink._id);
      const merged: ShareLink = {
        ...shareLink,
        ...updated,
        vehicleId: shareLink.vehicleId,
      };
      setShareLink(merged);
      setLinkShared(false);
      onLinkUpdated?.(merged);
    } catch (err) {
      setErrorMsg(
        mapShareApiErrorMessage(
          err,
          'Unable to revoke share link. Please try again.'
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
          accessibilityLabel="Back"
        >
          <Ionicons name="chevron-back" size={18} color="#0056A2" />
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>

        <View style={styles.pageIntro}>
          <Text style={styles.eyebrow}>BR-5 · SECURE LINK</Text>
          <Text style={styles.pageTitle}>
            {isRevoked
              ? 'Link revoked'
              : isExpired
              ? 'Link expired'
              : 'Link ready'}
          </Text>
          <Text style={styles.pageSubtitle}>
            {isActive
              ? 'Your server-backed vehicle passport link is active.'
              : 'This link is no longer active and cannot expose vehicle records.'}
          </Text>
        </View>

        <View style={styles.stepSection}>
          <Text style={styles.stepLabel}>Step 3 of 3 · Link ready</Text>
          <View style={styles.stepProgressRow}>
            <View style={[styles.stepSegment, styles.stepSegmentActive]} />
            <View style={[styles.stepSegment, styles.stepSegmentActive]} />
            <View style={[styles.stepSegment, styles.stepSegmentActive]} />
          </View>
        </View>

        {!shareLink ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>No share link loaded</Text>
            <Text style={[styles.detailLabel, { marginTop: 6 }]}>
              Return to Secure Sharing Hub to select an existing link or create
              a new one.
            </Text>
            <TouchableOpacity
              style={[styles.primaryButton, { marginTop: 14 }]}
              onPress={() => onDonePress?.()}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryButtonText}>Go to Sharing Hub</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {webUrlConfigError ? (
              <InlineNotice tone="warning" message={webUrlConfigError} />
            ) : null}

            {errorMsg ? (
              <InlineNotice
                tone="error"
                message={errorMsg}
                onDismiss={() => setErrorMsg(null)}
              />
            ) : null}

            {/* SECURE LINK HERO CARD */}
            <LinearGradient
              colors={
                isRevoked || isExpired
                  ? ['#475569', '#334155']
                  : ['#003566', '#004684', '#0056A2']
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.linkHeroCard}
            >
              <View style={styles.linkHeroTopRow}>
                <View
                  style={[
                    styles.createdPill,
                    !isActive ? styles.revokedPill : null,
                  ]}
                >
                  <Ionicons
                    name={isActive ? 'checkmark-circle' : 'close-circle'}
                    size={13}
                    color={isActive ? '#15803d' : '#dc2626'}
                  />
                  <Text
                    style={[
                      styles.createdPillText,
                      !isActive ? styles.revokedPillText : null,
                    ]}
                  >
                    {isRevoked
                      ? 'Revoked'
                      : isExpired
                      ? 'Expired'
                      : `Active · ${accessId}`}
                  </Text>
                </View>

                <View style={styles.heroIconBadge}>
                  <Ionicons name="link-outline" size={18} color="#bae6fd" />
                </View>
              </View>

              <View style={styles.urlBox}>
                <Ionicons name="lock-closed" size={15} color="#bae6fd" />
                <Text style={styles.urlText} numberOfLines={3}>
                  {shareUrl && isActive
                    ? shareUrl
                    : webUrlConfigError
                    ? 'External web URL unavailable until EXPO_PUBLIC_WEB_BASE_URL is configured.'
                    : `Access ID ${accessId} (raw share token is shown once at creation)`}
                </Text>
              </View>

              {shareUrl && isActive ? (
                <TouchableOpacity
                  style={styles.copyButton}
                  onPress={handleShareLink}
                  activeOpacity={0.85}
                >
                  <Ionicons
                    name={linkShared ? 'checkmark-circle' : 'share-outline'}
                    size={16}
                    color={linkShared ? '#15803d' : '#004684'}
                  />
                  <Text
                    style={[
                      styles.copyButtonText,
                      linkShared ? styles.copyButtonTextCopied : null,
                    ]}
                  >
                    {linkShared ? 'Link shared' : 'Share web viewer link'}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </LinearGradient>

            {/* RECIPIENT SUMMARY */}
            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <View style={styles.cardIconBox}>
                  <Ionicons name="person-outline" size={17} color="#0056A2" />
                </View>
                <Text style={styles.cardTitle}>Recipient &amp; vehicle</Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.detailsList}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Name / entity</Text>
                  <Text style={styles.detailValue}>{recipientName}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Email</Text>
                  <Text style={styles.detailValue}>{recipientEmail}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Vehicle</Text>
                  <Text style={styles.detailValue}>{vehicleLabel}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Visible scope</Text>
                  <Text style={styles.detailValue}>
                    {formatAllowedSectionsSummary(
                      shareLink.permissionLevel,
                      shareLink.allowedSections
                    )}
                  </Text>
                </View>
              </View>
            </View>

            {/* ACCESS STATUS */}
            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <View style={styles.cardIconBox}>
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={17}
                    color="#0056A2"
                  />
                </View>
                <Text style={styles.cardTitle}>Server access status</Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.detailsList}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Status</Text>
                  <Text
                    style={[
                      styles.detailValue,
                      isActive ? styles.statusActive : styles.statusRevoked,
                    ]}
                  >
                    {effectiveStatus.toUpperCase()}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Permission level</Text>
                  <Text style={styles.detailValue}>
                    {formatPermissionLevelLabel(shareLink.permissionLevel)}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Views used</Text>
                  <Text style={styles.detailValue}>
                    {shareLink.viewCount} / {maxViews}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Expires on</Text>
                  <Text style={styles.detailValue}>
                    {formatShortDate(shareLink.expiresAt)}
                  </Text>
                </View>
              </View>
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

              {isActive ? (
                <TouchableOpacity
                  style={[
                    styles.revokeButton,
                    revoking ? styles.disabledButton : null,
                  ]}
                  onPress={handleRevokeLink}
                  disabled={revoking}
                  activeOpacity={0.8}
                >
                  {revoking ? (
                    <ActivityIndicator size="small" color="#dc2626" />
                  ) : (
                    <Ionicons name="ban-outline" size={16} color="#dc2626" />
                  )}
                  <Text style={styles.revokeButtonText}>
                    {revoking ? 'Revoking...' : 'Revoke link'}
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
  linkHeroCard: {
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  linkHeroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  createdPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#f0fdf4',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  revokedPill: {
    backgroundColor: '#fef2f2',
  },
  createdPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#15803d',
  },
  revokedPillText: {
    color: '#dc2626',
  },
  heroIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  urlBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(0,0,0,0.2)',
    borderRadius: 10,
    padding: 11,
  },
  urlText: {
    flex: 1,
    fontSize: 12.5,
    color: '#ffffff',
    fontWeight: '600',
  },
  copyButton: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  copyButtonText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#004684',
  },
  copyButtonTextCopied: {
    color: '#15803d',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 15,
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
    fontSize: 15,
    fontWeight: '800',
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
    gap: 12,
  },
  detailLabel: {
    fontSize: 12.5,
    color: '#64748b',
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
    textAlign: 'right',
    flex: 1,
  },
  statusActive: {
    color: '#15803d',
  },
  statusRevoked: {
    color: '#dc2626',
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
