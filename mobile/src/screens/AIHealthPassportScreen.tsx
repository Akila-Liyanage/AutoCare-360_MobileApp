import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { VehicleItem } from './VehiclesScreen';
import { vehiclesService } from '../services/vehicles.service';
import { ApiError } from '../types/api.types';
import {
  formatShortDate,
  HealthScoreAssessment,
  vehicleToVehicleItem,
} from '../types/domain.types';

export interface AIHealthPassportScreenProps {
  selectedVehicle?: VehicleItem | null;
  vehicles?: VehicleItem[];
  onSelectVehicle?: (vehicle: VehicleItem) => void;
  onHealthMetricsPress?: () => void;
  onMaintenanceForecastPress?: () => void;
  onTrustScoreTrendPress?: () => void;
  onWhyThisScorePress?: () => void;
  onSourcesUpdatesPress?: () => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onHomePress?: () => void;
  onVehiclesPress?: () => void;
  onSharingPress?: () => void;
  onHealthPress?: () => void;
}

export const AIHealthPassportScreen: React.FC<AIHealthPassportScreenProps> = ({
  selectedVehicle,
  vehicles: propVehicles = [],
  onSelectVehicle,
  onHealthMetricsPress,
  onMaintenanceForecastPress,
  onTrustScoreTrendPress,
  onWhyThisScorePress,
  onSourcesUpdatesPress,
  onNotificationsPress,
  onMenuPress,
  onHomePress,
  onVehiclesPress,
  onSharingPress,
  onHealthPress,
}) => {
  const [vehicles, setVehicles] = useState<VehicleItem[]>(propVehicles);
  const [activeVehicle, setActiveVehicle] = useState<VehicleItem | null>(
    selectedVehicle ?? propVehicles[0] ?? null
  );
  const [health, setHealth] = useState<HealthScoreAssessment | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadHealth = useCallback(
    async (targetId?: string, isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        let resolvedList = propVehicles;
        if (resolvedList.length === 0) {
          const fetched = await vehiclesService.getVehicles();
          resolvedList = fetched.map(vehicleToVehicleItem);
          setVehicles(resolvedList);
        }
        const chosen =
          (targetId
            ? resolvedList.find((v) => v.id === targetId)
            : null) ??
          selectedVehicle ??
          resolvedList[0] ??
          null;

        setActiveVehicle(chosen);
        if (!chosen) {
          setHealth(null);
          return;
        }
        onSelectVehicle?.(chosen);
        const assessment = await vehiclesService.getVehicleHealthScore(chosen.id);
        setHealth(assessment);
      } catch (err) {
        setErrorMsg(
          err instanceof ApiError
            ? err.message
            : 'Unable to load vehicle health assessment right now.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [propVehicles, selectedVehicle, onSelectVehicle]
  );

  useEffect(() => {
    loadHealth(selectedVehicle?.id, false);
  }, [selectedVehicle?.id]);

  const maxCat = health?.confidenceBreakdown?.maxScorePerCategory || 25;
  const toPercent = (val: number) =>
    Math.min(100, Math.max(0, Math.round((val / maxCat) * 100)));

  const breakdownRows = health
    ? [
        {
          id: 'identity',
          label: 'Identity',
          score: toPercent(health.confidenceBreakdown.identityScore),
          raw: `${health.confidenceBreakdown.identityScore}/${maxCat}`,
          icon: 'card-outline' as const,
        },
        {
          id: 'odometer',
          label: 'Odometer',
          score: toPercent(health.confidenceBreakdown.odometerScore),
          raw: `${health.confidenceBreakdown.odometerScore}/${maxCat}`,
          icon: 'speedometer-outline' as const,
        },
        {
          id: 'maintenance',
          label: 'Maintenance',
          score: toPercent(health.confidenceBreakdown.maintenanceScore),
          raw: `${health.confidenceBreakdown.maintenanceScore}/${maxCat}`,
          icon: 'construct-outline' as const,
        },
        {
          id: 'compliance',
          label: 'Compliance',
          score: toPercent(health.confidenceBreakdown.complianceScore),
          raw: `${health.confidenceBreakdown.complianceScore}/${maxCat}`,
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
            activeOpacity={0.7}
            accessibilityLabel="Notifications"
          >
            <Ionicons name="notifications-outline" size={21} color="#0f172a" />
          </TouchableOpacity>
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
            onRefresh={() => loadHealth(activeVehicle?.id, true)}
            tintColor="#0056A2"
          />
        }
      >
        <View style={styles.pageIntro}>
          <Text style={styles.eyebrow}>BR-9 · AI VEHICLE HEALTH</Text>
          <Text style={styles.pageTitle}>AI Health Passport</Text>
          <Text style={styles.pageSubtitle}>
            Live trust score, audit confidence, and service predictions from your vehicle ledger.
          </Text>
        </View>

        {vehicles.length > 1 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.vehicleChipsRow}
            style={{ marginBottom: 12 }}
          >
            {vehicles.map((v) => {
              const active = v.id === activeVehicle?.id;
              return (
                <Pressable
                  key={v.id}
                  style={[styles.vehicleChip, active ? styles.vehicleChipActive : null]}
                  onPress={() => loadHealth(v.id, false)}
                >
                  <Text
                    style={[
                      styles.vehicleChipText,
                      active ? styles.vehicleChipTextActive : null,
                    ]}
                  >
                    {v.registration} · {v.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color="#0056A2" />
            <Text style={styles.stateText}>Loading live health assessment...</Text>
          </View>
        ) : errorMsg ? (
          <View style={styles.stateCard}>
            <Ionicons name="alert-circle-outline" size={28} color="#dc2626" />
            <Text style={styles.stateTitle}>Could not load health score</Text>
            <Text style={styles.stateText}>{errorMsg}</Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => loadHealth(activeVehicle?.id, false)}
            >
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : !activeVehicle || !health ? (
          <View style={styles.stateCard}>
            <Ionicons name="car-outline" size={32} color="#94a3b8" />
            <Text style={styles.stateTitle}>No registered vehicle</Text>
            <Text style={styles.stateText}>
              Register a vehicle first to generate its live AI Health Passport.
            </Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => onVehiclesPress?.()}
            >
              <Text style={styles.retryBtnText}>Go to Vehicles</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <LinearGradient
              colors={['#003566', '#0056A2', '#0891b2']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.heroCard}
            >
              <View style={styles.heroTopRow}>
                <View>
                  <Text style={styles.heroPlate}>{health.registrationNumber}</Text>
                  <Text style={styles.heroModel}>{health.model}</Text>
                </View>
                <View style={styles.ratingPill}>
                  <Ionicons name="shield-checkmark" size={13} color="#15803d" />
                  <Text style={styles.ratingPillText}>{health.ratingCategory}</Text>
                </View>
              </View>

              <View style={styles.scoreRow}>
                <View style={styles.scoreCircle}>
                  <Text style={styles.scoreNumber}>{health.trustScore}</Text>
                  <Text style={styles.scoreOutOf}>/ {health.maxScore}</Text>
                </View>
                <View style={styles.scoreMetaCol}>
                  <Text style={styles.scoreMetaTitle}>
                    Passport confidence: {health.passportConfidence}%
                  </Text>
                  <Text style={styles.scoreMetaSub}>
                    {health.passportConfidenceStatus}
                  </Text>
                  <Text style={styles.scoreMetaSub}>
                    {health.metrics.verifiedRecordsCount} verified ·{' '}
                    {health.metrics.selfReportedCount} self-reported record(s)
                  </Text>
                  <Text style={styles.scoreMetaDate}>
                    Updated {formatShortDate(health.generatedAt)}
                  </Text>
                </View>
              </View>
            </LinearGradient>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Confidence Breakdown</Text>
              <View style={styles.metricsGrid}>
                {breakdownRows.map((row) => (
                  <View key={row.id} style={styles.metricTile}>
                    <View style={styles.metricTop}>
                      <Ionicons name={row.icon} size={16} color="#0056A2" />
                      <Text style={styles.metricScore}>{row.raw}</Text>
                    </View>
                    <Text style={styles.metricLabel}>{row.label}</Text>
                    <View style={styles.barTrack}>
                      <View style={[styles.barFill, { width: `${row.score}%` }]} />
                    </View>
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Next Service Prediction</Text>
              <Text style={styles.predHeadline}>
                {health.aiPrediction.recommendedWork || 'Routine inspection'}
              </Text>
              <Text style={styles.predMeta}>
                Current odometer: {health.metrics.currentMileage.toLocaleString()} km
                {health.aiPrediction.nextServiceRecommendedMileage !== null
                  ? ` · Next due: ${health.aiPrediction.nextServiceRecommendedMileage.toLocaleString()} km`
                  : ''}
              </Text>
              {health.aiPrediction.kmRemainingToService !== null ? (
                <Text style={styles.predRemaining}>
                  {health.aiPrediction.kmRemainingToService >= 0
                    ? `${health.aiPrediction.kmRemainingToService.toLocaleString()} km remaining`
                    : `${Math.abs(health.aiPrediction.kmRemainingToService).toLocaleString()} km overdue`}
                  {' · '}Confidence: {health.aiPrediction.confidenceLevel}
                </Text>
              ) : null}
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Explore Health Details</Text>
              {[
                {
                  label: 'Health metrics',
                  sub: 'Identity, odometer, maintenance & compliance scores',
                  onPress: onHealthMetricsPress,
                },
                {
                  label: 'Maintenance forecast',
                  sub: 'Predicted service mileage & overdue status',
                  onPress: onMaintenanceForecastPress,
                },
                {
                  label: 'Trust score trend',
                  sub: 'Current live score & historical tracking status',
                  onPress: onTrustScoreTrendPress,
                },
                {
                  label: 'Why this score',
                  sub: 'Backend audit checks explaining your score',
                  onPress: onWhyThisScorePress,
                },
                {
                  label: 'Sources & updates',
                  sub: 'Verification sources, audit logs & live refresh',
                  onPress: onSourcesUpdatesPress,
                },
              ].map((row, idx, arr) => (
                <View key={row.label}>
                  <TouchableOpacity
                    style={styles.navRow}
                    onPress={() => row.onPress?.()}
                    activeOpacity={0.75}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.navRowTitle}>{row.label}</Text>
                      <Text style={styles.navRowSub}>{row.sub}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color="#94a3b8" />
                  </TouchableOpacity>
                  {idx < arr.length - 1 ? <View style={styles.divider} /> : null}
                </View>
              ))}
            </View>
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
  pageIntro: { marginBottom: 4 },
  eyebrow: { fontSize: 11, fontWeight: '700', color: '#0056A2', letterSpacing: 0.7 },
  pageTitle: { fontSize: 23, fontWeight: '800', color: '#0f172a', marginTop: 4 },
  pageSubtitle: { fontSize: 13, color: '#64748b', marginTop: 4, lineHeight: 19 },
  vehicleChipsRow: { gap: 8 },
  vehicleChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
  },
  vehicleChipActive: { borderColor: '#0056A2', backgroundColor: '#ebf5ff' },
  vehicleChipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  vehicleChipTextActive: { color: '#0056A2' },
  heroCard: { borderRadius: 18, padding: 18, gap: 14 },
  heroTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  heroPlate: { fontSize: 12, fontWeight: '700', color: '#bae6fd' },
  heroModel: { fontSize: 19, fontWeight: '800', color: '#ffffff', marginTop: 2 },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f0fdf4',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  ratingPillText: { fontSize: 11, fontWeight: '700', color: '#15803d' },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  scoreCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreNumber: { fontSize: 28, fontWeight: '800', color: '#ffffff' },
  scoreOutOf: { fontSize: 11, color: '#e0f2fe' },
  scoreMetaCol: { flex: 1, gap: 3 },
  scoreMetaTitle: { fontSize: 14, fontWeight: '700', color: '#ffffff' },
  scoreMetaSub: { fontSize: 12, color: '#e0f2fe' },
  scoreMetaDate: { fontSize: 11, color: '#bae6fd', marginTop: 2 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 16,
    gap: 10,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  metricTile: {
    width: '48%',
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 10,
    gap: 6,
  },
  metricTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  metricScore: { fontSize: 13, fontWeight: '700', color: '#0f172a' },
  metricLabel: { fontSize: 12, fontWeight: '600', color: '#475569' },
  barTrack: { height: 6, borderRadius: 3, backgroundColor: '#e2e8f0', overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3, backgroundColor: '#0056A2' },
  predHeadline: { fontSize: 15, fontWeight: '700', color: '#0056A2' },
  predMeta: { fontSize: 13, color: '#334155' },
  predRemaining: { fontSize: 12.5, fontWeight: '600', color: '#0891b2' },
  navRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, gap: 10 },
  navRowTitle: { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  navRowSub: { fontSize: 12, color: '#64748b', marginTop: 2 },
  divider: { height: 1, backgroundColor: '#f1f5f9' },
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
    marginTop: 4,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#0056A2',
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
  tabLabelActive: { color: '#0056A2' },
});
