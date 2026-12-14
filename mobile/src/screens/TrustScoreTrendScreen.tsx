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
import { formatShortDate, HealthScoreAssessment } from '../types/domain.types';

export interface TrustScoreTrendScreenProps {
  selectedVehicle?: VehicleItem | null;
  onBackPress?: () => void;
  onScoreFactorsPress?: () => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onHomePress?: () => void;
  onVehiclesPress?: () => void;
  onSharingPress?: () => void;
  onHealthPress?: () => void;
}

export const TrustScoreTrendScreen: React.FC<TrustScoreTrendScreenProps> = ({
  selectedVehicle,
  onBackPress,
  onScoreFactorsPress,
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

  const loadCurrentScore = useCallback(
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
            : 'Unable to load current trust score.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedVehicle?.id]
  );

  useEffect(() => {
    loadCurrentScore(false);
  }, [loadCurrentScore]);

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
            onRefresh={() => loadCurrentScore(true)}
            tintColor="#0056A2"
          />
        }
      >
        <TouchableOpacity style={styles.backBtn} onPress={() => onBackPress?.()}>
          <Ionicons name="chevron-back" size={18} color="#0056A2" />
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>

        <Text style={styles.eyebrow}>BR-9 · AI VEHICLE HEALTH</Text>
        <Text style={styles.title}>Trust score trend</Text>
        <Text style={styles.subtitle}>
          {selectedVehicle
            ? `${selectedVehicle.name} · ${selectedVehicle.registration}`
            : 'Select a vehicle to check its current trust score.'}
        </Text>

        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color="#0056A2" />
            <Text style={styles.stateText}>Loading live trust score...</Text>
          </View>
        ) : errorMsg ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>Could not load trust score</Text>
            <Text style={styles.stateText}>{errorMsg}</Text>
            <TouchableOpacity style={styles.primaryBtn} onPress={() => loadCurrentScore(false)}>
              <Text style={styles.primaryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : !health ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>No vehicle selected</Text>
            <Text style={styles.stateText}>
              Choose a vehicle in AI Health Passport to view its live trust score.
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.cardLabel}>CURRENT LIVE TRUST SCORE</Text>
              <View style={styles.scoreRow}>
                <Text style={styles.bigScore}>{health.trustScore}</Text>
                <Text style={styles.maxScore}>/ {health.maxScore}</Text>
                <View style={styles.ratingBadge}>
                  <Text style={styles.ratingBadgeText}>{health.ratingCategory}</Text>
                </View>
              </View>
              <Text style={styles.metaText}>
                Passport confidence: {health.passportConfidence}% · Generated{' '}
                {formatShortDate(health.generatedAt)}
              </Text>
            </View>

            <View style={styles.infoCard}>
              <Ionicons name="information-circle-outline" size={20} color="#0056A2" />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.infoTitle}>
                  Historical trend data is not available yet
                </Text>
                <Text style={styles.infoBody}>
                  The AutoCare 360 backend currently computes your live Trust Score on demand and does not yet store monthly historical snapshots. Your current score above is live from your vehicle records.
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.actionRow}
              onPress={() => onScoreFactorsPress?.()}
              activeOpacity={0.8}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.actionTitle}>Explore score factors</Text>
                <Text style={styles.actionSub}>
                  See the live audit checks behind your score of {health.trustScore}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#94a3b8" />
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
    gap: 8,
  },
  cardLabel: { fontSize: 11, fontWeight: '700', color: '#64748b', letterSpacing: 0.5 },
  scoreRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  bigScore: { fontSize: 40, fontWeight: '800', color: '#0056A2' },
  maxScore: { fontSize: 16, fontWeight: '600', color: '#64748b' },
  ratingBadge: {
    marginLeft: 'auto',
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  ratingBadgeText: { fontSize: 11.5, fontWeight: '700', color: '#15803d' },
  metaText: { fontSize: 12.5, color: '#475569' },
  infoCard: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: '#ebf5ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 14,
    padding: 14,
  },
  infoTitle: { fontSize: 13.5, fontWeight: '700', color: '#0056A2' },
  infoBody: { fontSize: 12.5, color: '#1e3a8a', lineHeight: 18 },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 16,
    gap: 10,
  },
  actionTitle: { fontSize: 14.5, fontWeight: '700', color: '#0f172a' },
  actionSub: { fontSize: 12.5, color: '#64748b', marginTop: 2 },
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
