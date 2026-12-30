import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { vehiclesService } from '../services/vehicles.service';
import { ApiError } from '../types/api.types';
import {
  formatShortDate,
  GarageCustomerVehicle,
  Vehicle,
} from '../types/domain.types';
import {
  InlineNotice,
  InlineRefreshBar,
  NotificationBellButton,
  SkeletonCardList,
} from '../components/ui';

export type GarageVehicleRecordStatus =
  | 'verified'
  | 'pending-link'
  | 'service-due';

export type GarageVehicleRecord = {
  id: string;
  registration: string;
  model: string;
  owner: string;
  ownerName?: string;
  lastService: string;
  status: GarageVehicleRecordStatus;
  currentMileage?: number;
  vin?: string;
  year?: number;
  fuelType?: string;
  transmission?: string;
};

export const customerVehicleToGarageRecord = (
  v: GarageCustomerVehicle | Vehicle
): GarageVehicleRecord => {
  const ownerObj =
    v.ownerId && typeof v.ownerId === 'object' ? v.ownerId : undefined;
  const ownerName =
    ('ownerName' in v && v.ownerName) ||
    (ownerObj && 'fullName' in ownerObj ? ownerObj.fullName : undefined) ||
    'Registered Owner';
  const lastServiceDate =
    ('latestService' in v && v.latestService?.serviceDate) || v.lastServiceDate;
  const hasOwner = Boolean(v.ownerId);

  return {
    id: v._id,
    registration: v.registrationNumber,
    model: `${v.manufacturer} ${v.model}`.trim(),
    owner: ownerName,
    ownerName,
    lastService: lastServiceDate ? formatShortDate(lastServiceDate) : 'No service yet',
    status: !hasOwner ? 'pending-link' : 'verified',
    currentMileage: v.currentMileage,
    vin: v.vin,
    year: v.manufacturingYear,
    fuelType: v.fuelType,
    transmission: v.transmission,
  };
};

export interface GarageVehicleRecordsScreenProps {
  initialVehicles?: GarageVehicleRecord[];
  unreadNotificationsCount?: number;
  onBackPress?: () => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onVehiclesLoaded?: (vehicles: GarageVehicleRecord[]) => void;
  onViewPassportPress?: (vehicleId: string, vehicle?: GarageVehicleRecord) => void;
  onAddRecordPress?: (vehicleId: string, vehicle?: GarageVehicleRecord) => void;
  onGaragePress?: () => void;
  onVehiclesPress?: () => void;
  onJobsPress?: () => void;
  onBillingPress?: () => void;
}

export const GarageVehicleRecordsScreen: React.FC<
  GarageVehicleRecordsScreenProps
