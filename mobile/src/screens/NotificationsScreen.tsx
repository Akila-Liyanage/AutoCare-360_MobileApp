import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  RefreshControl,
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  Pressable,
  ScrollView,
  Image,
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
  getNotificationTypeVisual,
  OWNER_NOTIFICATION_TYPE_FILTERS,
} from '../utils/notifications';

export type NotificationBadgeType =
  | 'High priority'
  | 'Unread'
  | 'Read'
  | 'Reminder'
  | 'Action required';

type NotificationFilter = 'All' | 'Unread' | 'High priority' | 'Read';

export type NotificationItem = {
  id: string;
  section: 'today' | 'earlier';
  title: string;
  subtitle: string;
  badge: NotificationBadgeType;
  timestamp: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
};

const FILTER_OPTIONS: NotificationFilter[] = [
  'All',
  'Unread',
  'High priority',
  'Read',
];

const getNotificationTheme = (
  item: AppNotification
): {
  bg: string;
  border: string;
  text: string;
  iconBg: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  badgeLabel: string;
} => {
  if (item.priority === 'high') {
    return {
      bg: '#fef2f2',
      border: '#fecaca',
      text: '#dc2626',
      iconBg: '#fef2f2',
      icon: 'alert-circle-outline',
      badgeLabel: item.status === 'unread' ? 'High priority · Unread' : 'High priority',
    };
  }
  if (item.status === 'unread') {
    return {
      bg: '#ebf5ff',
      border: '#bfdbfe',
      text: '#0056A2',
      iconBg: '#ebf5ff',
      icon: 'notifications-outline',
      badgeLabel: 'Unread',
    };
  }
  return {
    bg: '#f0fdf4',
    border: '#bbf7d0',
    text: '#15803d',
    iconBg: '#f0fdf4',
    icon: 'checkmark-circle-outline',
    badgeLabel: 'Read',
  };
};

const isTodayIso = (iso?: string | null): boolean => {
  if (!iso) return false;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
};

export type NotificationsScreenProps = {
  unreadNotificationsCount?: number;
  onUnreadCountChange?: (count: number) => void;
  onSettingsPress?: () => void;
  onHomePress: () => void;
  onVehiclesPress: () => void;
  onRecordsPress: () => void;
  onProfilePress: () => void;
  onSchedulePress?: () => void;
  onMenuPress?: () => void;
};

