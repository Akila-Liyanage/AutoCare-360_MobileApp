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
import { notificationsService } from '../services/notifications.service';
import { ApiError } from '../types/api.types';
import { AppNotification, formatShortDate } from '../types/domain.types';
import { InlineNotice, NotificationBellButton } from '../components/ui';

export interface AdminNotificationsScreenProps {
  unreadNotificationsCount?: number;
  onUnreadCountChange?: (count: number) => void;
  onBackPress: () => void;
  onMenuPress?: () => void;
  onDashboardPress?: () => void;
  onUsersPress?: () => void;
  onGaragesPress?: () => void;
  onAuditLogsPress?: () => void;
}

type AdminFilter = 'all' | 'unread';

export const AdminNotificationsScreen: React.FC<
  AdminNotificationsScreenProps
> = ({
  unreadNotificationsCount = 0,
  onUnreadCountChange,
  onBackPress,
  onMenuPress,
  onDashboardPress,
  onUsersPress,
  onGaragesPress,
  onAuditLogsPress,
}) => {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(
    unreadNotificationsCount
  );
  const [filter, setFilter] = useState<AdminFilter>('all');
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [markingAll, setMarkingAll] = useState<boolean>(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadNotifications = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const res = await notificationsService.getNotifications();
        setNotifications(res.notifications);
        setUnreadCount(res.unreadCount);
        onUnreadCountChange?.(res.unreadCount);
      } catch (err) {
        setErrorMsg(
          err instanceof ApiError
            ? err.message
            : 'Unable to load admin notifications right now.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [onUnreadCountChange]
  );

  useEffect(() => {
    loadNotifications(false);
  }, [loadNotifications]);

  const handleMarkAllRead = async () => {
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await notificationsService.markAllRead();
      setNotifications((prev) =>
        prev.map((n) => (n.status === 'unread' ? { ...n, status: 'read' } : n))
      );
      setUnreadCount(res.unreadCount);
      onUnreadCountChange?.(res.unreadCount);
      setStatusMsg('All admin notifications marked as read.');
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Unable to mark all notifications as read.'
      );
    } finally {
      setMarkingAll(false);
    }
  };

  const handleToggleRead = async (item: AppNotification) => {
    if (busyId) return;
    setBusyId(item._id);
    setErrorMsg(null);
    try {
      const updated =
        item.status === 'unread'
          ? await notificationsService.markAsRead(item._id)
          : await notificationsService.markAsUnread(item._id);
      setNotifications((prev) =>
        prev.map((n) => (n._id === item._id ? updated : n))
      );
      const nextCount = Math.max(
        0,
        unreadCount + (item.status === 'unread' ? -1 : 1)
      );
      setUnreadCount(nextCount);
      onUnreadCountChange?.(nextCount);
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

  const confirmDismiss = (item: AppNotification) => {
    if (busyId) return;
    Alert.alert(
      'Dismiss notification',
      `Dismiss "${item.title}" from your admin inbox?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Dismiss',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setBusyId(item._id);
              try {
                await notificationsService.dismissNotification(item._id);
                setNotifications((prev) =>
                  prev.filter((n) => n._id !== item._id)
                );
                if (item.status === 'unread') {
                  const nextCount = Math.max(0, unreadCount - 1);
                  setUnreadCount(nextCount);
                  onUnreadCountChange?.(nextCount);
                }
              } catch (err) {
                setErrorMsg(
                  err instanceof ApiError
                    ? err.message
                    : 'Unable to dismiss notification.'
                );
              } finally {
                setBusyId(null);
              }
            })();
          },
        },
      ]
    );
  };

  const visible = useMemo(
    () =>
      filter === 'unread'
        ? notifications.filter((n) => n.status === 'unread')
        : notifications,
    [notifications, filter]
  );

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
            activeOpacity={0.7}
            accessibilityLabel="Admin menu"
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
            onRefresh={() => loadNotifications(true)}
            tintColor="#0056A2"
          />
        }
      >
        <TouchableOpacity style={styles.backBtn} onPress={onBackPress}>
          <Ionicons name="arrow-back" size={16} color="#0056A2" />
          <Text style={styles.backBtnText}>Back to Admin Dashboard</Text>
        </TouchableOpacity>

        <View style={styles.intro}>
          <Text style={styles.eyebrow}>SYSTEM ADMINISTRATION</Text>
          <Text style={styles.title}>Admin Notifications</Text>
          <Text style={styles.subtitle}>
            Review garage verification alerts, account events, and system
            notices.
          </Text>
        </View>

        <View style={styles.controlsRow}>
          <View style={styles.tabsRow}>
            {(['all', 'unread'] as const).map((t) => {
              const active = filter === t;
              return (
                <Pressable
                  key={t}
                  style={[styles.tabChip, active ? styles.tabChipActive : null]}
                  onPress={() => setFilter(t)}
                >
                  <Text
                    style={[
                      styles.tabChipText,
                      active ? styles.tabChipTextActive : null,
                    ]}
                  >
                    {t === 'all'
                      ? `All (${notifications.length})`
                      : `Unread (${unreadCount})`}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {unreadCount > 0 ? (
            <TouchableOpacity
              style={styles.markAllBtn}
              onPress={handleMarkAllRead}
              disabled={markingAll}
              activeOpacity={0.8}
            >
              <Ionicons name="checkmark-done" size={15} color="#0056A2" />
              <Text style={styles.markAllText}>
                {markingAll ? 'Updating...' : 'Mark all read'}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {errorMsg ? (
          <InlineNotice
            tone="error"
            message={errorMsg}
            actionLabel="Retry"
            onAction={() => loadNotifications(false)}
          />
        ) : null}

        {statusMsg ? (
          <InlineNotice
            tone="success"
            message={statusMsg}
            onDismiss={() => setStatusMsg(null)}
          />
        ) : null}

        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color="#0056A2" />
            <Text style={styles.stateSub}>Loading admin notifications...</Text>
          </View>
        ) : visible.length === 0 ? (
          <View style={styles.stateCard}>
            <Ionicons name="notifications-off-outline" size={28} color="#94a3b8" />
            <Text style={styles.stateTitle}>
              {filter === 'unread'
                ? 'All caught up'
                : 'No admin notifications yet'}
            </Text>
            <Text style={styles.stateSub}>
              New garage verification submissions and administrative alerts will
              appear here automatically.
            </Text>
          </View>
        ) : (
          visible.map((item) => {
            const isUnread = item.status === 'unread';
            const isBusy = busyId === item._id;
            return (
              <View
                key={item._id}
                style={[styles.card, isUnread ? styles.cardUnread : null]}
              >
                <View style={styles.cardTop}>
                  <Text style={styles.itemTitle}>{item.title}</Text>
                  <View
                    style={[
                      styles.priorityBadge,
                      item.priority === 'high'
                        ? styles.priorityHigh
                        : styles.priorityNormal,
                    ]}
                  >
                    <Text
                      style={[
                        styles.priorityText,
                        item.priority === 'high'
                          ? styles.priorityHighText
                          : styles.priorityNormalText,
                      ]}
                    >
                      {(item.priority || 'medium').toUpperCase()}
                    </Text>
                  </View>
                </View>

                <Text style={styles.itemBody}>{item.message}</Text>
                <Text style={styles.itemDate}>
                  {formatShortDate(item.createdAt)} · {item.type.replace(/_/g, ' ')}
                </Text>

                <View style={styles.itemActions}>
                  <TouchableOpacity
                    style={styles.smallBtn}
                    onPress={() => handleToggleRead(item)}
                    disabled={isBusy}
                  >
                    <Ionicons
                      name={isUnread ? 'checkmark-circle-outline' : 'mail-unread-outline'}
                      size={14}
                      color="#0056A2"
                    />
                    <Text style={styles.smallBtnText}>
                      {isUnread ? 'Mark read' : 'Mark unread'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.smallBtn, styles.dismissBtn]}
                    onPress={() => confirmDismiss(item)}
                    disabled={isBusy}
                  >
                    <Ionicons name="close-outline" size={15} color="#dc2626" />
                    <Text style={styles.dismissText}>Dismiss</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <View style={styles.bottomTabBar}>
        <TouchableOpacity style={styles.tabItem} onPress={() => onDashboardPress?.()}>
          <Ionicons name="speedometer-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Dashboard</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => onUsersPress?.()}>
          <Ionicons name="people-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Users</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => onGaragesPress?.()}>
          <Ionicons name="business-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Garages</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => onAuditLogsPress?.()}>
          <Ionicons name="shield-checkmark-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Audit</Text>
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
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  tabsRow: { flexDirection: 'row', gap: 8 },
  tabChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  tabChipActive: { backgroundColor: '#0056A2', borderColor: '#0056A2' },
  tabChipText: { fontSize: 12.5, fontWeight: '600', color: '#475569' },
  tabChipTextActive: { color: '#ffffff', fontWeight: '700' },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#eff6ff',
  },
  markAllText: { fontSize: 12, fontWeight: '700', color: '#0056A2' },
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
  stateSub: { fontSize: 13, color: '#64748b', textAlign: 'center', lineHeight: 19 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 6,
  },
  cardUnread: { borderColor: '#93c5fd', backgroundColor: '#f8fbff' },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  itemTitle: { fontSize: 14.5, fontWeight: '700', color: '#0f172a', flex: 1 },
  priorityBadge: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  priorityHigh: { backgroundColor: '#fef2f2', borderColor: '#fecaca' },
  priorityNormal: { backgroundColor: '#fffbeb', borderColor: '#fde68a' },
  priorityText: { fontSize: 10, fontWeight: '700' },
  priorityHighText: { color: '#dc2626' },
  priorityNormalText: { color: '#b45309' },
  itemBody: { fontSize: 13, color: '#334155', lineHeight: 18.5 },
  itemDate: { fontSize: 11.5, color: '#64748b' },
  itemActions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  smallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  smallBtnText: { fontSize: 12, fontWeight: '700', color: '#0056A2' },
  dismissBtn: { backgroundColor: '#fef2f2', borderColor: '#fecaca' },
  dismissText: { fontSize: 12, fontWeight: '700', color: '#dc2626' },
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
