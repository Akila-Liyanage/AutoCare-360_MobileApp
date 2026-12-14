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
import { HealthScoreAssessment } from '../types/domain.types';

export interface HealthMetricsScreenProps {
  selectedVehicle?: VehicleItem | null;
  onBackPress?: () => void;
  onMaintenanceForecastPress?: () => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onHomePress?: () => void;
  onVehiclesPress?: () => void;
  onSharingPress?: () => void;
  onHealthPress?: () => void;
}

export const HealthMetricsScreen: React.FC<HealthMetricsScreenProps> = ({
  selectedVehicle,
  onBackPress,
  onMaintenanceForecastPress,
  onNotificationsPress,
  onMenuPress,
  onHomePress,
  onVehiclesPress,
  onSharingPress,
  onHealthPress,
}) => {
  const [health, setHealth] = useState<HealthScoreAssessment | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadMetrics = useCallback(
    async (isRefresh = false) => {
      if (!selectedVehicle?.id) {
        setHealth(null);
        setLoading(false);
        return;
      }
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const res = await vehiclesService.getVehicleHealthScore(selectedVehicle.id);
        setHealth(res);
      } catch (err) {
        setErrorMsg(
          err instanceof ApiError
            ? err.message
            : 'Unable to load health metrics right now.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedVehicle?.id]
  );

  useEffect(() => {
    loadMetrics(false);
  }, [loadMetrics]);

  const maxCat = health?.confidenceBreakdown.maxScorePerCategory || 25;
  const pct = (n: number) => Math.min(100, Math.max(0, Math.round((n / maxCat) * 100)));

  const categories = health
    ? [
        {
          id: 'identity',
          title: 'Identity & Registration',
          score: health.confidenceBreakdown.identityScore,
          percent: pct(health.confidenceBreakdown.identityScore),
          detail: `${health.registrationNumber} · ${health.model}`,
          icon: 'card-outline' as const,
        },
        {
          id: 'odometer',
          title: 'Odometer Continuity',
          score: health.confidenceBreakdown.odometerScore,
          percent: pct(health.confidenceBreakdown.odometerScore),
          detail: health.metrics.mileageAnomalyDetected
            ? 'Odometer anomaly flagged in backend checks'
            : `Current reading ${health.metrics.currentMileage.toLocaleString()} km · Consistent`,
          icon: 'speedometer-outline' as const,
        },
        {
          id: 'maintenance',
          title: 'Maintenance Consistency',
          score: health.confidenceBreakdown.maintenanceScore,
          percent: pct(health.confidenceBreakdown.maintenanceScore),
          detail: `${health.metrics.verifiedRecordsCount} verified / ${health.metrics.totalServiceRecords} total records · ${health.metrics.serviceConsistency}`,
          icon: 'construct-outline' as const,
        },
        {
          id: 'compliance',
          title: 'Compliance & Documentation',
          score: health.confidenceBreakdown.complianceScore,
          percent: pct(health.confidenceBreakdown.complianceScore),
          detail: health.passportConfidenceStatus,
          icon: 'shield-checkmark-outline' as const,
        },
      ]
    : [];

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
            onRefresh={() => loadMetrics(true)}
            tintColor="#0056A2"
          />
        }
      >
        <TouchableOpacity style={styles.backBtn} onPress={() => onBackPress?.()}>
          <Ionicons name="chevron-back" size={18} color="#0056A2" />
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>

        <Text style={styles.eyebrow}>BR-9 · AI VEHICLE HEALTH</Text>
        <Text style={styles.title}>Health metrics</Text>
        <Text style={styles.subtitle}>
          {selectedVehicle
            ? `${selectedVehicle.name} · ${selectedVehicle.registration}`
            : 'Select a vehicle to view live health metrics.'}
        </Text>

        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color="#0056A2" />
            <Text style={styles.stateText}>Loading live health metrics...</Text>
          </View>
        ) : errorMsg ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>Could not load metrics</Text>
            <Text style={styles.stateText}>{errorMsg}</Text>
            <TouchableOpacity style={styles.primaryBtn} onPress={() => loadMetrics(false)}>
              <Text style={styles.primaryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : !health ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>No vehicle selected</Text>
            <Text style={styles.stateText}>
              Choose a vehicle in AI Health Passport to view category metrics.
            </Text>
          </View>
        ) : (
          <>
            {categories.map((cat) => (
              <View key={cat.id} style={styles.card}>
                <View style={styles.cardTopRow}>
                  <View style={styles.iconBox}>
                    <Ionicons name={cat.icon} size={18} color="#0056A2" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{cat.title}</Text>
                    <Text style={styles.cardDetail}>{cat.detail}</Text>
                  </View>
                  <Text style={styles.scoreBadge}>
                    {cat.score}/{maxCat}
                  </Text>
                </View>
                <View style={styles.barTrack}>
                  <View style={[styles.barFill, { width: `${cat.percent}%` }]} />
                </View>
              </View>
            ))}

            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => onMaintenanceForecastPress?.()}
            >
              <Text style={styles.primaryBtnText}>View maintenance forecast</Text>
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
    width: 36,
    height: 36,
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
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 16,
    gap: 10,
  },
  cardTopRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#ebf5ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { fontSize: 14.5, fontWeight: '700', color: '#0f172a' },
  cardDetail: { fontSize: 12.5, color: '#64748b', marginTop: 2 },
  scoreBadge: { fontSize: 14, fontWeight: '800', color: '#0056A2' },
  barTrack: { height: 6, borderRadius: 3, backgroundColor: '#e2e8f0', overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3, backgroundColor: '#0056A2' },
  primaryBtn: {
    backgroundColor: '#0056A2',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryBtnText: { fontSize: 14, fontWeight: '700', color: '#ffffff' },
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
