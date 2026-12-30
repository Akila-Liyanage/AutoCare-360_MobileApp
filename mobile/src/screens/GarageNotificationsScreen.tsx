import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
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
import { notificationsService } from '../services/notifications.service';
import { ApiError } from '../types/api.types';
import {
  AppNotification,
  formatShortDate,
  formatVehicleRefLabel,
} from '../types/domain.types';
import {
  InlineNotice,
  InlineRefreshBar,
  NotificationBellButton,
  SkeletonCardList,
} from '../components/ui';
import {
  GARAGE_NOTIFICATION_TYPE_FILTERS,
  getNotificationTypeVisual,
} from '../utils/notifications';

type GarageNotificationStatusFilter = 'All' | 'Unread' | 'Read';

const STATUS_FILTERS: GarageNotificationStatusFilter[] = ['All', 'Unread', 'Read'];

export interface GarageNotificationsScreenProps {
  unreadNotificationsCount?: number;
  onUnreadCountChange?: (count: number) => void;
  onSettingsPress?: () => void;
  onBackPress?: () => void;
  onMenuPress?: () => void;
  onGaragePress?: () => void;
  onVehiclesPress?: () => void;
  onJobsPress?: () => void;
  onBillingPress?: () => void;
}

export const GarageNotificationsScreen: React.FC<
  GarageNotificationsScreenProps
