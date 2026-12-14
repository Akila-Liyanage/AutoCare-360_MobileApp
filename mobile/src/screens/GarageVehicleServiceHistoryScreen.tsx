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
import { servicesService } from '../services/services.service';
import { ApiError } from '../types/api.types';
import {
  formatLkr,
  formatShortDate,
  ServiceRecord,
} from '../types/domain.types';
import { GarageVehicleRecord } from './GarageVehicleRecordsScreen';

export interface GarageVehicleServiceHistoryScreenProps {
  vehicle?: GarageVehicleRecord | null;
  onBackPress?: () => void;
  onSelectServiceRecord?: (record: ServiceRecord) => void;
  onAddServiceRecordPress?: (vehicleId: string) => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onGaragePress?: () => void;
  onVehiclesPress?: () => void;
  onJobsPress?: () => void;
  onBillingPress?: () => void;
}

export const GarageVehicleServiceHistoryScreen: React.FC<
  GarageVehicleServiceHistoryScreenProps
> = ({
  vehicle,
  onBackPress,
  onSelectServiceRecord,
  onAddServiceRecordPress,
  onNotificationsPress,
  onMenuPress,
  onGaragePress,
  onVehiclesPress,
  onJobsPress,
  onBillingPress,
}) => {
  const [records, setRecords] = useState<ServiceRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadHistory = useCallback(
    async (isRefresh = false) => {
      if (!vehicle?.id) {
        setRecords([]);
        setLoading(false);
        return;
      }
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const list = await servicesService.getVehicleServices(vehicle.id);
        setRecords(list);
      } catch (err) {
        setErrorMsg(
          err instanceof ApiError
            ? err.message
            : 'Unable to load service history for this vehicle.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [vehicle?.id]
  );

  useEffect(() => {
    loadHistory(false);
  }, [loadHistory]);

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
            onRefresh={() => loadHistory(true)}
            tintColor="#0056A2"
          />
        }
      >
        <TouchableOpacity style={styles.backBtn} onPress={() => onBackPress?.()}>
          <Ionicons name="chevron-back" size={18} color="#0056A2" />
          <Text style={styles.backBtnText}>Back to Passport</Text>
        </TouchableOpacity>

        <Text style={styles.eyebrow}>GARAGE · SERVICE HISTORY</Text>
        <Text style={styles.title}>Full Service History</Text>
        <Text style={styles.subtitle}>
          {vehicle
            ? `${vehicle.registration} · ${vehicle.model}`
            : 'Select a customer vehicle to inspect its service records.'}
        </Text>

        {vehicle && onAddServiceRecordPress ? (
          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => onAddServiceRecordPress(vehicle.id)}
            activeOpacity={0.85}
          >
            <Ionicons name="add-circle-outline" size={16} color="#ffffff" />
            <Text style={styles.addBtnText}>Add Verified Service Record</Text>
          </TouchableOpacity>
        ) : null}

        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color="#0056A2" />
            <Text style={styles.stateText}>Loading vehicle service history...</Text>
          </View>
        ) : errorMsg ? (
          <View style={styles.stateCard}>
            <Ionicons name="alert-circle-outline" size={28} color="#dc2626" />
            <Text style={styles.stateTitle}>Could not load service history</Text>
            <Text style={styles.stateText}>{errorMsg}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={() => loadHistory(false)}>
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : records.length === 0 ? (
          <View style={styles.stateCard}>
            <Ionicons name="construct-outline" size={30} color="#94a3b8" />
            <Text style={styles.stateTitle}>No service records yet</Text>
            <Text style={styles.stateText}>
              No verified garage or self-reported maintenance logs exist for this vehicle yet.
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {records.map((rec) => {
              const isVerified = rec.recordSource === 'verified_garage';
              const garageLabel =
                rec.garageName ||
                (rec.garageId && typeof rec.garageId === 'object'
                  ? rec.garageId.workshopName || rec.garageId.fullName
                  : undefined) ||
                (isVerified ? 'Verified Garage' : 'Owner Self-Reported');
              return (
                <TouchableOpacity
                  key={rec._id}
                  style={styles.card}
                  activeOpacity={0.8}
                  onPress={() => onSelectServiceRecord?.(rec)}
                >
                  <View style={styles.cardTopRow}>
                    <Text style={styles.cardTitle}>{rec.serviceType}</Text>
                    <View
                      style={[
                        styles.badge,
                        isVerified ? styles.badgeGreen : styles.badgeAmber,
                      ]}
                    >
                      <Text
                        style={[
                          styles.badgeText,
                          isVerified ? styles.badgeTextGreen : styles.badgeTextAmber,
                        ]}
                      >
                        {isVerified ? 'VERIFIED GARAGE' : 'SELF-REPORTED'}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.cardWork} numberOfLines={2}>
                    {rec.workPerformed}
                  </Text>

                  <View style={styles.metaRow}>
                    <Text style={styles.metaText}>
                      {formatShortDate(rec.serviceDate)} · {rec.mileage.toLocaleString()} km
                    </Text>
                    <Text style={styles.costText}>{formatLkr(rec.totalCost)}</Text>
                  </View>

                  <View style={styles.footerRow}>
                    <Text style={styles.garageText}>{garageLabel}</Text>
                    <Ionicons name="chevron-forward" size={16} color="#94a3b8" />
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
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
  eyebrow: { fontSize: 11, fontWeight: '700', color: '#0056A2', letterSpacing: 0.7 },
  title: { fontSize: 22, fontWeight: '800', color: '#0f172a' },
  subtitle: { fontSize: 13, color: '#64748b' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#0056A2',
    borderRadius: 10,
    paddingVertical: 11,
  },
  addBtnText: { fontSize: 13.5, fontWeight: '700', color: '#ffffff' },
  list: { gap: 10 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
    gap: 6,
  },
  cardTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  cardTitle: { flex: 1, fontSize: 14.5, fontWeight: '700', color: '#0f172a' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, borderWidth: 1 },
  badgeGreen: { backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' },
  badgeAmber: { backgroundColor: '#fffbeb', borderColor: '#fde68a' },
  badgeText: { fontSize: 10, fontWeight: '700' },
  badgeTextGreen: { color: '#15803d' },
  badgeTextAmber: { color: '#b45309' },
  cardWork: { fontSize: 12.5, color: '#475569' },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  metaText: { fontSize: 12, color: '#64748b' },
  costText: { fontSize: 13.5, fontWeight: '700', color: '#0056A2' },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 6,
    marginTop: 4,
  },
  garageText: { fontSize: 12, fontWeight: '600', color: '#334155' },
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
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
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
