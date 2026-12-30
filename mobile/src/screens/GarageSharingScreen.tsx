import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { garageService } from '../services/garage.service';
import { ApiError } from '../types/api.types';
import { formatShortDate, GarageShareLink } from '../types/domain.types';
import {
  formatAllowedSectionsSummary,
  formatPermissionLevelLabel,
  formatShareAccessId,
  resolveEffectiveShareStatus,
} from '../utils/sharing';
import { InlineNotice, NotificationBellButton } from '../components/ui';

export interface GarageSharingScreenProps {
  unreadNotificationsCount?: number;
  onBackPress: () => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onGaragePress?: () => void;
  onVehiclesPress?: () => void;
  onJobsPress?: () => void;
  onBillingPress?: () => void;
}

type StatusFilter = 'all' | 'active' | 'revoked' | 'expired';

export const GarageSharingScreen: React.FC<GarageSharingScreenProps> = ({
  unreadNotificationsCount = 0,
  onBackPress,
  onNotificationsPress,
  onMenuPress,
  onGaragePress,
  onVehiclesPress,
  onJobsPress,
  onBillingPress,
}) => {
  const [links, setLinks] = useState<GarageShareLink[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const loadShareLinks = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setErrorMsg(null);
    try {
      const list = await garageService.getShareLinks();
      setLinks(list);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Unable to load workshop share links right now.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadShareLinks(false);
  }, [loadShareLinks]);

  const filteredLinks = useMemo(() => {
    if (statusFilter === 'all') return links;
    return links.filter(
      (link) =>
        resolveEffectiveShareStatus({
          status: link.status,
          expiresAt: link.expiresAt || '',
        }) === statusFilter
    );
  }, [links, statusFilter]);

  const confirmRevoke = (link: GarageShareLink) => {
    if (revokingId) return;
    const accessId = formatShareAccessId(link._id);
    Alert.alert(
      'Revoke workshop share link',
      `Immediately revoke ${accessId}? External viewers will be blocked (HTTP 403) and this action is logged in the audit trail.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Revoke',
          style: 'destructive',
          onPress: () => {
            void executeRevoke(link._id, accessId);
          },
        },
      ]
    );
  };

  const executeRevoke = async (linkId: string, accessId: string) => {
    setRevokingId(linkId);
    setErrorMsg(null);
    setStatusNotice(null);
    try {
      const updated = await garageService.revokeShareLink(linkId);
      setLinks((prev) =>
        prev.map((item) => (item._id === updated._id ? updated : item))
      );
      setStatusNotice(`Revoked ${accessId} on AutoCare 360.`);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Unable to revoke this share link right now.'
      );
    } finally {
      setRevokingId(null);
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
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadShareLinks(true)}
            tintColor="#0056A2"
          />
        }
      >
        <TouchableOpacity style={styles.backBtn} onPress={onBackPress}>
          <Ionicons name="arrow-back" size={16} color="#0056A2" />
          <Text style={styles.backBtnText}>Back to Garage Overview</Text>
        </TouchableOpacity>

        <View style={styles.intro}>
          <Text style={styles.eyebrow}>GARAGE OPERATIONS</Text>
          <Text style={styles.title}>Workshop Share Links</Text>
          <Text style={styles.subtitle}>
            Review and revoke share links created by your verified workshop
            (creator-scoped).
          </Text>
        </View>

        {errorMsg ? (
          <InlineNotice
            tone="error"
            message={errorMsg}
            actionLabel="Retry"
            onAction={() => loadShareLinks(false)}
          />
        ) : null}

        {statusNotice ? (
          <InlineNotice
            tone="success"
            message={statusNotice}
            onDismiss={() => setStatusNotice(null)}
          />
        ) : null}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          {(['all', 'active', 'revoked', 'expired'] as const).map((st) => {
            const active = statusFilter === st;
            return (
              <Pressable
                key={st}
                style={[styles.chip, active ? styles.chipActive : null]}
                onPress={() => setStatusFilter(st)}
              >
                <Text
                  style={[
                    styles.chipText,
                    active ? styles.chipTextActive : null,
                  ]}
                >
                  {st.charAt(0).toUpperCase() + st.slice(1)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color="#0056A2" />
            <Text style={styles.stateSub}>Loading workshop share links...</Text>
          </View>
        ) : filteredLinks.length === 0 ? (
          <View style={styles.stateCard}>
            <Ionicons name="share-social-outline" size={28} color="#94a3b8" />
            <Text style={styles.stateTitle}>No workshop share links</Text>
            <Text style={styles.stateSub}>
              {statusFilter === 'all'
                ? 'No share links have been created under this garage account yet.'
                : `No ${statusFilter} share links found.`}
            </Text>
          </View>
        ) : (
          filteredLinks.map((link) => {
            const effStatus = resolveEffectiveShareStatus({
              status: link.status,
              expiresAt: link.expiresAt || '',
            });
            const isActive = effStatus === 'active';
            const accessId = formatShareAccessId(link._id);
            const vehText = link.vehicle
              ? `${link.vehicle.registrationNumber} · ${link.vehicle.manufacturer} ${link.vehicle.model}`
              : 'Customer Vehicle';
            const isRevoking = revokingId === link._id;

            return (
              <View key={link._id} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.accessId}>{accessId}</Text>
                    <Text style={styles.vehicleLabel}>{vehText}</Text>
                  </View>
                  <View
                    style={[
                      styles.statusPill,
                      isActive
                        ? styles.pillActive
                        : effStatus === 'revoked'
                        ? styles.pillRevoked
                        : styles.pillExpired,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        isActive
                          ? styles.textActive
                          : effStatus === 'revoked'
                          ? styles.textRevoked
                          : styles.textExpired,
                      ]}
                    >
                      {effStatus.toUpperCase()}
                    </Text>
                  </View>
                </View>

                <View style={styles.divider} />

                <View style={styles.metaGrid}>
                  <Text style={styles.metaText}>
                    Permission: {formatPermissionLevelLabel(link.permissionLevel)}
                  </Text>
                  <Text style={styles.metaText}>
                    Scope:{' '}
                    {formatAllowedSectionsSummary(
                      link.permissionLevel,
                      link.allowedSections
                    )}
                  </Text>
                  <Text style={styles.metaText}>
                    Views: {link.viewCount}
                    {link.maxViews ? ` / ${link.maxViews}` : ' (unlimited)'}
                  </Text>
                  <Text style={styles.metaText}>
                    Expires: {formatShortDate(link.expiresAt || undefined)}
                  </Text>
                </View>

                {isActive ? (
                  <TouchableOpacity
                    style={[
                      styles.revokeBtn,
                      isRevoking ? styles.disabledBtn : null,
                    ]}
                    onPress={() => confirmRevoke(link)}
                    disabled={isRevoking}
                    activeOpacity={0.8}
                  >
                    {isRevoking ? (
                      <ActivityIndicator size="small" color="#dc2626" />
                    ) : (
                      <Ionicons name="ban-outline" size={15} color="#dc2626" />
                    )}
                    <Text style={styles.revokeBtnText}>
                      {isRevoking ? 'Revoking...' : 'Revoke share link'}
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            );
          })
        )}
      </ScrollView>

      <View style={styles.bottomTabBar}>
        <TouchableOpacity style={styles.tabItem} onPress={() => onGaragePress?.()}>
          <Ionicons name="business-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Garage</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => onVehiclesPress?.()}>
          <Ionicons name="car-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Vehicles</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => onJobsPress?.()}>
          <Ionicons name="construct-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Jobs</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => onBillingPress?.()}>
          <Ionicons name="receipt-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Billing</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#ffffff' },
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
  headerLogo: { width: 142, height: 36 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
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
  scrollView: { flex: 1, backgroundColor: '#f8fafc' },
  scrollContent: { padding: 16, paddingBottom: 28, gap: 12 },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingVertical: 4,
  },
  backBtnText: { fontSize: 13.5, fontWeight: '700', color: '#0056A2' },
  intro: { gap: 3 },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: '#0056A2',
  },
  title: { fontSize: 23, fontWeight: '800', color: '#0f172a' },
  subtitle: { fontSize: 13.5, color: '#475569', lineHeight: 19 },
  chipsRow: { gap: 8, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  chipActive: { backgroundColor: '#0056A2', borderColor: '#0056A2' },
  chipText: { fontSize: 12.5, fontWeight: '600', color: '#475569' },
  chipTextActive: { color: '#ffffff', fontWeight: '700' },
  stateCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 24,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    gap: 8,
  },
  stateTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  stateSub: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 19,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 10,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  accessId: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  vehicleLabel: { fontSize: 13, fontWeight: '600', color: '#0056A2' },
  statusPill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  pillActive: { backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' },
  pillRevoked: { backgroundColor: '#fef2f2', borderColor: '#fecaca' },
  pillExpired: { backgroundColor: '#fffbeb', borderColor: '#fde68a' },
  statusText: { fontSize: 10.5, fontWeight: '700' },
  textActive: { color: '#15803d' },
  textRevoked: { color: '#dc2626' },
  textExpired: { color: '#b45309' },
  divider: { height: 1, backgroundColor: '#f1f5f9' },
  metaGrid: { gap: 4 },
  metaText: { fontSize: 12.5, color: '#475569' },
  revokeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 10,
    paddingVertical: 10,
  },
  revokeBtnText: { fontSize: 13, fontWeight: '700', color: '#dc2626' },
  disabledBtn: { opacity: 0.6 },
  bottomTabBar: {
    height: 60,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  tabLabel: { fontSize: 11, fontWeight: '600', color: '#64748b' },
});