> = ({
  unreadNotificationsCount,
  onUnreadCountChange,
  onSettingsPress,
  onBackPress,
  onMenuPress,
  onGaragePress,
  onVehiclesPress,
  onJobsPress,
  onBillingPress,
}) => {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(
    unreadNotificationsCount ?? 0
  );
  const [hasLoadedOnce, setHasLoadedOnce] = useState<boolean>(false);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState<boolean>(false);
  const [statusFilter, setStatusFilter] =
    useState<GarageNotificationStatusFilter>('All');
  const [typeFilter, setTypeFilter] = useState<string>('');

  const onUnreadCountChangeRef = useRef(onUnreadCountChange);
  onUnreadCountChangeRef.current = onUnreadCountChange;
  const hasLoadedOnceRef = useRef<boolean>(false);
  const inFlightRef = useRef<boolean>(false);

  const loadNotifications = useCallback(async (isRefresh = false) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    if (isRefresh || hasLoadedOnceRef.current) setIsRefreshing(true);
    else setIsInitialLoading(true);
    setErrorMsg(null);
    try {
      const res = await notificationsService.getNotifications();
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
      hasLoadedOnceRef.current = true;
      setHasLoadedOnce(true);
      onUnreadCountChangeRef.current?.(res.unreadCount);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Unable to load garage notifications right now.'
      );
    } finally {
      inFlightRef.current = false;
      setIsInitialLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications(false);
  }, [loadNotifications]);

  const handleToggleRead = async (item: AppNotification) => {
    if (busyId) return;
    setBusyId(item._id);
    setErrorMsg(null);
    try {
      const updated =
        item.status === 'unread'
          ? await notificationsService.markAsRead(item._id)
          : await notificationsService.markAsUnread(item._id);
      setNotifications((prev) => {
        const next = prev.map((n) => (n._id === updated._id ? updated : n));
        const nextUnread = next.filter((n) => n.status === 'unread').length;
        setUnreadCount(nextUnread);
        onUnreadCountChangeRef.current?.(nextUnread);
        return next;
      });
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Unable to update notification status.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDismiss = async (item: AppNotification) => {
    if (busyId) return;
    setBusyId(item._id);
    setErrorMsg(null);
    try {
      await notificationsService.dismissNotification(item._id);
      setNotifications((prev) => {
        const next = prev.filter((n) => n._id !== item._id);
        const nextUnread = next.filter((n) => n.status === 'unread').length;
        setUnreadCount(nextUnread);
        onUnreadCountChangeRef.current?.(nextUnread);
        return next;
      });
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Unable to dismiss notification.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkAllRead = async () => {
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    setErrorMsg(null);
    try {
      await notificationsService.markAllRead();
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, status: 'read' as const }))
      );
      setUnreadCount(0);
      onUnreadCountChangeRef.current?.(0);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'Unable to mark all read.'
      );
    } finally {
      setMarkingAll(false);
    }
  };

  const filteredNotifications = useMemo(() => {
    return notifications.filter((item) => {
      if (statusFilter === 'Unread' && item.status !== 'unread') return false;
      if (statusFilter === 'Read' && item.status !== 'read') return false;
      if (
        typeFilter &&
        item.type.trim().toLowerCase() !== typeFilter.toLowerCase()
      ) {
        return false;
      }
      return true;
    });
  }, [notifications, statusFilter, typeFilter]);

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
          <NotificationBellButton unreadCount={unreadCount} active />
          <TouchableOpacity
            style={styles.headerIconButton}
            onPress={() => onMenuPress?.()}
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
            refreshing={isRefreshing}
            onRefresh={() => loadNotifications(true)}
            tintColor="#0056A2"
          />
        }
      >
        <TouchableOpacity style={styles.backBtn} onPress={() => onBackPress?.()}>
          <Ionicons name="chevron-back" size={18} color="#0056A2" />
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>

        <View style={styles.titleRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>GARAGE ALERTS</Text>
            <Text style={styles.title}>Notifications</Text>
          </View>
        </View>

        <Text style={styles.subtitle}>
          {unreadCount > 0
            ? `${unreadCount} unread workshop notification${unreadCount === 1 ? '' : 's'}`
            : 'All caught up · QR service imports, quotation responses, and workshop alerts.'}
        </Text>

        <View style={styles.actionsBar}>
          {onSettingsPress ? (
            <TouchableOpacity
              style={styles.settingsBtn}
              onPress={onSettingsPress}
              activeOpacity={0.8}
            >
              <Ionicons name="settings-outline" size={14} color="#334155" />
              <Text style={styles.settingsBtnText}>Settings</Text>
            </TouchableOpacity>
          ) : null}

          {unreadCount > 0 ? (
            <TouchableOpacity
              style={styles.markAllBtn}
              onPress={handleMarkAllRead}
              disabled={markingAll}
              activeOpacity={0.8}
            >
              <Ionicons name="checkmark-done-outline" size={14} color="#0056A2" />
              <Text style={styles.markAllBtnText}>
                {markingAll ? 'Updating...' : 'Mark all read'}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Status filters */}
        <View style={styles.statusFilterRow}>
          {STATUS_FILTERS.map((opt) => {
            const active = statusFilter === opt;
            return (
              <Pressable
                key={opt}
                style={[styles.filterChip, active ? styles.filterChipActive : null]}
                onPress={() => setStatusFilter(opt)}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    active ? styles.filterChipTextActive : null,
                  ]}
                >
                  {opt}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Type filter chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.typeFilterRow}
        >
          {GARAGE_NOTIFICATION_TYPE_FILTERS.map((opt) => {
            const active = typeFilter === opt.value;
            return (
              <Pressable
                key={opt.value || 'all-types'}
                style={[styles.filterChip, active ? styles.filterChipActive : null]}
                onPress={() => setTypeFilter(opt.value)}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    active ? styles.filterChipTextActive : null,
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {isRefreshing && hasLoadedOnce ? (
          <InlineRefreshBar label="Updating garage notifications..." />
        ) : null}

        {errorMsg && hasLoadedOnce ? (
          <InlineNotice
            tone="error"
            message={errorMsg}
            actionLabel="Retry"
            onAction={() => loadNotifications(true)}
          />
        ) : null}

        {isInitialLoading && !hasLoadedOnce ? (
          <SkeletonCardList count={3} compact />
        ) : errorMsg && !hasLoadedOnce ? (
          <View style={styles.stateCard}>
            <Ionicons name="alert-circle-outline" size={28} color="#dc2626" />
            <Text style={styles.stateTitle}>Could not load notifications</Text>
            <Text style={styles.stateText}>{errorMsg}</Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => loadNotifications(false)}
            >
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : filteredNotifications.length === 0 ? (
          <View style={styles.stateCard}>
            <Ionicons name="notifications-off-outline" size={30} color="#94a3b8" />
            <Text style={styles.stateTitle}>
              {notifications.length === 0
                ? 'No notifications yet'
                : 'No matching notifications'}
            </Text>
            <Text style={styles.stateText}>
              {notifications.length === 0
                ? 'QR service import confirmations, customer quotation responses, and workshop alerts will appear here.'
                : 'Try clearing the active status or type filter.'}
            </Text>
            {notifications.length > 0 ? (
              <TouchableOpacity
                style={styles.retryBtn}
                onPress={() => {
                  setStatusFilter('All');
                  setTypeFilter('');
                }}
              >
                <Text style={styles.retryBtnText}>Reset filters</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {filteredNotifications.map((item) => {
              const unread = item.status === 'unread';
              const typeVisual = getNotificationTypeVisual(item.type);
              const vehicleText = item.vehicleId
                ? formatVehicleRefLabel(item.vehicleId, '')
                : '';
              const isBusy = busyId === item._id;

              return (
                <TouchableOpacity
                  key={item._id}
                  style={[styles.card, unread ? styles.cardUnread : null]}
                  activeOpacity={0.8}
                  onPress={() => handleToggleRead(item)}
                  disabled={isBusy}
                >
                  <View style={styles.cardRow}>
                    <View
                      style={[
                        styles.typeIconBox,
                        { backgroundColor: typeVisual.bg },
                      ]}
                    >
                      <Ionicons
                        name={typeVisual.icon}
                        size={18}
                        color={typeVisual.color}
                      />
                    </View>
                    <View style={{ flex: 1, gap: 4 }}>
                      <View style={styles.cardTop}>
                        <Text style={styles.cardTitle}>{item.title}</Text>
                        <Text style={styles.cardDate}>
                          {formatShortDate(item.createdAt)}
                        </Text>
                      </View>
                      <Text style={styles.cardMsg}>
                        {vehicleText
                          ? `${vehicleText} · ${item.message}`
                          : item.message}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.cardFooter}>
                    <View style={styles.pillGroup}>
                      <View
                        style={[
                          styles.statusPill,
                          {
                            backgroundColor: typeVisual.bg,
                            borderWidth: 1,
                            borderColor: typeVisual.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusPillText,
                            { color: typeVisual.color },
                          ]}
                        >
                          {typeVisual.label}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.statusPill,
                          unread ? styles.pillUnread : styles.pillRead,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusPillText,
                            unread ? styles.pillTextUnread : styles.pillTextRead,
                          ]}
                        >
                          {unread ? 'UNREAD' : 'READ'}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.rowActions}>
                      <TouchableOpacity
                        onPress={() => handleToggleRead(item)}
                        disabled={isBusy}
                      >
                        <Text style={styles.tapHint}>
                          {unread ? 'Mark read' : 'Mark unread'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleDismiss(item)}
                        disabled={isBusy}
                      >
                        <Text style={styles.dismissText}>Dismiss</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>

      <View style={styles.bottomTabBar}>
        <TouchableOpacity style={styles.tabItem} onPress={() => onGaragePress?.()}>
          <Ionicons name="home-outline" size={20} color="#64748b" />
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
  scrollContent: { padding: 16, paddingBottom: 28, gap: 10 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  backBtnText: { fontSize: 13, fontWeight: '600', color: '#0056A2' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  eyebrow: { fontSize: 11, fontWeight: '700', color: '#0056A2', letterSpacing: 0.7 },
  title: { fontSize: 22, fontWeight: '800', color: '#0f172a' },
  subtitle: { fontSize: 13, color: '#64748b' },
  actionsBar: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  settingsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  settingsBtnText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ebf5ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  markAllBtnText: { fontSize: 12, fontWeight: '700', color: '#0056A2' },
  statusFilterRow: { flexDirection: 'row', gap: 8 },
  typeFilterRow: { gap: 8, paddingRight: 8 },
  filterChip: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  filterChipActive: { backgroundColor: '#0056A2', borderColor: '#0056A2' },
  filterChipText: { fontSize: 11.5, fontWeight: '600', color: '#475569' },
  filterChipTextActive: { color: '#ffffff', fontWeight: '700' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
    gap: 8,
  },
  cardUnread: { borderColor: '#93c5fd', backgroundColor: '#f8fbff' },
  cardRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  typeIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  cardTitle: { flex: 1, fontSize: 14, fontWeight: '700', color: '#0f172a' },
  cardDate: { fontSize: 11.5, color: '#64748b' },
  cardMsg: { fontSize: 12.5, color: '#475569', lineHeight: 18 },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 2,
  },
  pillGroup: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  pillUnread: { backgroundColor: '#ebf5ff' },
  pillRead: { backgroundColor: '#f1f5f9' },
  statusPillText: { fontSize: 10, fontWeight: '700' },
  pillTextUnread: { color: '#0056A2' },
  pillTextRead: { color: '#64748b' },
  rowActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tapHint: { fontSize: 11.5, fontWeight: '600', color: '#0056A2' },
  dismissText: { fontSize: 11.5, fontWeight: '600', color: '#64748b' },
  stateCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  stateTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  stateText: { fontSize: 13, color: '#64748b', textAlign: 'center' },
  retryBtn: {
    backgroundColor: '#0056A2',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  retryBtnText: { fontSize: 13, fontWeight: '700', color: '#ffffff' },
  bottomTabBar: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingVertical: 8,
  },
  tabItem: { flex: 1, alignItems: 'center', gap: 3 },
  tabLabel: { fontSize: 11, fontWeight: '600', color: '#64748b' },
});
