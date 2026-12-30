import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { garageService } from '../services/garage.service';
import { ApiError } from '../types/api.types';
import {
  formatShortDate,
  formatVehicleRefLabel,
  GarageAuditLog,
} from '../types/domain.types';
import { InlineNotice, NotificationBellButton } from '../components/ui';

export interface GarageAuditLogsScreenProps {
  unreadNotificationsCount?: number;
  onBackPress: () => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onGaragePress?: () => void;
  onVehiclesPress?: () => void;
  onJobsPress?: () => void;
  onBillingPress?: () => void;
}

const formatActionLabel = (action: string): string =>
  (action || 'ACTIVITY')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

export const GarageAuditLogsScreen: React.FC<GarageAuditLogsScreenProps> = ({
  unreadNotificationsCount = 0,
  onBackPress,
  onNotificationsPress,
  onMenuPress,
  onGaragePress,
  onVehiclesPress,
  onJobsPress,
  onBillingPress,
}) => {
  const [logs, setLogs] = useState<GarageAuditLog[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [search, setSearch] = useState<string>('');

  const loadLogs = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setErrorMsg(null);
    try {
      const list = await garageService.getAuditLogs();
      setLogs(list);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Unable to load workshop audit trail right now.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadLogs(false);
  }, [loadLogs]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter((log) => {
      const veh = formatVehicleRefLabel(log.vehicleId || undefined, '').toLowerCase();
      return (
        log.action.toLowerCase().includes(q) ||
        (log.actorName || '').toLowerCase().includes(q) ||
        (log.recipientInfo || '').toLowerCase().includes(q) ||
        veh.includes(q)
      );
    });
  }, [logs, search]);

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
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadLogs(true)}
            tintColor="#0056A2"
          />
        }
      >
        <TouchableOpacity
          style={styles.backBtn}
          onPress={onBackPress}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Back to Garage Overview"
        >
          <Ionicons name="arrow-back" size={16} color="#0056A2" />
          <Text style={styles.backBtnText}>Back to Garage Overview</Text>
        </TouchableOpacity>

        <View style={styles.intro}>
          <Text style={styles.eyebrow}>GARAGE COMPLIANCE</Text>
          <Text style={styles.title} accessibilityRole="header">
            Workshop Audit Trail
          </Text>
          <Text style={styles.subtitle}>
            Recent verified service, billing, document, and sharing activity
            logged for your workshop.
          </Text>
        </View>

        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={17} color="#64748b" />
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Filter by action, vehicle, or actor"
            placeholderTextColor="#94a3b8"
            autoCorrect={false}
            returnKeyType="search"
            accessibilityLabel="Filter workshop audit logs"
          />
          {search.length > 0 ? (
            <TouchableOpacity
              onPress={() => setSearch('')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <Ionicons name="close-circle" size={18} color="#94a3b8" />
            </TouchableOpacity>
          ) : null}
        </View>

        {errorMsg ? (
          <InlineNotice
            tone="error"
            message={errorMsg}
            actionLabel="Retry"
            onAction={() => loadLogs(false)}
          />
        ) : null}

        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color="#0056A2" />
            <Text style={styles.stateSub}>Loading workshop audit logs...</Text>
          </View>
        ) : filteredLogs.length === 0 ? (
          <View style={styles.stateCard}>
            <Ionicons name="shield-checkmark-outline" size={28} color="#94a3b8" />
            <Text style={styles.stateTitle}>No audit entries found</Text>
            <Text style={styles.stateSub}>
              {logs.length === 0
                ? 'Workshop audit trail entries will appear automatically as you log services, invoices, and share actions.'
                : 'No entries match your search filter.'}
            </Text>
          </View>
        ) : (
          filteredLogs.map((log) => {
            const isDenied = (log.status || '').toLowerCase() === 'denied';
            const vehText = log.vehicleId
              ? formatVehicleRefLabel(log.vehicleId, '')
              : '';
            const actorText =
              log.actorName ||
              (log.actorId && typeof log.actorId === 'object'
                ? log.actorId.displayName || log.actorId.fullName
                : '') ||
              'Workshop User';

            return (
              <View key={log._id} style={styles.card}>
                <View style={styles.cardTop}>
                  <Text style={styles.actionTitle}>
                    {formatActionLabel(log.action)}
                  </Text>
                  <View
                    style={[
                      styles.statusBadge,
                      isDenied ? styles.badgeDenied : styles.badgeOk,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        isDenied ? styles.textDenied : styles.textOk,
                      ]}
                    >
                      {(log.status || 'SUCCESS').toUpperCase()}
                    </Text>
                  </View>
                </View>

                {vehText ? (
                  <Text style={styles.vehicleText}>{vehText}</Text>
                ) : null}

                <View style={styles.metaRow}>
                  <Text style={styles.metaText}>By: {actorText}</Text>
                  <Text style={styles.metaText}>
                    {formatShortDate(log.createdAt)}
                  </Text>
                </View>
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
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: { flex: 1, fontSize: 13.5, color: '#0f172a' },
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
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  actionTitle: { fontSize: 14, fontWeight: '700', color: '#0f172a', flex: 1 },
  statusBadge: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeOk: { backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' },
  badgeDenied: { backgroundColor: '#fef2f2', borderColor: '#fecaca' },
  statusText: { fontSize: 10.5, fontWeight: '700' },
  textOk: { color: '#15803d' },
  textDenied: { color: '#dc2626' },
  vehicleText: { fontSize: 12.5, fontWeight: '600', color: '#0056A2' },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  metaText: { fontSize: 12, color: '#64748b' },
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
