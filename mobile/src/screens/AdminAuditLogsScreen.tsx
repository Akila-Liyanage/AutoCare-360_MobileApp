import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { adminService } from '../services/admin.service';
import { ApiError } from '../types/api.types';
import {
  AdminAuditLog,
  formatVehicleRefLabel,
} from '../types/domain.types';

export interface AdminAuditLogsScreenProps {
  onDashboardPress?: () => void;
  onUsersPress?: () => void;
  onGaragesPress?: () => void;
  onMenuPress?: () => void;
  onLogoutPress?: () => void;
}

const ACTION_FILTERS: Array<{ key: string; label: string }> = [
  { key: '', label: 'All Events' },
  { key: 'ADMIN_VERIFY_GARAGE', label: 'Garage Verified' },
  { key: 'ADMIN_UPDATE_GARAGE_STATUS', label: 'Garage Status' },
  { key: 'ADMIN_CREATE_USER', label: 'User Created' },
  { key: 'ADMIN_UPDATE_USER_STATUS', label: 'User Status' },
  { key: 'ADMIN_UPDATE_USER_ROLE', label: 'User Role' },
  { key: 'ADMIN_DELETE_USER', label: 'User Deleted' },
];

const SENSITIVE_KEY_PATTERN = /token|secret|password|hash|jwt|authorization|cookie/i;

function formatDateTime(iso?: string): string {
  if (!iso) return 'Unknown time';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatActionLabel(action: string): string {
  return action.replace(/_/g, ' ');
}

function getSafeDetailsSummary(details?: Record<string, unknown>): string[] {
  if (!details || typeof details !== 'object') return [];
  const entries: string[] = [];
  for (const [key, value] of Object.entries(details)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) continue;
    if (value === null || value === undefined || value === '') continue;
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      const label = key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
      entries.push(`${label}: ${String(value)}`);
    }
    if (entries.length >= 4) break;
  }
  return entries;
}

