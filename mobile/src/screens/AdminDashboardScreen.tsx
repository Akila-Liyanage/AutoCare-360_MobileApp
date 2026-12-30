import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { adminService } from '../services/admin.service';
import { ApiError } from '../types/api.types';
import { AdminAnalytics, AdminStats } from '../types/domain.types';
import {
  getResponsiveColumns,
  InlineNotice,
  InlineRefreshBar,
  NotificationBellButton,
  SkeletonCardList,
} from '../components/ui';

export interface AdminDashboardScreenProps {
  adminName?: string;
  adminEmail?: string;
  unreadNotificationsCount?: number;
  onUsersPress?: () => void;
  onGaragesPress?: () => void;
  onNotificationsPress?: () => void;
  onAuditLogsPress?: () => void;
  onMenuPress?: () => void;
  onLogoutPress?: () => void;
}

export const AdminDashboardScreen: React.FC<AdminDashboardScreenProps> = ({
  adminName,
  adminEmail,
  unreadNotificationsCount = 0,
  onUsersPress,
  onGaragesPress,
  onNotificationsPress,
  onAuditLogsPress,
  onMenuPress,
  onLogoutPress,
}) => {
  const { width: windowWidth } = useWindowDimensions();
  const isCompactWidth = getResponsiveColumns(windowWidth, 2) === 1;
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [hasLoadedOnce, setHasLoadedOnce] = useState<boolean>(false);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [forbiddenMsg, setForbiddenMsg] = useState<string | null>(null);
  const hasLoadedOnceRef = useRef<boolean>(false);
  const inFlightRef = useRef<boolean>(false);

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    if (isRefresh || hasLoadedOnceRef.current) setIsRefreshing(true);
    else setIsInitialLoading(true);
    setErrorMsg(null);
    setForbiddenMsg(null);

    try {
      const [statsRes, analyticsRes] = await Promise.allSettled([
        adminService.getStats(),
        adminService.getUserAnalytics(),
      ]);

      let anyFulfilled = false;

      if (statsRes.status === 'fulfilled') {
        setStats(statsRes.value);
        anyFulfilled = true;
      } else {
        const err = statsRes.reason;
        if (err instanceof ApiError && err.status === 403) {
          setForbiddenMsg(
            err.message || 'Administrator access is required to view platform statistics.'
          );
        } else {
          setErrorMsg(
            err instanceof ApiError
              ? err.message
              : 'Unable to load platform statistics right now.'
          );
        }
      }

      if (analyticsRes.status === 'fulfilled') {
        setAnalytics(analyticsRes.value);
        anyFulfilled = true;
      } else if (
        analyticsRes.reason instanceof ApiError &&
        analyticsRes.reason.status === 403
      ) {
        setForbiddenMsg(
          analyticsRes.reason.message ||
            'Administrator access is required to view user analytics.'
        );
      }

      if (anyFulfilled) {
        hasLoadedOnceRef.current = true;
        setHasLoadedOnce(true);
      }
    } finally {
      inFlightRef.current = false;
      setIsInitialLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(false);
  }, [loadDashboard]);

  const overview = analytics?.overview;
  const totalUsers = overview?.totalUsers ?? stats?.users.total ?? 0;
  const totalOwners = overview?.totalOwners ?? stats?.users.owners ?? 0;
  const totalGarages = overview?.totalGarages ?? stats?.users.garages ?? 0;
  const totalAdmins = overview?.totalAdmins ?? 0;
  const pendingGarages = stats?.users.pendingGarages ?? 0;
  const activeUsers = overview?.activeUsers ?? 0;
  const pendingUsers = overview?.pendingUsers ?? 0;
  const suspendedUsers = overview?.suspendedUsers ?? 0;
  const totalVehicles = stats?.vehicles.total ?? overview?.totalVehicles ?? 0;
  const totalServices = stats?.serviceRecords.total ?? 0;
  const totalAuditLogs = stats?.auditLogs.total ?? 0;
  const cityStats = analytics?.cityStats ?? [];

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
            onPress={onNotificationsPress}
          />
          <TouchableOpacity
            style={styles.headerIconButton}
            onPress={() => onLogoutPress?.()}
            activeOpacity={0.75}
            accessibilityLabel="Log Out"
          >
            <Ionicons name="log-out-outline" size={20} color="#dc2626" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.headerIconButton}
            onPress={() => onMenuPress?.()}
            activeOpacity={0.75}
            accessibilityLabel="Open admin menu"
          >
            <Ionicons name="menu-outline" size={23} color="#0f172a" />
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
            onRefresh={() => loadDashboard(true)}
            tintColor="#0056A2"
          />
        }
      >
        {/* HERO BANNER */}
        <LinearGradient
          colors={['#0056A2', '#0077C8']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          <View style={styles.heroBadge}>
            <Ionicons name="shield-checkmark" size={13} color="#ffffff" />
            <Text style={styles.heroBadgeText}>SYSTEM ADMINISTRATOR</Text>
          </View>
          <Text style={styles.heroTitle}>
            {adminName ? `Welcome, ${adminName}` : 'AutoCare 360 Admin'}
          </Text>
          <Text style={styles.heroSubtitle}>
            {adminEmail || 'Platform governance, verification & security audit'}
          </Text>
        </LinearGradient>

        {/* ACCESS DENIED / ERROR STATES */}
        {forbiddenMsg ? (
          <View style={styles.errorCard}>
            <Ionicons name="lock-closed-outline" size={24} color="#dc2626" />
            <Text style={styles.errorTitle}>Access Denied</Text>
            <Text style={styles.errorText}>{forbiddenMsg}</Text>
          </View>
        ) : isInitialLoading && !hasLoadedOnce ? (
          <SkeletonCardList count={2} />
        ) : errorMsg && !hasLoadedOnce ? (
          <View style={styles.errorCard}>
            <Ionicons name="alert-circle-outline" size={24} color="#dc2626" />
            <Text style={styles.errorTitle}>Unable to Load Dashboard</Text>
            <Text style={styles.errorText}>{errorMsg}</Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={() => loadDashboard(false)}
              activeOpacity={0.85}
            >
              <Text style={styles.retryButtonText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {isRefreshing && hasLoadedOnce ? (
              <InlineRefreshBar label="Updating platform metrics..." />
            ) : null}

            {errorMsg ? (
              <View style={{ marginBottom: 12 }}>
                <InlineNotice
                  tone="warning"
                  message={errorMsg}
                  actionLabel="Retry"
                  onAction={() => loadDashboard(true)}
                />
              </View>
            ) : null}

            {/* PENDING GARAGE VERIFICATIONS CALLOUT */}
            <TouchableOpacity
              style={[
                styles.pendingBanner,
                pendingGarages > 0
                  ? styles.pendingBannerAlert
                  : styles.pendingBannerClear,
              ]}
              onPress={() => onGaragesPress?.()}
              activeOpacity={0.82}
            >
              <View
                style={[
                  styles.pendingIconBox,
                  pendingGarages > 0
                    ? { backgroundColor: '#fef3c7' }
                    : { backgroundColor: '#dcfce7' },
                ]}
              >
                <Ionicons
                  name={
                    pendingGarages > 0
                      ? 'time-outline'
                      : 'checkmark-circle-outline'
                  }
                  size={20}
                  color={pendingGarages > 0 ? '#b45309' : '#15803d'}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.pendingTitle}>
                  {pendingGarages > 0
                    ? `${pendingGarages} Garage Verification${
                        pendingGarages === 1 ? '' : 's'
                      } Pending`
                    : 'No Pending Garage Verifications'}
                </Text>
                <Text style={styles.pendingSubtitle}>
                  {pendingGarages > 0
                    ? 'Tap to review workshop accreditation requests.'
                    : 'All workshop registrations have been reviewed.'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#64748b" />
            </TouchableOpacity>

            {/* PLATFORM OVERVIEW METRICS */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Platform Overview</Text>
              {overview?.activityRate ? (
                <View style={styles.ratePill}>
                  <Text style={styles.ratePillText}>
                    {overview.activityRate} active
                  </Text>
                </View>
              ) : null}
            </View>

            <View style={styles.kpiGrid}>
              <View style={[styles.kpiCard, isCompactWidth ? { width: '100%' } : null]}>
                <View style={[styles.kpiIcon, { backgroundColor: '#eff6ff' }]}>
                  <Ionicons name="people-outline" size={18} color="#0056A2" />
                </View>
                <Text style={styles.kpiValue}>{totalUsers.toLocaleString()}</Text>
                <Text style={styles.kpiLabel}>Total Users</Text>
              </View>

              <View style={[styles.kpiCard, isCompactWidth ? { width: '100%' } : null]}>
                <View style={[styles.kpiIcon, { backgroundColor: '#e0f2fe' }]}>
                  <Ionicons name="car-sport-outline" size={18} color="#00B4EB" />
                </View>
                <Text style={styles.kpiValue}>{totalOwners.toLocaleString()}</Text>
                <Text style={styles.kpiLabel}>Vehicle Owners</Text>
              </View>

              <View style={[styles.kpiCard, isCompactWidth ? { width: '100%' } : null]}>
                <View style={[styles.kpiIcon, { backgroundColor: '#f0fdf4' }]}>
                  <Ionicons name="construct-outline" size={18} color="#50B748" />
                </View>
                <Text style={styles.kpiValue}>{totalGarages.toLocaleString()}</Text>
                <Text style={styles.kpiLabel}>Garages</Text>
              </View>

              <View style={[styles.kpiCard, isCompactWidth ? { width: '100%' } : null]}>
                <View style={[styles.kpiIcon, { backgroundColor: '#fffbeb' }]}>
                  <Ionicons name="shield-outline" size={18} color="#b45309" />
                </View>
                <Text style={styles.kpiValue}>
                  {pendingGarages.toLocaleString()}
                </Text>
                <Text style={styles.kpiLabel}>Pending Garages</Text>
              </View>
            </View>

            {/* ACCOUNT STATUS BREAKDOWN */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Account Status Breakdown</Text>
              <View style={styles.divider} />

              <View style={styles.statusRowGroup}>
                <View style={styles.statusPillBox}>
                  <View style={[styles.statusDot, { backgroundColor: '#50B748' }]} />
                  <Text style={styles.statusCount}>{activeUsers}</Text>
                  <Text style={styles.statusLabel}>Active</Text>
                </View>
                <View style={styles.statusPillBox}>
                  <View style={[styles.statusDot, { backgroundColor: '#f59e0b' }]} />
                  <Text style={styles.statusCount}>{pendingUsers}</Text>
                  <Text style={styles.statusLabel}>Pending</Text>
                </View>
                <View style={styles.statusPillBox}>
                  <View style={[styles.statusDot, { backgroundColor: '#dc2626' }]} />
                  <Text style={styles.statusCount}>{suspendedUsers}</Text>
                  <Text style={styles.statusLabel}>Suspended</Text>
                </View>
                <View style={styles.statusPillBox}>
                  <View style={[styles.statusDot, { backgroundColor: '#0056A2' }]} />
                  <Text style={styles.statusCount}>{totalAdmins}</Text>
                  <Text style={styles.statusLabel}>Admins</Text>
                </View>
              </View>
            </View>

            {/* SYSTEM ACTIVITY TOTALS */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Platform Records</Text>
              <View style={styles.divider} />

              <View style={styles.metricLine}>
                <Text style={styles.metricLineLabel}>Registered Vehicles</Text>
                <Text style={styles.metricLineValue}>
                  {totalVehicles.toLocaleString()}
                </Text>
              </View>
              <View style={styles.metricLine}>
                <Text style={styles.metricLineLabel}>Avg. Vehicles per Owner</Text>
                <Text style={styles.metricLineValue}>
                  {overview?.avgVehiclesPerOwner ?? '0.0'}
                </Text>
              </View>
              <View style={styles.metricLine}>
                <Text style={styles.metricLineLabel}>Service Records Logged</Text>
                <Text style={styles.metricLineValue}>
                  {totalServices.toLocaleString()}
                </Text>
              </View>
              <View style={[styles.metricLine, { borderBottomWidth: 0, paddingBottom: 0 }]}>
                <Text style={styles.metricLineLabel}>Audit Log Events</Text>
                <Text style={styles.metricLineValue}>
                  {totalAuditLogs.toLocaleString()}
                </Text>
              </View>
            </View>

            {/* TOP CITIES (FROM REAL ANALYTICS ONLY) */}
            {cityStats.length > 0 ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Top Cities by Accounts</Text>
                <View style={styles.divider} />
                <View style={styles.cityChipsWrap}>
                  {cityStats.map((item) => (
                    <View key={item.city} style={styles.cityChip}>
                      <Text style={styles.cityName}>{item.city}</Text>
                      <Text style={styles.cityCount}>{item.count}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {/* QUICK ACTIONS */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Quick Actions</Text>
              <View style={styles.divider} />

              <TouchableOpacity
                style={styles.actionRow}
                onPress={() => onUsersPress?.()}
                activeOpacity={0.8}
              >
                <View style={[styles.actionIcon, { backgroundColor: '#eff6ff' }]}>
                  <Ionicons name="people-outline" size={18} color="#0056A2" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.actionTitle}>User Management</Text>
                  <Text style={styles.actionSubtitle}>
                    Search accounts, change roles, suspend or create users
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={17} color="#94a3b8" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionRow}
                onPress={() => onGaragesPress?.()}
                activeOpacity={0.8}
              >
                <View style={[styles.actionIcon, { backgroundColor: '#f0fdf4' }]}>
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={18}
                    color="#50B748"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.actionTitle}>Garage Verification</Text>
                  <Text style={styles.actionSubtitle}>
                    Verify pending workshops or manage partner status
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={17} color="#94a3b8" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionRow}
                onPress={() => onNotificationsPress?.()}
                activeOpacity={0.8}
              >
                <View style={[styles.actionIcon, { backgroundColor: '#fffbeb' }]}>
                  <Ionicons
                    name="notifications-outline"
                    size={18}
                    color="#b45309"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.actionTitle}>
                    Admin Notifications
                    {unreadNotificationsCount > 0
                      ? ` (${unreadNotificationsCount} unread)`
                      : ''}
                  </Text>
                  <Text style={styles.actionSubtitle}>
                    Review verification alerts and system notifications
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={17} color="#94a3b8" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionRow}
                onPress={() => onAuditLogsPress?.()}
                activeOpacity={0.8}
              >
                <View style={[styles.actionIcon, { backgroundColor: '#e0f2fe' }]}>
                  <Ionicons
                    name="document-text-outline"
                    size={18}
                    color="#00B4EB"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.actionTitle}>Audit Logs</Text>
                  <Text style={styles.actionSubtitle}>
                    Inspect administrative and platform security events
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={17} color="#94a3b8" />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionRow, { borderBottomWidth: 0, paddingBottom: 0 }]}
                onPress={() => onLogoutPress?.()}
                activeOpacity={0.8}
              >
                <View style={[styles.actionIcon, { backgroundColor: '#fef2f2' }]}>
                  <Ionicons name="log-out-outline" size={18} color="#dc2626" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.actionTitle, { color: '#dc2626' }]}>
                    Log Out
                  </Text>
                  <Text style={styles.actionSubtitle}>
                    Sign out securely from this administrator session
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={17} color="#fca5a5" />
              </TouchableOpacity>
            </View>
          </>
        )}
      </ScrollView>

      {/* BOTTOM ADMIN NAVIGATION */}
      <View style={styles.bottomTabBar} accessibilityRole="tablist">
        <TouchableOpacity
          style={styles.tabItem}
          activeOpacity={0.7}
          accessibilityRole="tab"
          accessibilityLabel="Dashboard"
          accessibilityState={{ selected: true }}
        >
          <Ionicons name="grid" size={20} color="#0056A2" />
          <Text style={[styles.tabLabel, styles.tabLabelActive]}>Dashboard</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onUsersPress?.()}
          activeOpacity={0.7}
          accessibilityRole="tab"
          accessibilityLabel="Users"
          accessibilityState={{ selected: false }}
        >
          <Ionicons name="people-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Users</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onGaragesPress?.()}
          activeOpacity={0.7}
          accessibilityRole="tab"
          accessibilityLabel="Garages"
          accessibilityState={{ selected: false }}
        >
          <Ionicons name="shield-checkmark-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Garages</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onAuditLogsPress?.()}
          activeOpacity={0.7}
          accessibilityRole="tab"
          accessibilityLabel="Audit Logs"
          accessibilityState={{ selected: false }}
        >
          <Ionicons name="document-text-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Audit Logs</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  headerLogo: { width: 132, height: 34 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerIconButton: {
    width: 44,
    height: 44,
    borderRadius: 11,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 28, gap: 14 },
  heroCard: {
    borderRadius: 18,
    padding: 18,
    gap: 6,
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  heroBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: 0.6,
  },
  heroTitle: { fontSize: 20, fontWeight: '800', color: '#ffffff', marginTop: 4 },
  heroSubtitle: { fontSize: 12.5, color: '#dbeafe' },
  loadingCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 30,
    alignItems: 'center',
    gap: 10,
  },
  loadingText: { fontSize: 13, color: '#64748b', fontWeight: '600' },
  errorCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#fecaca',
    padding: 22,
    alignItems: 'center',
    gap: 8,
  },
  errorTitle: { fontSize: 15, fontWeight: '800', color: '#991b1b' },
  errorText: { fontSize: 13, color: '#64748b', textAlign: 'center' },
  retryButton: {
    marginTop: 6,
    backgroundColor: '#0056A2',
    borderRadius: 10,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  retryButtonText: { color: '#ffffff', fontSize: 13, fontWeight: '700' },
  inlineWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fde68a',
    borderRadius: 12,
    padding: 11,
  },
  inlineWarningText: { flex: 1, fontSize: 12.5, color: '#92400e' },
  pendingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
  },
  pendingBannerAlert: {
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
  },
  pendingBannerClear: {
    backgroundColor: '#f0fdf4',
    borderColor: '#bbf7d0',
  },
  pendingIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingTitle: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  pendingSubtitle: { fontSize: 12, color: '#475569', marginTop: 1 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  ratePill: {
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  ratePillText: { fontSize: 11.5, fontWeight: '700', color: '#15803d' },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
    gap: 6,
  },
  kpiIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiValue: { fontSize: 22, fontWeight: '800', color: '#0f172a' },
  kpiLabel: { fontSize: 12, fontWeight: '600', color: '#64748b' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 15,
  },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  divider: { height: 1, backgroundColor: '#e2e8f0', marginVertical: 11 },
  statusRowGroup: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  statusPillBox: {
    flex: 1,
    backgroundColor: '#f8fafc',
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 3,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusCount: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  statusLabel: { fontSize: 11, fontWeight: '600', color: '#64748b' },
  metricLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  metricLineLabel: { fontSize: 13, color: '#475569', fontWeight: '500' },
  metricLineValue: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  cityChipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cityChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  cityName: { fontSize: 12.5, fontWeight: '600', color: '#334155' },
  cityCount: { fontSize: 12, fontWeight: '800', color: '#0056A2' },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  actionIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTitle: { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  actionSubtitle: { fontSize: 12, color: '#64748b', marginTop: 1 },
  bottomTabBar: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingVertical: 8,
  },
  tabItem: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 3 },
  tabLabel: { fontSize: 11, fontWeight: '600', color: '#64748b' },
  tabLabelActive: { color: '#0056A2', fontWeight: '700' },
});

export default AdminDashboardScreen;
