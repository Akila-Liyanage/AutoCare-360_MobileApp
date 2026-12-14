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
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { GarageVehicleRecord } from './GarageVehicleRecordsScreen';
import { vehiclesService } from '../services/vehicles.service';
import { servicesService } from '../services/services.service';
import { ApiError } from '../types/api.types';
import {
  formatLkr,
  formatShortDate,
  HealthScoreAssessment,
  ServiceRecord,
  Vehicle,
} from '../types/domain.types';

export interface GarageVehiclePassportScreenProps {
  vehicle?: GarageVehicleRecord | null;
  onBackPress?: () => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onAddServiceRecordPress?: (vehicleId: string) => void;
  onViewFullHistoryPress?: (vehicleId: string) => void;
  onTransferOwnershipPress?: (vehicleId: string) => void;
  onGaragePress?: () => void;
  onVehiclesPress?: () => void;
  onJobsPress?: () => void;
  onBillingPress?: () => void;
}

export const GarageVehiclePassportScreen: React.FC<
  GarageVehiclePassportScreenProps
> = ({
  vehicle: selectedVehicle,
  onBackPress,
  onNotificationsPress,
  onMenuPress,
  onAddServiceRecordPress,
  onViewFullHistoryPress,
  onTransferOwnershipPress,
  onGaragePress,
  onVehiclesPress,
  onJobsPress,
  onBillingPress,
}) => {
  const [vehicleDetail, setVehicleDetail] = useState<Vehicle | null>(null);
  const [recentServices, setRecentServices] = useState<ServiceRecord[]>([]);
  const [health, setHealth] = useState<HealthScoreAssessment | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const vehicleId = selectedVehicle?.id;

  const loadPassport = useCallback(
    async (isRefresh = false) => {
      if (!vehicleId) {
        setLoading(false);
        return;
      }
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const [vehRes, srvRes, healthRes] = await Promise.allSettled([
          vehiclesService.getVehicleById(vehicleId),
          servicesService.getVehicleServices(vehicleId),
          vehiclesService.getVehicleHealthScore(vehicleId),
        ]);
        if (vehRes.status === 'fulfilled') {
          setVehicleDetail(vehRes.value);
        } else {
          const err = vehRes.reason;
          setErrorMsg(
            err instanceof ApiError
              ? err.message
              : 'Unable to load vehicle passport details.'
          );
        }
        if (srvRes.status === 'fulfilled') {
          setRecentServices(srvRes.value.slice(0, 3));
        }
        if (healthRes.status === 'fulfilled') {
          setHealth(healthRes.value);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [vehicleId]
  );

  useEffect(() => {
    loadPassport(false);
  }, [loadPassport]);

  const regNumber =
    vehicleDetail?.registrationNumber || selectedVehicle?.registration || 'Not provided';
  const modelTitle = vehicleDetail
    ? `${vehicleDetail.manufacturer} ${vehicleDetail.model}`
    : selectedVehicle?.model || 'No vehicle selected';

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
            onRefresh={() => loadPassport(true)}
            tintColor="#0056A2"
          />
        }
      >
        <TouchableOpacity style={styles.backBtn} onPress={() => onBackPress?.()}>
          <Ionicons name="chevron-back" size={18} color="#0056A2" />
          <Text style={styles.backBtnText}>Back to Vehicles</Text>
        </TouchableOpacity>

        {!vehicleId ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>No vehicle selected</Text>
            <Text style={styles.stateText}>
              Select or look up a customer vehicle first to inspect its digital passport.
            </Text>
          </View>
        ) : loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color="#0056A2" />
            <Text style={styles.stateText}>Loading live vehicle passport...</Text>
          </View>
        ) : errorMsg ? (
          <View style={styles.stateCard}>
            <Ionicons name="alert-circle-outline" size={28} color="#dc2626" />
            <Text style={styles.stateTitle}>Could not load passport</Text>
            <Text style={styles.stateText}>{errorMsg}</Text>
            <TouchableOpacity style={styles.primaryBtn} onPress={() => loadPassport(false)}>
              <Text style={styles.primaryBtnText}>Retry</Text>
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
                  <Text style={styles.heroPlate}>{regNumber}</Text>
                  <Text style={styles.heroModel}>{modelTitle}</Text>
                </View>
                <View style={styles.scorePill}>
                  <Ionicons name="shield-checkmark" size={12} color="#15803d" />
                  <Text style={styles.scorePillText}>
                    {health ? `Trust ${health.trustScore}/100` : 'VERIFIED'}
                  </Text>
                </View>
              </View>

              <View style={styles.heroSpecsRow}>
                <View style={styles.heroSpec}>
                  <Text style={styles.specLabel}>Year</Text>
                  <Text style={styles.specValue}>
                    {vehicleDetail?.manufacturingYear ?? selectedVehicle?.year ?? '—'}
                  </Text>
                </View>
                <View style={styles.heroSpec}>
                  <Text style={styles.specLabel}>Fuel</Text>
                  <Text style={styles.specValue}>
                    {vehicleDetail?.fuelType || selectedVehicle?.fuelType || '—'}
                  </Text>
                </View>
                <View style={styles.heroSpec}>
                  <Text style={styles.specLabel}>Odometer</Text>
                  <Text style={styles.specValue}>
                    {(vehicleDetail?.currentMileage ?? selectedVehicle?.currentMileage ?? 0).toLocaleString()} km
                  </Text>
                </View>
              </View>
            </LinearGradient>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Vehicle Specifications</Text>
              {[
                { label: 'VIN / Chassis', value: vehicleDetail?.vin || 'Restricted / Not provided' },
                { label: 'Transmission', value: vehicleDetail?.transmission || 'Not specified' },
                { label: 'Vehicle Type', value: vehicleDetail?.vehicleType || 'Not specified' },
                { label: 'Color', value: vehicleDetail?.color || 'Not specified' },
                {
                  label: 'Status',
                  value: (vehicleDetail?.status || 'active').toUpperCase(),
                },
              ].map((row) => (
                <View key={row.label} style={styles.kvRow}>
                  <Text style={styles.kvLabel}>{row.label}</Text>
                  <Text style={styles.kvVal}>{row.value}</Text>
                </View>
              ))}
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Recent Service History</Text>
              {recentServices.length === 0 ? (
                <Text style={styles.emptyText}>No service records logged yet.</Text>
              ) : (
                recentServices.map((srv) => (
                  <View key={srv._id} style={styles.srvRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.srvTitle}>{srv.serviceType}</Text>
                      <Text style={styles.srvMeta}>
                        {formatShortDate(srv.serviceDate)} · {srv.mileage.toLocaleString()} km
                      </Text>
                    </View>
                    <Text style={styles.srvCost}>{formatLkr(srv.totalCost)}</Text>
                  </View>
                ))
              )}
            </View>

            <View style={styles.actionsCol}>
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => onAddServiceRecordPress?.(vehicleId)}
                activeOpacity={0.85}
              >
                <Ionicons name="add-circle-outline" size={16} color="#ffffff" />
                <Text style={styles.primaryBtnText}>Add Verified Service Record</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={() => onViewFullHistoryPress?.(vehicleId)}
                activeOpacity={0.8}
              >
                <Ionicons name="time-outline" size={16} color="#0056A2" />
                <Text style={styles.secondaryBtnText}>View full service history</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={() => onTransferOwnershipPress?.(vehicleId)}
                activeOpacity={0.8}
              >
                <Ionicons name="information-circle-outline" size={16} color="#0056A2" />
                <Text style={styles.secondaryBtnText}>Transfer / ownership info</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </ScrollView>

      <View style={styles.bottomTabBar}>
        <TouchableOpacity style={styles.tabItem} onPress={() => onGaragePress?.()}>
          <Ionicons name="home-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Garage</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => onVehiclesPress?.()}>
          <Ionicons name="car" size={20} color="#0056A2" />
          <Text style={[styles.tabLabel, styles.tabLabelActive]}>Vehicles</Text>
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
  heroCard: { borderRadius: 18, padding: 18, gap: 14 },
  heroTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  heroPlate: { fontSize: 12.5, fontWeight: '700', color: '#bae6fd' },
  heroModel: { fontSize: 20, fontWeight: '800', color: '#ffffff', marginTop: 2 },
  scorePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f0fdf4',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  scorePillText: { fontSize: 11, fontWeight: '700', color: '#15803d' },
  heroSpecsRow: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 6 },
  heroSpec: { flex: 1 },
  specLabel: { fontSize: 11, color: '#bae6fd' },
  specValue: { fontSize: 14, fontWeight: '700', color: '#ffffff', marginTop: 2 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 16,
    gap: 10,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  kvRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 8,
    gap: 10,
  },
  kvLabel: { fontSize: 12.5, color: '#64748b' },
  kvVal: { fontSize: 13, fontWeight: '700', color: '#0f172a' },
  srvRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 8,
    gap: 8,
  },
  srvTitle: { fontSize: 13.5, fontWeight: '700', color: '#0f172a' },
  srvMeta: { fontSize: 12, color: '#64748b', marginTop: 2 },
  srvCost: { fontSize: 13.5, fontWeight: '700', color: '#0056A2' },
  emptyText: { fontSize: 13, color: '#64748b' },
  actionsCol: { gap: 8 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#0056A2',
    borderRadius: 12,
    paddingVertical: 13,
  },
  primaryBtnText: { fontSize: 14, fontWeight: '700', color: '#ffffff' },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    backgroundColor: '#ebf5ff',
    borderRadius: 12,
    paddingVertical: 12,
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
