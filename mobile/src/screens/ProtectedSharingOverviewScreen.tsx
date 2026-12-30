import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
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

export interface ProtectedSharingOverviewScreenProps {
  unreadNotificationsCount?: number;
  onBackPress?: () => void;
  onSetupProtectedViewingPress?: () => void;
  onActiveProtectedAccessPress?: (link: ShareLink) => void;
  onViewSharingHubPress?: () => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onHomePress?: () => void;
  onVehiclesPress?: () => void;
  onSharingPress?: () => void;
  onHealthPress?: () => void;
}

interface ProtectionControlItem {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
}

const PROTECTION_CONTROLS: ProtectionControlItem[] = [
  {
    id: 'selective-visibility',
    icon: 'eye-outline',
    title: 'Server-enforced visibility',
    description:
      'Only authorized sections are serialized by the server; owner contact PII is always stripped.',
  },
  {
    id: 'watermarked-viewer',
    icon: 'shield-checkmark-outline',
    title: 'Watermarked read-only viewer',
    description:
      'Every protected view carries recipient watermark metadata and blocks download, print, and export.',
  },
  {
    id: 'time-limited-access',
    icon: 'time-outline',
    title: 'Time-limited & view-capped',
    description:
      'Access expires automatically on schedule or when maximum views are reached.',
  },
  {
    id: 'instant-revocation',
    icon: 'ban-outline',
    title: 'Instant revocation & audit trail',
    description:
      'Revoking a link immediately blocks public access (HTTP 403) and logs every access attempt.',
  },
];

export const ProtectedSharingOverviewScreen: React.FC<
  ProtectedSharingOverviewScreenProps