export const AdminAuditLogsScreen: React.FC<AdminAuditLogsScreenProps> = ({
  onDashboardPress,
  onUsersPress,
  onGaragesPress,
  onMenuPress,
}) => {
  const [logs, setLogs] = useState<AdminAuditLog[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [actionFilter, setActionFilter] = useState<string>('');

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadLogs = useCallback(
    async (targetPage = page, isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const res = await adminService.getAuditLogs({
          action: actionFilter || undefined,
          page: targetPage,
          limit: 30,
        });
        setLogs(res.logs);
        setTotal(res.total);
        setPage(res.page);
        setTotalPages(Math.max(1, res.totalPages));
      } catch (err) {
        setErrorMsg(
          err instanceof ApiError
            ? err.message
            : 'Unable to load audit logs right now.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [actionFilter, page]
  );

  useEffect(() => {
    loadLogs(1, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actionFilter]);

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
        <TouchableOpacity
          style={styles.headerIconButton}
          onPress={() => onMenuPress?.()}
          activeOpacity={0.75}
          accessibilityLabel="Open admin menu"
        >
          <Ionicons name="menu-outline" size={23} color="#0f172a" />
        </TouchableOpacity>
      </View>

      <FlatList
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        data={loading ? [] : logs}
        keyExtractor={(item) => item._id}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadLogs(page, true)}
            tintColor="#0056A2"
          />
        }
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <View style={styles.pageIntro}>
              <Text style={styles.eyebrow}>SECURITY &amp; GOVERNANCE</Text>
              <Text style={styles.pageTitle}>Audit Logs</Text>
              <Text style={styles.pageSubtitle}>
                {total.toLocaleString()} recorded event{total === 1 ? '' : 's'}
              </Text>
            </View>

            {/* ACTION FILTER CHIPS */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
            >
              {ACTION_FILTERS.map((f) => {
                const active = actionFilter === f.key;
                return (
                  <TouchableOpacity
                    key={f.key || 'all'}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                    onPress={() => {
                      setPage(1);
                      setActionFilter(f.key);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        active && styles.filterChipTextActive,
                      ]}
                    >
                      {f.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {errorMsg ? (
              <View style={styles.errorBanner} accessibilityLiveRegion="polite">
                <Ionicons name="alert-circle-outline" size={17} color="#dc2626" />
                <Text style={styles.errorBannerText}>{errorMsg}</Text>
                <TouchableOpacity onPress={() => loadLogs(page, false)}>
                  <Text style={styles.retryLink}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.stateCard}>
              <ActivityIndicator size="large" color="#0056A2" />
              <Text style={styles.stateText}>Loading audit trail...</Text>
            </View>
          ) : (
            <View style={styles.stateCard}>
              <Ionicons name="document-text-outline" size={32} color="#94a3b8" />
              <Text style={styles.stateTitle}>No Audit Events</Text>
              <Text style={styles.stateText}>
                No audit log entries match the selected filter.
              </Text>
            </View>
          )
        }
        renderItem={({ item }) => {
          const safeDetails = getSafeDetailsSummary(item.details);
          const vehicleLabel =
            item.vehicleId && typeof item.vehicleId === 'object'
              ? formatVehicleRefLabel(item.vehicleId)
              : null;
          const isSuccess = (item.status || 'success').toLowerCase() === 'success';

          return (
            <View style={styles.logCard}>
              <View style={styles.logTopRow}>
                <View style={styles.actionBadge}>
                  <Text style={styles.actionBadgeText}>
                    {formatActionLabel(item.action)}
                  </Text>
                </View>
                <View
                  style={[
                    styles.statusDotPill,
                    isSuccess ? styles.statusSuccess : styles.statusFail,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusDotText,
                      isSuccess ? { color: '#15803d' } : { color: '#dc2626' },
                    ]}
                  >
                    {item.status || 'logged'}
                  </Text>
                </View>
              </View>

              <Text style={styles.timestampText}>
                {formatDateTime(item.createdAt)}
              </Text>

              <View style={styles.metaList}>
                {item.actorName || item.actorRole ? (
                  <Text style={styles.metaLine}>
                    <Text style={styles.metaStrong}>Actor: </Text>
                    {item.actorName || 'System'}
                    {item.actorRole ? ` (${item.actorRole})` : ''}
                  </Text>
                ) : null}

                {item.recipientInfo ? (
                  <Text style={styles.metaLine}>
                    <Text style={styles.metaStrong}>Target: </Text>
                    {item.recipientInfo}
                  </Text>
                ) : null}

                {vehicleLabel ? (
                  <Text style={styles.metaLine}>
                    <Text style={styles.metaStrong}>Vehicle: </Text>
                    {vehicleLabel}
                  </Text>
                ) : null}

                {safeDetails.map((line) => (
                  <Text key={line} style={styles.detailLine}>
                    · {line}
                  </Text>
                ))}
              </View>
            </View>
          );
        }}
        ListFooterComponent={
          totalPages > 1 ? (
            <View style={styles.paginationRow}>
              <TouchableOpacity
                style={[styles.pageBtn, page <= 1 && styles.disabledControl]}
                disabled={page <= 1 || loading}
                onPress={() => loadLogs(page - 1, false)}
              >
                <Text style={styles.pageBtnText}>Previous</Text>
              </TouchableOpacity>
              <Text style={styles.pageIndicator}>
                Page {page} of {totalPages}
              </Text>
              <TouchableOpacity
                style={[
                  styles.pageBtn,
                  page >= totalPages && styles.disabledControl,
                ]}
                disabled={page >= totalPages || loading}
                onPress={() => loadLogs(page + 1, false)}
              >
                <Text style={styles.pageBtnText}>Next</Text>
              </TouchableOpacity>
            </View>
          ) : undefined
        }
      />

      {/* BOTTOM ADMIN NAVIGATION */}
      <View style={styles.bottomTabBar}>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onDashboardPress?.()}
        >
          <Ionicons name="grid-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Dashboard</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onUsersPress?.()}
        >
          <Ionicons name="people-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Users</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onGaragesPress?.()}
        >
          <Ionicons name="shield-checkmark-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Garages</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem}>
          <Ionicons name="document-text" size={20} color="#0056A2" />
          <Text style={[styles.tabLabel, styles.tabLabelActive]}>
            Audit Logs
          </Text>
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
  scrollContent: { padding: 16, paddingBottom: 28, gap: 12 },
  pageIntro: { gap: 3 },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0056A2',
    letterSpacing: 0.7,
  },
  pageTitle: { fontSize: 22, fontWeight: '800', color: '#0f172a' },
  pageSubtitle: { fontSize: 13, color: '#64748b' },
  chipsRow: { gap: 8, paddingVertical: 2 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  filterChipActive: { backgroundColor: '#0056A2', borderColor: '#0056A2' },
  filterChipText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  filterChipTextActive: { color: '#ffffff' },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 12,
    padding: 11,
  },
  errorBannerText: { flex: 1, fontSize: 12.5, color: '#b91c1c', fontWeight: '600' },
  retryLink: { fontSize: 12.5, fontWeight: '800', color: '#0056A2' },
  stateCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  stateTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  stateText: { fontSize: 13, color: '#64748b', textAlign: 'center' },
  logCard: {
    backgroundColor: '#ffffff',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
    gap: 6,
  },
  logTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  actionBadge: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 3,
    flexShrink: 1,
  },
  actionBadgeText: { fontSize: 11, fontWeight: '800', color: '#0056A2' },
  statusDotPill: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  statusSuccess: { backgroundColor: '#f0fdf4' },
  statusFail: { backgroundColor: '#fef2f2' },
  statusDotText: {
    fontSize: 10.5,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  timestampText: { fontSize: 11.5, color: '#64748b', fontWeight: '600' },
  metaList: { gap: 3, marginTop: 2 },
  metaLine: { fontSize: 12.5, color: '#334155' },
  metaStrong: { fontWeight: '700', color: '#0f172a' },
  detailLine: { fontSize: 12, color: '#475569' },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  pageBtn: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 9,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  pageBtnText: { fontSize: 12.5, fontWeight: '700', color: '#0056A2' },
  pageIndicator: { fontSize: 12.5, fontWeight: '600', color: '#475569' },
  disabledControl: { opacity: 0.45 },
  bottomTabBar: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingVertical: 8,
  },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  tabLabel: { fontSize: 11, fontWeight: '600', color: '#64748b' },
  tabLabelActive: { color: '#0056A2', fontWeight: '700' },
});

export default AdminAuditLogsScreen;
