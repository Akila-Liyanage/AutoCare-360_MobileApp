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
import { vehiclesService } from '../services/vehicles.service';
import { ApiError } from '../types/api.types';
import { formatShortDate, Vehicle } from '../types/domain.types';
import { GarageVehicleRecord } from './GarageVehicleRecordsScreen';

export interface GarageOwnershipInfoScreenProps {
  vehicle?: GarageVehicleRecord | null;
  onBackPress?: () => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onGaragePress?: () => void;
  onVehiclesPress?: () => void;
  onJobsPress?: () => void;
  onBillingPress?: () => void;
}

export const GarageOwnershipInfoScreen: React.FC<GarageOwnershipInfoScreenProps> = ({
  vehicle: selectedVehicle,
  onBackPress,
  onNotificationsPress,
  onMenuPress,
  onGaragePress,
  onVehiclesPress,
  onJobsPress,
  onBillingPress,
}) => {
  const [vehicleDetail, setVehicleDetail] = useState<Vehicle | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadVehicle = useCallback(
    async (isRefresh = false) => {
      if (!selectedVehicle?.id) {
        setVehicleDetail(null);
        setLoading(false);
        return;
      }
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const res = await vehiclesService.getVehicleById(selectedVehicle.id);
        setVehicleDetail(res);
      } catch (err) {
        setErrorMsg(
          err instanceof ApiError
            ? err.message
            : 'Unable to load vehicle ownership information.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedVehicle?.id]
  );

  useEffect(() => {
    loadVehicle(false);
  }, [loadVehicle]);

  const ownerDisplay =
    vehicleDetail?.ownerId && typeof vehicleDetail.ownerId === 'object'
      ? vehicleDetail.ownerId.fullName || 'Registered Vehicle Owner'
      : selectedVehicle?.ownerName || 'Registered Vehicle Owner';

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
            onRefresh={() => loadVehicle(true)}
            tintColor="#0056A2"
          />
        }
      >
        <TouchableOpacity style={styles.backBtn} onPress={() => onBackPress?.()}>
          <Ionicons name="chevron-back" size={18} color="#0056A2" />
          <Text style={styles.backBtnText}>Back to Passport</Text>
        </TouchableOpacity>

        <Text style={styles.eyebrow}>GARAGE · READ-ONLY OWNERSHIP SUMMARY</Text>
        <Text style={styles.title}>Ownership &amp; Registration Info</Text>
        <Text style={styles.subtitle}>
          Garage-authorized summary only. Private owner contact details are protected by platform privacy controls.
        </Text>

        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color="#0056A2" />
            <Text style={styles.stateText}>Loading authorized ownership info...</Text>
          </View>
        ) : errorMsg ? (
          <View style={styles.stateCard}>
            <Ionicons name="alert-circle-outline" size={28} color="#dc2626" />
            <Text style={styles.stateTitle}>Could not load ownership info</Text>
            <Text style={styles.stateText}>{errorMsg}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={() => loadVehicle(false)}>
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : !vehicleDetail && !selectedVehicle ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>No vehicle selected</Text>
            <Text style={styles.stateText}>
              Select a customer vehicle first to inspect its registration status.
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Authorized Registration Summary</Text>
              {[
                {
                  label: 'Registration plate',
                  value:
                    vehicleDetail?.registrationNumber ||
                    selectedVehicle?.registration ||
                    'Not provided',
                },
                {
                  label: 'Vehicle',
                  value: vehicleDetail
                    ? `${vehicleDetail.manufacturer} ${vehicleDetail.model} (${vehicleDetail.manufacturingYear})`
                    : selectedVehicle?.model || 'Not provided',
                },
                {
                  label: 'Registered owner',
                  value: ownerDisplay,
                },
                {
                  label: 'Passport status',
                  value: (vehicleDetail?.status || 'active').toUpperCase(),
                },
                {
                  label: 'Registration jurisdiction',
                  value: vehicleDetail?.registrationJurisdiction || 'Not specified',
                },
                {
                  label: 'Last service logged',
                  value: vehicleDetail?.lastServiceDate
                    ? formatShortDate(vehicleDetail.lastServiceDate)
                    : 'No service logged yet',
                },
              ].map((row) => (
                <View key={row.label} style={styles.kvRow}>
                  <Text style={styles.kvLabel}>{row.label}</Text>
                  <Text style={styles.kvVal}>{row.value}</Text>
                </View>
              ))}
            </View>

            <View style={styles.infoCard}>
              <Ionicons name="lock-closed-outline" size={18} color="#0056A2" />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.infoTitle}>Ownership transfers are owner-controlled</Text>
                <Text style={styles.infoText}>
                  Verified garages have read-only visibility into vehicle registration status. Initiating or accepting a vehicle ownership transfer is exclusively authorized for the registered vehicle owner.
                </Text>
              </View>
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
  eyebrow: { fontSize: 11, fontWeight: '700', color: '#0056A2', letterSpacing: 0.7 },
  title: { fontSize: 22, fontWeight: '800', color: '#0f172a' },
  subtitle: { fontSize: 13, color: '#64748b', lineHeight: 19 },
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
    paddingTop: 10,
    gap: 12,
  },
  kvLabel: { fontSize: 12.5, color: '#64748b' },
  kvVal: { fontSize: 13, fontWeight: '700', color: '#0f172a', textAlign: 'right', flex: 1 },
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
  infoText: { fontSize: 12.5, color: '#1e3a8a', lineHeight: 18 },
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