> = ({
  unreadNotificationsCount = 0,
  onBackPress,
  onSetupProtectedViewingPress,
  onActiveProtectedAccessPress,
  onViewSharingHubPress,
  onNotificationsPress,
  onMenuPress,
  onHomePress,
  onVehiclesPress,
  onSharingPress,
  onHealthPress,
}) => {
  const [links, setLinks] = useState<ShareLink[]>([]);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const loadShareLinks = useCallback(async (mode: 'initial' | 'refresh') => {
    if (mode === 'initial') {
      setIsInitialLoading(true);
    } else {
      setIsRefreshing(true);
    }
    setErrorMsg(null);
    try {
      const fetched = await sharingService.getShareLinks();
      setLinks(fetched);
    } catch (err) {
      setErrorMsg(
        mapShareApiErrorMessage(
          err,
          'Unable to load your protected viewing links.'
        )
      );
    } finally {
      setIsInitialLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadShareLinks('initial');
  }, [loadShareLinks]);

  const activeLinks = useMemo(
    () => links.filter((l) => resolveEffectiveShareStatus(l) === 'active'),
    [links]
  );

  const inactiveLinks = useMemo(
    () => links.filter((l) => resolveEffectiveShareStatus(l) !== 'active'),
    [links]
  );

  const latestActive = activeLinks[0] ?? null;

  const handleRevoke = async (link: ShareLink) => {
    if (!link._id || revokingId) return;
    setRevokingId(link._id);
    setErrorMsg(null);
    setActionNotice(null);
    try {
      const updated = await sharingService.revokeShareLink(link._id);
      setLinks((prev) =>
        prev.map((item) =>
          item._id === updated._id
            ? { ...item, ...updated, vehicleId: item.vehicleId }
            : item
        )
      );
      setActionNotice(
        `Revoked ${formatShareAccessId(link._id)}. External access is now blocked.`
      );
    } catch (err) {
      setErrorMsg(
        mapShareApiErrorMessage(err, 'Unable to revoke protected access right now.')
      );
    } finally {
      setRevokingId(null);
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

      {/* SCROLLABLE BODY */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => loadShareLinks('refresh')}
            colors={['#0056A2']}
            tintColor="#0056A2"
          />
        }
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => onBackPress?.()}
          activeOpacity={0.7}
          accessibilityLabel="Back to Secure Sharing Hub"
        >
          <Ionicons name="chevron-back" size={18} color="#0056A2" />
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>

        <View style={styles.pageIntro}>
          <Text style={styles.eyebrow}>BR-7 · PROTECTED VIEWING</Text>
          <Text style={styles.pageTitle}>Protected data sharing</Text>
          <Text style={styles.pageSubtitle}>
            Control how selected vehicle records are viewed outside your account
            with server-enforced read-only protection.
          </Text>
        </View>

        {errorMsg ? (
          <InlineNotice
            tone="error"
            message={errorMsg}
            actionLabel="Retry"
            onAction={() => loadShareLinks(links.length ? 'refresh' : 'initial')}
          />
        ) : null}

        {actionNotice ? (
          <InlineNotice tone="success" message={actionNotice} />
        ) : null}

        {/* HERO CARD */}
        <LinearGradient
          colors={['#002B54', '#00427D', '#0056A2']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          <View style={styles.heroTopRow}>
            <View style={styles.heroBadge}>
              <Ionicons name="shield-checkmark" size={13} color="#bae6fd" />
              <Text style={styles.heroBadgeText}>Protected viewing</Text>
            </View>

            <View style={styles.heroIconCircle}>
              <Ionicons name="lock-closed" size={18} color="#ffffff" />
            </View>
          </View>

          <Text style={styles.heroTitle}>
            Share records without exposing your full vehicle history
          </Text>
          <Text style={styles.heroDescription}>
            Choose server-enforced visibility levels, expiry windows, and view
            limits. Revoke any link instantly.
          </Text>
        </LinearGradient>

        {/* CURRENT PROTECTION SUMMARY CARD */}
        <View style={styles.card}>
          <View style={styles.cardHeaderSpread}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardIconBox}>
                <Ionicons
                  name="shield-checkmark-outline"
                  size={17}
                  color="#0056A2"
                />
              </View>
              <Text style={styles.cardTitle}>Current protection</Text>
            </View>

            <View
              style={[
                styles.protectedPill,
                !latestActive ? styles.neutralPill : null,
              ]}
            >
              <View
                style={[
                  styles.protectedDot,
                  !latestActive ? styles.neutralDot : null,
                ]}
              />
              <Text
                style={[
                  styles.protectedPillText,
                  !latestActive ? styles.neutralPillText : null,
                ]}
              >
                {latestActive
                  ? `${activeLinks.length} active`
                  : 'No active links'}
              </Text>
            </View>
          </View>

          <View style={styles.divider} />

          {isInitialLoading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color="#0056A2" />
              <Text style={styles.loadingText}>
                Loading protected sharing status...
              </Text>
            </View>
          ) : latestActive ? (
            <View style={styles.detailsList}>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Latest vehicle</Text>
                <Text style={styles.detailValue}>
                  {formatVehicleRefLabel(latestActive.vehicleId)}
                </Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Permission level</Text>
                <View style={styles.greenStatusChip}>
                  <Ionicons name="checkmark-circle" size={12} color="#15803d" />
                  <Text style={styles.greenStatusText}>
                    {formatPermissionLevelLabel(latestActive.permissionLevel)}
                  </Text>
                </View>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Visible scope</Text>
                <Text style={styles.detailValue}>
                  {formatAllowedSectionsSummary(
                    latestActive.permissionLevel,
                    latestActive.allowedSections
                  )}
                </Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Expires on</Text>
                <View style={styles.blueStatusChip}>
                  <Text style={styles.blueStatusText}>
                    {formatShortDate(latestActive.expiresAt)}
                  </Text>
                </View>
              </View>
            </View>
          ) : (
            <Text style={styles.emptySummaryText}>
              You have no active protected viewing links. Set up protected
              viewing below to generate a time-limited, revocable link.
            </Text>
          )}
        </View>

        {/* ACTIVE PROTECTED ACCESS LIST */}
        <View style={styles.card}>
          <View style={styles.cardHeaderSpread}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardIconBoxSuccess}>
                <Ionicons name="lock-closed-outline" size={17} color="#15803d" />
              </View>
              <Text style={styles.cardTitle}>Active protected access</Text>
            </View>

            <Text style={styles.countBadgeText}>{activeLinks.length}</Text>
          </View>

          <View style={styles.divider} />

          {isInitialLoading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color="#0056A2" />
              <Text style={styles.loadingText}>Fetching active links...</Text>
            </View>
          ) : activeLinks.length === 0 ? (
            <View style={styles.emptyStateBox}>
              <Ionicons name="shield-outline" size={24} color="#94a3b8" />
              <Text style={styles.emptyStateTitle}>
                No active protected access
              </Text>
              <Text style={styles.emptyStateText}>
                Create a protected viewing link to share selected records safely
                with an insurer, buyer, or workshop.
              </Text>
            </View>
          ) : (
            activeLinks.map((link, idx) => {
              const accessId = formatShareAccessId(link._id);
              const isRevoking = revokingId === link._id;
              return (
                <View key={link._id}>
                  <TouchableOpacity
                    style={styles.activeItemContainer}
                    onPress={() => onActiveProtectedAccessPress?.(link)}
                    activeOpacity={0.8}
                    accessibilityLabel={`Open protected access ${accessId}`}
                  >
                    <View style={styles.activeBodyRow}>
                      <View style={styles.activeTextCol}>
                        <View style={styles.activeTitleRow}>
                          <Text style={styles.activeItemTitle} numberOfLines={1}>
                            {link.purpose || 'Protected viewing'}
                          </Text>
                          <View style={styles.activeStatusBadge}>
                            <View style={styles.protectedDot} />
                            <Text style={styles.activeStatusText}>Active</Text>
                          </View>
                        </View>

                        <Text style={styles.activeVehicleText} numberOfLines={1}>
                          {formatVehicleRefLabel(link.vehicleId)}
                        </Text>

                        <View style={styles.activeMetaGroup}>
                          <Text style={styles.metaText} numberOfLines={1}>
                            Recipient:{' '}
                            <Text style={styles.metaStrong}>
                              {link.recipientName ||
                                link.recipientEmail ||
                                'General viewer'}
                            </Text>
                          </Text>
                          <Text style={styles.metaText} numberOfLines={1}>
                            Access ID:{' '}
                            <Text style={styles.metaStrong}>{accessId}</Text> ·{' '}
                            {formatPermissionLevelLabel(link.permissionLevel)}
                          </Text>
                          <Text style={styles.metaText}>
                            Expires: {formatShortDate(link.expiresAt)} · Views:{' '}
                            {link.viewCount}
                            {link.maxViews ? ` / ${link.maxViews}` : ''}
                          </Text>
                        </View>
                      </View>

                      <Ionicons
                        name="chevron-forward"
                        size={19}
                        color="#94a3b8"
                      />
                    </View>
                  </TouchableOpacity>

                  <View style={styles.itemActionsRow}>
                    <TouchableOpacity
                      style={styles.itemViewBtn}
                      onPress={() => onActiveProtectedAccessPress?.(link)}
                      activeOpacity={0.75}
                    >
                      <Ionicons name="eye-outline" size={14} color="#0056A2" />
                      <Text style={styles.itemViewBtnText}>Manage</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.itemRevokeBtn,
                        isRevoking ? styles.disabledBtn : null,
                      ]}
                      onPress={() => handleRevoke(link)}
                      disabled={isRevoking}
                      activeOpacity={0.75}
                    >
                      {isRevoking ? (
                        <ActivityIndicator size="small" color="#dc2626" />
                      ) : (
                        <Ionicons name="ban-outline" size={14} color="#dc2626" />
                      )}
                      <Text style={styles.itemRevokeBtnText}>
                        {isRevoking ? 'Revoking...' : 'Revoke'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {idx < activeLinks.length - 1 ? (
                    <View style={styles.rowDivider} />
                  ) : null}
                </View>
              );
            })
          )}
        </View>

        {/* RECENT REVOKED / EXPIRED LINKS (IF ANY) */}
        {inactiveLinks.length > 0 ? (
          <View style={styles.card}>
            <View style={styles.cardHeaderSpread}>
              <View style={styles.cardHeaderRow}>
                <View style={styles.cardIconBoxMuted}>
                  <Ionicons name="time-outline" size={17} color="#64748b" />
                </View>
                <Text style={styles.cardTitle}>Recent inactive links</Text>
              </View>
              <Text style={styles.countBadgeText}>{inactiveLinks.length}</Text>
            </View>

            <View style={styles.divider} />

            {inactiveLinks.slice(0, 3).map((link, idx) => {
              const effStatus = resolveEffectiveShareStatus(link);
              return (
                <View key={link._id}>
                  <TouchableOpacity
                    style={styles.inactiveRow}
                    onPress={() => onActiveProtectedAccessPress?.(link)}
                    activeOpacity={0.75}
                  >
                    <View style={styles.activeTextCol}>
                      <Text style={styles.inactiveTitle} numberOfLines={1}>
                        {link.purpose || 'Protected viewing'} ·{' '}
                        {formatShareAccessId(link._id)}
                      </Text>
                      <Text style={styles.metaText} numberOfLines={1}>
                        {formatVehicleRefLabel(link.vehicleId)} ·{' '}
                        {link.recipientName || link.recipientEmail || 'Viewer'}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.inactiveStatusPill,
                        effStatus === 'revoked'
                          ? styles.revokedPill
                          : styles.expiredPill,
                      ]}
                    >
                      <Text
                        style={[
                          styles.inactiveStatusText,
                          effStatus === 'revoked'
                            ? styles.revokedPillText
                            : styles.expiredPillText,
                        ]}
                      >
                        {effStatus === 'revoked' ? 'Revoked' : 'Expired'}
                      </Text>
                    </View>
                  </TouchableOpacity>
                  {idx < Math.min(inactiveLinks.length, 3) - 1 ? (
                    <View style={styles.rowDivider} />
                  ) : null}
                </View>
              );
            })}
          </View>
        ) : null}

        {/* PROTECTION CONTROLS CARD */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardIconBox}>
              <Ionicons name="options-outline" size={17} color="#0056A2" />
            </View>
            <Text style={styles.cardTitle}>Server protection controls</Text>
          </View>

          <View style={styles.divider} />

          {PROTECTION_CONTROLS.map((item, idx) => (
            <View key={item.id}>
              <View style={styles.controlRow}>
                <View style={styles.controlIconBox}>
                  <Ionicons name={item.icon} size={17} color="#0056A2" />
                </View>

                <View style={styles.controlTextCol}>
                  <Text style={styles.controlTitle}>{item.title}</Text>
                  <Text style={styles.controlDescription}>
                    {item.description}
                  </Text>
                </View>
              </View>

              {idx < PROTECTION_CONTROLS.length - 1 ? (
                <View style={styles.rowDivider} />
              ) : null}
            </View>
          ))}
        </View>

        {/* PRIMARY & SECONDARY ACTIONS */}
        <View style={styles.actionsSection}>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => onSetupProtectedViewingPress?.()}
            activeOpacity={0.85}
          >
            <Ionicons
              name="shield-checkmark-outline"
              size={18}
              color="#ffffff"
            />
            <Text style={styles.primaryButtonText}>
              Set up protected viewing
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() =>
              onViewSharingHubPress
                ? onViewSharingHubPress()
                : onSharingPress?.()
            }
            activeOpacity={0.8}
          >
            <Ionicons name="share-social-outline" size={17} color="#0056A2" />
            <Text style={styles.secondaryButtonText}>View sharing hub</Text>
          </TouchableOpacity>
        </View>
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
  heroCard: {
    borderRadius: 16,
    padding: 18,
    gap: 10,
    shadowColor: '#002B54',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 4,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(186, 230, 253, 0.35)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  heroBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#e0f2fe',
  },
  heroIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.2,
  },
  heroDescription: {
    fontSize: 13,
    lineHeight: 19,
    color: '#dbeafe',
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
  cardHeaderSpread: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    flexShrink: 1,
  },
  cardIconBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#e6f0f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardIconBoxSuccess: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#dcfce7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardIconBoxMuted: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#f1f5f9',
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
  protectedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  neutralPill: {
    backgroundColor: '#f8fafc',
    borderColor: '#e2e8f0',
  },
  protectedDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#16a34a',
  },
  neutralDot: {
    backgroundColor: '#94a3b8',
  },
  protectedPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#15803d',
  },
  neutralPillText: {
    color: '#64748b',
  },
  countBadgeText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0056A2',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  loadingText: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '500',
  },
  detailsList: {
    gap: 10,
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
  greenStatusChip: {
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
  greenStatusText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#15803d',
  },
  blueStatusChip: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  blueStatusText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0056A2',
  },
  emptySummaryText: {
    fontSize: 13,
    color: '#64748b',
    lineHeight: 19,
  },
  emptyStateBox: {
    alignItems: 'center',
    paddingVertical: 14,
    gap: 6,
  },
  emptyStateTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#334155',
  },
  emptyStateText: {
    fontSize: 12.5,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 18,
  },
  activeItemContainer: {
    paddingVertical: 2,
  },
  activeBodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  activeTextCol: {
    flex: 1,
    gap: 3,
  },
  activeTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  activeItemTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#0f172a',
    flex: 1,
  },
  activeStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  activeStatusText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#15803d',
  },
  activeVehicleText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0056A2',
  },
  activeMetaGroup: {
    gap: 2,
    marginTop: 2,
  },
  metaText: {
    fontSize: 12,
    color: '#64748b',
  },
  metaStrong: {
    fontWeight: '700',
    color: '#334155',
  },
  itemActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  itemViewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  itemViewBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0056A2',
  },
  itemRevokeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  itemRevokeBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#dc2626',
  },
  disabledBtn: {
    opacity: 0.6,
  },
  inactiveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 4,
  },
  inactiveTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#334155',
  },
  inactiveStatusPill: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderWidth: 1,
  },
  revokedPill: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  expiredPill: {
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
  },
  inactiveStatusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  revokedPillText: {
    color: '#dc2626',
  },
  expiredPillText: {
    color: '#b45309',
  },
  controlRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
    paddingVertical: 4,
  },
  controlIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#f0f7ff',
    borderWidth: 1,
    borderColor: '#dbeafe',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  controlTextCol: {
    flex: 1,
    gap: 2,
  },
  controlTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0f172a',
  },
  controlDescription: {
    fontSize: 12.5,
    color: '#64748b',
    lineHeight: 18,
  },
  rowDivider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginVertical: 11,
  },
  actionsSection: {
    gap: 10,
    marginTop: 2,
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
    shadowColor: '#0056A2',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 2,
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