export const NotificationsScreen: React.FC<NotificationsScreenProps> = ({
  unreadNotificationsCount,
  onUnreadCountChange,
  onSettingsPress,
  onHomePress,
  onVehiclesPress,
  onRecordsPress,
  onProfilePress,
  onSchedulePress,
  onMenuPress,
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
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showFilters, setShowFilters] = useState<boolean>(false);
  const [selectedFilter, setSelectedFilter] = useState<NotificationFilter>('All');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('');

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
          : 'Unable to load notifications right now.'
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
        onUnreadCountChange?.(nextUnread);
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
      onUnreadCountChange?.(0);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Unable to mark all notifications read.'
      );
    } finally {
      setMarkingAll(false);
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
        onUnreadCountChange?.(nextUnread);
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

  const filteredNotifications = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return notifications.filter((item) => {
      if (selectedFilter === 'Unread' && item.status !== 'unread') return false;
      if (selectedFilter === 'Read' && item.status !== 'read') return false;
      if (selectedFilter === 'High priority' && item.priority !== 'high') return false;
      if (
        selectedTypeFilter &&
        item.type.trim().toLowerCase() !== selectedTypeFilter.toLowerCase()
      ) {
        return false;
      }

      if (!query) return true;

      const visualLabel = getNotificationTypeVisual(item.type).label.toLowerCase();
      return (
        item.title.toLowerCase().includes(query) ||
        item.message.toLowerCase().includes(query) ||
        item.type.toLowerCase().includes(query) ||
        visualLabel.includes(query)
      );
    });
  }, [notifications, searchQuery, selectedFilter, selectedTypeFilter]);

  const todayItems = useMemo(
    () => filteredNotifications.filter((item) => isTodayIso(item.createdAt)),
    [filteredNotifications]
  );

  const earlierItems = useMemo(
    () => filteredNotifications.filter((item) => !isTodayIso(item.createdAt)),
    [filteredNotifications]
  );

  const renderNotificationRow = (item: AppNotification, isLast: boolean) => {
    const theme = getNotificationTheme(item);
    const typeVisual = getNotificationTypeVisual(item.type);
    const vehicleText = item.vehicleId
      ? formatVehicleRefLabel(item.vehicleId, '')
      : '';
    const isBusy = busyId === item._id;

    return (
      <View key={item._id}>
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => handleToggleRead(item)}
          disabled={isBusy}
          style={[
            styles.notificationRow,
            isLast ? styles.notificationRowLast : null,
            item.status === 'unread' ? { backgroundColor: '#f8fbff' } : null,
          ]}
        >
          <View style={[styles.notifIconBox, { backgroundColor: typeVisual.bg }]}>
            <Ionicons name={typeVisual.icon} size={18} color={typeVisual.color} />
          </View>

          <View style={styles.notifContentCol}>
            <View style={styles.notifTitleRow}>
              <Text style={styles.notifTitle}>{item.title}</Text>
              <Text style={styles.notifTime}>{formatShortDate(item.createdAt)}</Text>
            </View>

            <Text style={styles.notifSubtitle}>
              {vehicleText ? `${vehicleText} · ${item.message}` : item.message}
            </Text>

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 6,
                marginTop: 6,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 5 }}>
                <View
                  style={[
                    styles.statusPill,
                    { backgroundColor: typeVisual.bg, borderColor: typeVisual.border },
                  ]}
                >
                  <Text style={[styles.statusPillText, { color: typeVisual.color }]}>
                    {typeVisual.label}
                  </Text>
                </View>

                <View
                  style={[
                    styles.statusPill,
                    { backgroundColor: theme.bg, borderColor: theme.border },
                  ]}
                >
                  <Text style={[styles.statusPillText, { color: theme.text }]}>
                    {theme.badgeLabel}
                  </Text>
                </View>
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <TouchableOpacity
                  onPress={() => handleToggleRead(item)}
                  disabled={isBusy}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '600', color: '#0056A2' }}>
                    {item.status === 'unread' ? 'Mark read' : 'Mark unread'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handleDismiss(item)}
                  disabled={isBusy}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '600', color: '#64748b' }}>
                    Dismiss
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </TouchableOpacity>

        {!isLast ? <View style={styles.divider} /> : null}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* 1. WHITE HEADER */}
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
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => loadNotifications(true)}
            tintColor="#0056A2"
          />
        }
      >
        {/* 2. PAGE TITLE & SCHEDULE NOTIFICATION BUTTON */}
        <View style={styles.pageHeaderSection}>
          <View style={styles.titleActionRow}>
            <Text style={styles.pageTitle}>Notifications</Text>

            <TouchableOpacity
              style={styles.scheduleButton}
              onPress={() => onSchedulePress?.()}
              activeOpacity={0.85}
            >
              <Ionicons name="calendar-outline" size={14} color="#ffffff" />
              <Text style={styles.scheduleButtonText}>Schedule notification</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.pageSubtitle}>
            {unreadCount > 0
              ? `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'} · Stay ahead of maintenance and access activity.`
              : 'All caught up · Stay ahead of maintenance, verification and access activity.'}
          </Text>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
            {onSettingsPress ? (
              <TouchableOpacity
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 8,
                  backgroundColor: '#ffffff',
                  borderWidth: 1,
                  borderColor: '#cbd5e1',
                }}
                onPress={onSettingsPress}
                activeOpacity={0.8}
              >
                <Ionicons name="settings-outline" size={14} color="#334155" />
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155' }}>
                  Settings
                </Text>
              </TouchableOpacity>
            ) : null}

            {unreadCount > 0 ? (
              <TouchableOpacity
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 8,
                  backgroundColor: '#ebf5ff',
                  borderWidth: 1,
                  borderColor: '#bfdbfe',
                }}
                onPress={handleMarkAllRead}
                disabled={markingAll}
              >
                <Ionicons name="checkmark-done-outline" size={14} color="#0056A2" />
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#0056A2' }}>
                  {markingAll ? 'Marking read...' : 'Mark all read'}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        {/* 3. SEARCH */}
        <View style={styles.searchSection}>
          <Text style={styles.searchLabel}>SEARCH</Text>
          <View style={styles.searchBar}>
            <Ionicons
              name="search-outline"
              size={17}
              color="#64748b"
              style={styles.searchIcon}
            />
            <TextInput
              style={styles.searchInput}
              placeholder="Search notifications"
              placeholderTextColor="#94a3b8"
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCorrect={false}
              returnKeyType="search"
              accessibilityLabel="Search notifications"
            />
            {searchQuery.length > 0 ? (
              <TouchableOpacity
                onPress={() => setSearchQuery('')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityLabel="Clear search"
              >
                <Ionicons name="close-circle" size={18} color="#94a3b8" />
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        {/* TYPE FILTER CHIPS */}
        <View style={styles.filtersPanel}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filtersRow}
          >
            {OWNER_NOTIFICATION_TYPE_FILTERS.map((opt) => {
              const isActive = selectedTypeFilter === opt.value;
              return (
                <Pressable
                  key={opt.value || 'all-types'}
                  style={[
                    styles.filterChip,
                    isActive ? styles.filterChipActive : null,
                  ]}
                  onPress={() => setSelectedTypeFilter(opt.value)}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      isActive ? styles.filterChipTextActive : null,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* INLINE OPTIONAL FILTERS PANEL (TOGGLED BY FILTERS BUTTON) */}
        {showFilters ? (
          <View style={styles.filtersPanel}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filtersRow}
            >
              {FILTER_OPTIONS.map((option) => {
                const isActive = selectedFilter === option;
                return (
                  <Pressable
                    key={option}
                    style={[
                      styles.filterChip,
                      isActive ? styles.filterChipActive : null,
                    ]}
                    onPress={() => setSelectedFilter(option)}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        isActive ? styles.filterChipTextActive : null,
                      ]}
                    >
                      {option}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        {isRefreshing && hasLoadedOnce ? (
          <InlineRefreshBar label="Updating notifications..." />
        ) : null}

        {errorMsg && hasLoadedOnce ? (
          <View style={{ marginBottom: 12 }}>
            <InlineNotice
              tone="error"
              message={errorMsg}
              actionLabel="Retry"
              onAction={() => loadNotifications(true)}
            />
          </View>
        ) : null}

        {/* 4. LOADING / ERROR / TODAY & EARLIER CARDS (OR EMPTY STATE) */}
        {isInitialLoading && !hasLoadedOnce ? (
          <SkeletonCardList count={3} compact />
        ) : errorMsg && !hasLoadedOnce ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="alert-circle-outline" size={26} color="#dc2626" />
            </View>
            <Text style={styles.emptyTitle}>Could not load notifications</Text>
            <Text style={styles.emptySubtitle}>{errorMsg}</Text>
            <TouchableOpacity
              style={styles.resetButton}
              onPress={() => loadNotifications(false)}
              activeOpacity={0.85}
            >
              <Text style={styles.resetButtonText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : filteredNotifications.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="notifications-off-outline" size={26} color="#0056A2" />
            </View>
            <Text style={styles.emptyTitle}>
              {notifications.length === 0
                ? 'No notifications yet.'
                : 'No matching notifications.'}
            </Text>
            <Text style={styles.emptySubtitle}>
              {notifications.length === 0
                ? 'Schedule a reminder or check back when vehicle updates arrive.'
                : 'Try another search keyword or clear active filters.'}
            </Text>
            {notifications.length > 0 ? (
              <TouchableOpacity
                style={styles.resetButton}
                onPress={() => {
                  setSearchQuery('');
                  setSelectedFilter('All');
                  setSelectedTypeFilter('');
                }}
                activeOpacity={0.85}
              >
                <Text style={styles.resetButtonText}>Reset filters</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : (
          <>
            {/* TODAY CARD */}
            {todayItems.length > 0 ? (
              <View style={styles.card}>
                <View style={styles.cardHeaderRow}>
                  <View style={styles.cardHeaderTextCol}>
                    <Text style={styles.cardHeading}>Today</Text>
                    <Text style={styles.cardSubtext}>
                      {todayItems.length} new{' '}
                      {todayItems.length === 1 ? 'notification' : 'notifications'}
                    </Text>
                  </View>

                  <TouchableOpacity
                    style={[
                      styles.filtersButton,
                      showFilters || selectedFilter !== 'All'
                        ? styles.filtersButtonActive
                        : null,
                    ]}
                    onPress={() => setShowFilters((prev) => !prev)}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="options-outline"
                      size={14}
                      color={
                        showFilters || selectedFilter !== 'All'
                          ? '#0056A2'
                          : '#475569'
                      }
                    />
                    <Text
                      style={[
                        styles.filtersButtonText,
                        showFilters || selectedFilter !== 'All'
                          ? styles.filtersButtonTextActive
                          : null,
                      ]}
                    >
                      Filters
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.divider} />

                {todayItems.map((item, idx) =>
                  renderNotificationRow(item, idx === todayItems.length - 1)
                )}
              </View>
            ) : null}

            {/* EARLIER CARD */}
            {earlierItems.length > 0 ? (
              <View style={styles.card}>
                <View style={styles.cardHeaderRow}>
                  <View style={styles.cardHeaderTextCol}>
                    <Text style={styles.cardHeading}>Earlier</Text>
                  </View>

                  {todayItems.length === 0 ? (
                    <TouchableOpacity
                      style={[
                        styles.filtersButton,
                        showFilters || selectedFilter !== 'All'
                          ? styles.filtersButtonActive
                          : null,
                      ]}
                      onPress={() => setShowFilters((prev) => !prev)}
                      activeOpacity={0.8}
                    >
                      <Ionicons
                        name="options-outline"
                        size={14}
                        color={
                          showFilters || selectedFilter !== 'All'
                            ? '#0056A2'
                            : '#475569'
                        }
                      />
                      <Text
                        style={[
                          styles.filtersButtonText,
                          showFilters || selectedFilter !== 'All'
                            ? styles.filtersButtonTextActive
                            : null,
                        ]}
                      >
                        Filters
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>

                <View style={styles.divider} />

                {earlierItems.map((item, idx) =>
                  renderNotificationRow(item, idx === earlierItems.length - 1)
                )}
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      {/* 5. BOTTOM NAVIGATION (NO TAB ACTIVE — SECONDARY SCREEN) */}
      <View style={styles.bottomTabBar}>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={onHomePress}
          activeOpacity={0.7}
        >
          <Ionicons name="home-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Home</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabItem}
          onPress={onVehiclesPress}
          activeOpacity={0.7}
        >
          <Ionicons name="car-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Vehicles</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabItem}
          onPress={onRecordsPress}
          activeOpacity={0.7}
        >
          <Ionicons name="document-text-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Records</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabItem}
          onPress={onProfilePress}
          activeOpacity={0.7}
        >
          <Ionicons name="person-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Profile</Text>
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
    gap: 6,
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
    position: 'relative',
  },
  headerIconButtonActive: {
    backgroundColor: '#ebf5ff',
    borderColor: '#bfdbfe',
  },
  scrollView: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 26,
  },
  pageHeaderSection: {
    marginBottom: 16,
  },
  titleActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 6,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  scheduleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0056A2',
    paddingHorizontal: 11,
    height: 34,
    borderRadius: 8,
    gap: 5,
    shadowColor: '#0056A2',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 5,
    elevation: 2,
  },
  scheduleButtonText: {
    color: '#ffffff',
    fontSize: 11.5,
    fontWeight: '700',
  },
  pageSubtitle: {
    fontSize: 12.5,
    lineHeight: 18,
    color: '#64748b',
  },
  searchSection: {
    marginBottom: 14,
  },
  searchLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.9,
    color: '#64748b',
    marginBottom: 6,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    fontSize: 13.5,
    color: '#0f172a',
    padding: 0,
  },
  filtersPanel: {
    marginBottom: 12,
  },
  filtersRow: {
    gap: 8,
    paddingRight: 8,
  },
  filterChip: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  filterChipActive: {
    backgroundColor: '#0056A2',
    borderColor: '#0056A2',
  },
  filterChipText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#475569',
  },
  filterChipTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 14,
    shadowColor: '#0056A2',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 12,
  },
  cardHeaderTextCol: {
    flex: 1,
  },
  cardHeading: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  cardSubtext: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  filtersButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 10,
    height: 32,
    borderRadius: 8,
    gap: 5,
  },
  filtersButtonActive: {
    backgroundColor: '#ebf5ff',
    borderColor: '#93c5fd',
  },
  filtersButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  filtersButtonTextActive: {
    color: '#0056A2',
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: '#f1f5f9',
  },
  notificationRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 13,
    gap: 11,
  },
  notificationRowLast: {
    paddingBottom: 10,
  },
  notifIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  notifContentCol: {
    flex: 1,
  },
  notifTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 3,
  },
  notifTitle: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0f172a',
    lineHeight: 18,
  },
  notifTime: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94a3b8',
    marginTop: 1,
  },
  notifSubtitle: {
    fontSize: 12,
    lineHeight: 17,
    color: '#64748b',
    marginBottom: 8,
  },
  statusPill: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 999,
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '700',
  },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 26,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
  },
  emptyIconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#ebf5ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 4,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 12,
    lineHeight: 17,
    color: '#64748b',
    textAlign: 'center',
    marginBottom: 14,
  },
  resetButton: {
    backgroundColor: '#ebf5ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingHorizontal: 14,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetButtonText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0056A2',
  },
  bottomTabBar: {
    height: 56,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingBottom: 4,
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    flex: 1,
  },
  tabLabel: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 2,
    fontWeight: '500',
  },
});

export default NotificationsScreen;
