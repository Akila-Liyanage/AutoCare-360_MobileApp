import React, { useCallback, useEffect, useState } from 'react';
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
import { Ionicons } from '@expo/vector-icons';
import { VehicleItem } from './VehiclesScreen';
import { vehiclesService } from '../services/vehicles.service';
import { ApiError } from '../types/api.types';
import {
  AuditLogItem,
  formatShortDate,
  HealthScoreAssessment,
} from '../types/domain.types';
import { exportHealthSummaryTextFile } from '../utils/csvExport';

export interface SourcesUpdatesScreenProps {
  selectedVehicle?: VehicleItem | null;
  onBackPress?: () => void;
  onHealthPassportPress?: () => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onHomePress?: () => void;
  onVehiclesPress?: () => void;
  onSharingPress?: () => void;
  onHealthPress?: () => void;
}

export const SourcesUpdatesScreen: React.FC<SourcesUpdatesScreenProps> = ({
  selectedVehicle,
  onBackPress,
  onNotificationsPress,
  onMenuPress,
  onHomePress,
  onVehiclesPress,
  onSharingPress,
  onHealthPress,
}) => {
  const [health, setHealth] = useState<HealthScoreAssessment | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [exportingSummary, setExportingSummary] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleExportHealthSummary = async () => {
    if (!health || exportingSummary) return;
    setExportingSummary(true);
    setNotice(null);
    try {
      const result = await exportHealthSummaryTextFile({
        vehicleLabel: selectedVehicle?.name || health.model || 'Vehicle',
        registration:
          selectedVehicle?.registration || health.registrationNumber || 'vehicle',
        health,
        auditEntriesCount: auditLogs.length,
      });
      setNotice(result.message);
    } finally {
      setExportingSummary(false);
    }
  };

  const loadSources = useCallback(
    async (isRefresh = false) => {
      if (!selectedVehicle?.id) {
        setHealth(null);
        setAuditLogs([]);
        setLoading(false);
        return;
      }
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const [healthRes, logsRes] = await Promise.allSettled([
          vehiclesService.getVehicleHealthScore(selectedVehicle.id),
          vehiclesService.getVehicleAuditLogs(selectedVehicle.id),
        ]);
        if (healthRes.status === 'fulfilled') {
          setHealth(healthRes.value);
          if (isRefresh) {
            setNotice('Assessment refreshed from AutoCare 360 backend.');
          }
        } else {
          const err = healthRes.reason;
          setErrorMsg(
            err instanceof ApiError
              ? err.message
              : 'Unable to load assessment sources.'
          );
        }
        if (logsRes.status === 'fulfilled') {
          setAuditLogs(logsRes.value.slice(0, 8));
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedVehicle?.id]
  );

  useEffect(() => {
    loadSources(false);
  }, [loadSources]);

  const passedChecks = health
    ? health.auditChecks.filter((c) => c.passed).length
    : 0;
  const totalChecks = health ? health.auditChecks.length : 0;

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
          <TouchableOpacity
            style={styles.headerIconButton}
            onPress={() => onNotificationsPress?.()}
          >
            <Ionicons name="notifications-outline" size={21} color="#0f172a" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.headerIconButton}
            onPress={() => onMenuPress?.()}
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
            onRefresh={() => loadSources(true)}
            tintColor="#0056A2"
          />
        }
      >
        <TouchableOpacity style={styles.backBtn} onPress={() => onBackPress?.()}>
          <Ionicons name="chevron-back" size={18} color="#0056A2" />
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>

        <Text style={styles.eyebrow}>BR-9 · AI VEHICLE HEALTH</Text>
        <Text style={styles.title}>Sources &amp; updates</Text>
        <Text style={styles.subtitle}>
          {selectedVehicle && health
            ? `${selectedVehicle.name} · Updated ${formatShortDate(health.generatedAt)}`
            : 'Live verification sources and recent vehicle audit events.'}
        </Text>

        {notice ? (
          <View style={styles.successBanner}>
            <Ionicons name="checkmark-circle" size={16} color="#15803d" />
            <Text style={styles.successBannerText}>{notice}</Text>
          </View>
        ) : null}

        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color="#0056A2" />
            <Text style={styles.stateText}>Loading verification sources...</Text>
          </View>
        ) : errorMsg ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>Could not load sources</Text>
            <Text style={styles.stateText}>{errorMsg}</Text>
            <TouchableOpacity style={styles.primaryBtn} onPress={() => loadSources(false)}>
              <Text style={styles.primaryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : !health ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>No vehicle selected</Text>
            <Text style={styles.stateText}>
              Choose a vehicle in AI Health Passport to inspect sources.
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.cardTitle}>Sources &amp; confidence</Text>
                <View style={styles.greenPill}>
                  <Text style={styles.greenPillText}>
                    {passedChecks} of {totalChecks} checks passed
                  </Text>
                </View>
              </View>

              <View style={styles.sourceRow}>
                <View>
                  <Text style={styles.sourceTitle}>Verified garage service records</Text>
                  <Text style={styles.sourceSub}>
                    {health.metrics.verifiedRecordsCount} record(s)
                  </Text>
                </View>
                <Ionicons name="shield-checkmark" size={18} color="#15803d" />
              </View>

              <View style={styles.sourceRow}>
                <View>
                  <Text style={styles.sourceTitle}>Owner self-reported records</Text>
                  <Text style={styles.sourceSub}>
                    {health.metrics.selfReportedCount} record(s)
                  </Text>
                </View>
                <Ionicons name="document-text-outline" size={18} color="#0056A2" />
              </View>

              <View style={styles.sourceRow}>
                <View>
                  <Text style={styles.sourceTitle}>Current odometer</Text>
                  <Text style={styles.sourceSub}>
                    {health.metrics.currentMileage.toLocaleString()} km ·{' '}
                    {health.metrics.mileageAnomalyDetected ? 'Anomaly flagged' : 'Consistent'}
                  </Text>
                </View>
                <Ionicons
                  name={
                    health.metrics.mileageAnomalyDetected
                      ? 'alert-circle'
                      : 'checkmark-circle'
                  }
                  size={18}
                  color={health.metrics.mileageAnomalyDetected ? '#dc2626' : '#15803d'}
                />
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Recent audit activity</Text>
              {auditLogs.length === 0 ? (
                <Text style={styles.sourceSub}>
                  No recent audit log entries recorded for this vehicle yet.
                </Text>
              ) : (
                auditLogs.map((log) => (
                  <View key={log._id} style={styles.logRow}>
                    <Text style={styles.logDate}>{formatShortDate(log.createdAt)}</Text>
                    <Text style={styles.logText}>
                      {log.description || log.action}
                    </Text>
                  </View>
                ))
              )}
            </View>

            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => loadSources(true)}
              disabled={refreshing}
            >
              <Text style={styles.primaryBtnText}>
                {refreshing ? 'Refreshing...' : 'Refresh assessment'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={handleExportHealthSummary}
              disabled={exportingSummary}
            >
              <Text style={styles.secondaryBtnText}>
                {exportingSummary
                  ? 'Exporting summary...'
                  : 'Export health summary (.txt)'}
              </Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>

      <View style={styles.bottomTabBar}>
        <TouchableOpacity style={styles.tabItem} onPress={() => onHomePress?.()}>
          <Ionicons name="home-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => onVehiclesPress?.()}>
          <Ionicons name="car-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Vehicles</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => onSharingPress?.()}>
          <Ionicons name="share-social-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Sharing</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => onHealthPress?.()}>
          <Ionicons name="pulse" size={20} color="#0056A2" />
          <Text style={[styles.tabLabel, styles.tabLabelActive]}>Health</Text>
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
  scrollContent: { padding: 16, paddingBottom: 28, gap: 12 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  backBtnText: { fontSize: 13, fontWeight: '600', color: '#0056A2' },
  eyebrow: { fontSize: 11, fontWeight: '700', color: '#0056A2', letterSpacing: 0.7 },
  title: { fontSize: 22, fontWeight: '800', color: '#0f172a' },
  subtitle: { fontSize: 13, color: '#64748b', marginBottom: 4 },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 10,
    padding: 12,
  },
  successBannerText: { flex: 1, fontSize: 12.5, color: '#15803d', fontWeight: '600' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 16,
    gap: 10,
  },
  cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  greenPill: {
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  greenPillText: { fontSize: 11, fontWeight: '700', color: '#15803d' },
  sourceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 10,
  },
  sourceTitle: { fontSize: 13.5, fontWeight: '700', color: '#0f172a' },
  sourceSub: { fontSize: 12.5, color: '#64748b', marginTop: 2 },
  logRow: { borderTopWidth: 1, borderTopColor: '#f1f5f9', paddingTop: 8, gap: 2 },
  logDate: { fontSize: 11, fontWeight: '700', color: '#0056A2' },
  logText: { fontSize: 13, color: '#334155' },
  primaryBtn: {
    backgroundColor: '#0056A2',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtnText: { fontSize: 14, fontWeight: '700', color: '#ffffff' },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryBtnText: { fontSize: 13.5, fontWeight: '700', color: '#0056A2' },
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
  bottomTabBar: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingVertical: 8,
  },
  tabItem: { flex: 1, alignItems: 'center', gap: 3 },
  tabLabel: { fontSize: 11, fontWeight: '600', color: '#64748b' },
  tabLabelActive: { color: '#0056A2' },
});
