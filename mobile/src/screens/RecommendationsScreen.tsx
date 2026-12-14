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

export interface RecommendationsScreenProps {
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

export const RecommendationsScreen: React.FC<RecommendationsScreenProps> = ({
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
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadRecommendations = useCallback(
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
            : 'Unable to load recommendations right now.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedVehicle?.id]
  );

  useEffect(() => {
    loadRecommendations(false);
  }, [loadRecommendations]);

  const failedChecks = health
    ? health.auditChecks.filter((c) => !c.passed)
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
            onRefresh={() => loadRecommendations(true)}
            tintColor="#0056A2"
          />
        }
      >
        <TouchableOpacity style={styles.backBtn} onPress={() => onBackPress?.()}>
          <Ionicons name="chevron-back" size={18} color="#0056A2" />
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>

        <Text style={styles.eyebrow}>BR-9 · AI MAINTENANCE INTELLIGENCE</Text>
        <Text style={styles.title}>Recommendations</Text>
        <Text style={styles.subtitle}>
          {selectedVehicle
            ? `${selectedVehicle.name} · Actions & prediction signals`
            : 'Select a vehicle to view live recommendations.'}
        </Text>

        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color="#0056A2" />
            <Text style={styles.stateText}>Loading recommendations...</Text>
          </View>
        ) : errorMsg ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>Could not load recommendations</Text>
            <Text style={styles.stateText}>{errorMsg}</Text>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => loadRecommendations(false)}
            >
              <Text style={styles.primaryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : !health ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>No vehicle selected</Text>
            <Text style={styles.stateText}>
              Choose a vehicle in AI Health Passport to see recommended actions.
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {health.metrics.serviceOverdue ? 'Action recommended' : 'AI estimate'} ·{' '}
                  {health.aiPrediction.confidenceLevel}
                </Text>
              </View>
              <Text style={styles.cardTitle}>
                {health.aiPrediction.recommendedWork || 'Routine service check'}
              </Text>
              <Text style={styles.bodyText}>
                {health.aiPrediction.nextServiceRecommendedMileage !== null
                  ? `Recommended near ${health.aiPrediction.nextServiceRecommendedMileage.toLocaleString()} km (current: ${health.metrics.currentMileage.toLocaleString()} km).`
                  : `Current odometer is ${health.metrics.currentMileage.toLocaleString()} km.`}
              </Text>
            </View>

            {failedChecks.length > 0 ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Items to Improve Trust Score</Text>
                {failedChecks.map((check, idx) => (
                  <View key={`${check.name}-${idx}`} style={styles.signalRow}>
                    <Ionicons name="alert-circle-outline" size={16} color="#b45309" />
                    <Text style={styles.signalText}>
                      {check.name}: {check.message}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Prediction signals</Text>
              <View style={styles.signalRow}>
                <Ionicons name="shield-checkmark-outline" size={16} color="#0056A2" />
                <Text style={styles.signalText}>
                  {health.metrics.verifiedRecordsCount} verified garage record(s) ·{' '}
                  {health.metrics.selfReportedCount} self-reported record(s)
                </Text>
              </View>
              <View style={styles.signalRow}>
                <Ionicons name="speedometer-outline" size={16} color="#0056A2" />
                <Text style={styles.signalText}>
                  Current odometer: {health.metrics.currentMileage.toLocaleString()} km ·{' '}
                  {health.metrics.mileageAnomalyDetected ? 'Anomaly detected' : 'No anomaly detected'}
                </Text>
              </View>
              <View style={styles.signalRow}>
                <Ionicons name="analytics-outline" size={16} color="#0056A2" />
                <Text style={styles.signalText}>
                  Service consistency: {health.metrics.serviceConsistency} · Passport confidence:{' '}
                  {health.passportConfidence}%
                </Text>
              </View>
            </View>

            <View style={styles.infoCard}>
              <Ionicons name="information-circle-outline" size={18} color="#0056A2" />
              <Text style={styles.infoText}>
                New verified service records and odometer updates automatically recalculate your Trust Score and next service estimate. Estimates are not confirmed mechanical faults.
              </Text>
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
    gap: 8,
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: '#ebf5ff',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: { fontSize: 11, fontWeight: '700', color: '#0056A2' },
  cardTitle: { fontSize: 15.5, fontWeight: '700', color: '#0f172a' },
  bodyText: { fontSize: 13, color: '#475569', lineHeight: 19 },
  signalRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingTop: 4 },
  signalText: { flex: 1, fontSize: 13, color: '#334155', lineHeight: 18 },
  infoCard: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#ebf5ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 12,
    padding: 14,
  },
  infoText: { flex: 1, fontSize: 12.5, color: '#1e3a8a', lineHeight: 18 },
  primaryBtn: {
    backgroundColor: '#0056A2',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  primaryBtnText: { fontSize: 13.5, fontWeight: '700', color: '#ffffff' },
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