> = ({
  initialVehicles,
  unreadNotificationsCount = 0,
  onBackPress,
  onNotificationsPress,
  onMenuPress,
  onVehiclesLoaded,
  onViewPassportPress,
  onAddRecordPress,
  onGaragePress,
  onVehiclesPress,
  onJobsPress,
  onBillingPress,
}) => {
  const hasInitialData = (initialVehicles?.length ?? 0) > 0;
  const [vehicles, setVehicles] = useState<GarageVehicleRecord[]>(initialVehicles ?? []);
  const [hasLoadedOnce, setHasLoadedOnce] = useState<boolean>(hasInitialData);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(!hasInitialData);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [lookupLoading, setLookupLoading] = useState<boolean>(false);
  const [lookupResult, setLookupResult] = useState<GarageVehicleRecord | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const onVehiclesLoadedRef = useRef(onVehiclesLoaded);
  onVehiclesLoadedRef.current = onVehiclesLoaded;
  const hasLoadedOnceRef = useRef<boolean>(hasInitialData);
  const inFlightRef = useRef<boolean>(false);

  const loadVehicles = useCallback(async (isRefresh = false) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    if (isRefresh || hasLoadedOnceRef.current) setIsRefreshing(true);
    else setIsInitialLoading(true);
    setErrorMsg(null);
    try {
      const res = await garageService.getCustomerVehicles();
      const mapped = res.vehicles.map(customerVehicleToGarageRecord);
      setVehicles(mapped);
      hasLoadedOnceRef.current = true;
      setHasLoadedOnce(true);
      onVehiclesLoadedRef.current?.(mapped);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Unable to load customer vehicles right now.'
      );
    } finally {
      inFlightRef.current = false;
      setIsInitialLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadVehicles(hasLoadedOnceRef.current);
  }, [loadVehicles]);

  const handleLookup = async () => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setLookupError('Enter a registration number or VIN to look up a customer vehicle.');
      setLookupResult(null);
      return;
    }
    if (lookupLoading) return;
    setLookupLoading(true);
    setLookupError(null);
    setLookupResult(null);
    try {
      const found = await vehiclesService.lookupVehicle(trimmed);
      if (!found) {
        setLookupError(`No registered vehicle matched "${trimmed}".`);
      } else {
        setLookupResult(customerVehicleToGarageRecord(found));
      }
    } catch (err) {
      setLookupError(
        err instanceof ApiError
          ? err.message
          : 'Vehicle lookup failed. Please try again.'
      );
    } finally {
      setLookupLoading(false);
    }
  };

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return vehicles;
    return vehicles.filter(
      (v) =>
        v.registration.toLowerCase().includes(q) ||
        v.model.toLowerCase().includes(q) ||
        v.owner.toLowerCase().includes(q)
    );
  }, [vehicles, searchQuery]);

  const renderVehicleCard = (vehicle: GarageVehicleRecord, highlight = false) => (
    <View
      key={`${highlight ? 'lookup-' : ''}${vehicle.id}`}
      style={[styles.card, highlight ? styles.highlightCard : null]}
    >
      <View style={styles.cardTopRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.regText}>{vehicle.registration}</Text>
          <Text style={styles.modelText}>{vehicle.model}</Text>
        </View>
        <View style={styles.statusBadge}>
          <Ionicons name="checkmark-circle" size={11} color="#15803d" />
          <Text style={styles.statusBadgeText}>
            {highlight ? 'FOUND VIA LOOKUP' : vehicle.status.toUpperCase()}
          </Text>
        </View>
      </View>

      <Text style={styles.metaText}>
        Owner: {vehicle.owner} · Last service: {vehicle.lastService}
        {typeof vehicle.currentMileage === 'number'
          ? ` · ${vehicle.currentMileage.toLocaleString()} km`
          : ''}
      </Text>

      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={styles.secondaryBtn}
          onPress={() => onViewPassportPress?.(vehicle.id, vehicle)}
          activeOpacity={0.8}
        >
          <Ionicons name="shield-checkmark-outline" size={15} color="#0056A2" />
          <Text style={styles.secondaryBtnText}>View Passport</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() => onAddRecordPress?.(vehicle.id, vehicle)}
          activeOpacity={0.85}
        >
          <Ionicons name="add-circle-outline" size={15} color="#ffffff" />
          <Text style={styles.primaryBtnText}>Add Record</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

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
            onPress={onNotificationsPress}
          />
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
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => loadVehicles(true)}
            tintColor="#0056A2"
          />
        }
      >
        <TouchableOpacity style={styles.backBtn} onPress={() => onBackPress?.()}>
          <Ionicons name="chevron-back" size={18} color="#0056A2" />
          <Text style={styles.backBtnText}>Back to Garage</Text>
        </TouchableOpacity>

        <Text style={styles.eyebrow}>GARAGE · CUSTOMER VEHICLES</Text>
        <Text style={styles.title}>Vehicle Records &amp; Lookup</Text>
        <Text style={styles.subtitle}>
          Search your serviced vehicles or look up any registered vehicle by plate or VIN.
        </Text>

        <View style={styles.searchRow}>
          <TextInput
            style={styles.searchInput}
            placeholder="Plate or VIN (e.g. CAB-4582)"
            placeholderTextColor="#94a3b8"
            value={searchQuery}
            onChangeText={(val) => {
              setSearchQuery(val);
              if (lookupError) setLookupError(null);
            }}
            autoCapitalize="characters"
            autoCorrect={false}
            returnKeyType="search"
            onSubmitEditing={handleLookup}
          />
          <TouchableOpacity
            style={[styles.lookupBtn, lookupLoading ? { opacity: 0.7 } : null]}
            onPress={handleLookup}
            disabled={lookupLoading}
          >
            {lookupLoading ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Text style={styles.lookupBtnText}>Lookup</Text>
            )}
          </TouchableOpacity>
        </View>

        {lookupError ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>{lookupError}</Text>
          </View>
        ) : null}

        {lookupResult ? renderVehicleCard(lookupResult, true) : null}

        {isRefreshing && hasLoadedOnce ? (
          <InlineRefreshBar label="Updating vehicles..." />
        ) : null}

        {errorMsg && hasLoadedOnce ? (
          <View style={{ marginBottom: 12 }}>
            <InlineNotice
              tone="error"
              message={errorMsg}
              actionLabel="Retry"
              onAction={() => loadVehicles(true)}
            />
          </View>
        ) : null}

        {isInitialLoading && !hasLoadedOnce ? (
          <SkeletonCardList count={2} />
        ) : errorMsg && !hasLoadedOnce ? (
          <View style={styles.stateCard}>
            <Ionicons name="alert-circle-outline" size={28} color="#dc2626" />
            <Text style={styles.stateTitle}>Could not load customer vehicles</Text>
            <Text style={styles.stateText}>{errorMsg}</Text>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => loadVehicles(false)}
            >
              <Text style={styles.primaryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : filteredRecords.length === 0 ? (
          <View style={styles.stateCard}>
            <Ionicons name="car-outline" size={30} color="#94a3b8" />
            <Text style={styles.stateTitle}>
              {vehicles.length === 0
                ? 'No serviced vehicles linked yet'
                : 'No matching linked vehicles'}
            </Text>
            <Text style={styles.stateText}>
              Use the Lookup box above to find a registered vehicle by plate or VIN and log a verified service record.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {filteredRecords.map((v) => renderVehicleCard(v, false))}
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
  subtitle: { fontSize: 13, color: '#64748b', lineHeight: 19 },
  searchRow: { flexDirection: 'row', gap: 8 },
  searchInput: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0f172a',
  },
  lookupBtn: {
    backgroundColor: '#0056A2',
    borderRadius: 10,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  lookupBtnText: { fontSize: 13.5, fontWeight: '700', color: '#ffffff' },
  errorBanner: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 10,
    padding: 12,
  },
  errorBannerText: { fontSize: 13, color: '#b91c1c' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 15,
    gap: 8,
  },
  highlightCard: { borderColor: '#0056A2', backgroundColor: '#f8fbff' },
  cardTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  regText: { fontSize: 15.5, fontWeight: '800', color: '#0f172a' },
  modelText: { fontSize: 13, color: '#475569', marginTop: 2 },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  statusBadgeText: { fontSize: 10, fontWeight: '700', color: '#15803d' },
  metaText: { fontSize: 12.5, color: '#64748b' },
  actionsRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    backgroundColor: '#ebf5ff',
    borderRadius: 10,
    paddingVertical: 10,
  },
  secondaryBtnText: { fontSize: 12.5, fontWeight: '700', color: '#0056A2' },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#0056A2',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  primaryBtnText: { fontSize: 12.5, fontWeight: '700', color: '#ffffff' },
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
