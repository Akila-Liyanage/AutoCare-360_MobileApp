import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { DateField } from '../components/ui';
import {
  customerVehicleToGarageRecord,
  GarageVehicleRecord,
} from './GarageVehicleRecordsScreen';
import { garageService } from '../services/garage.service';
import { vehiclesService } from '../services/vehicles.service';
import { ApiError } from '../types/api.types';

export type MaintenanceStep1Data = {
  vehicleId: string;
  vehicleLabel: string;
  serviceDate: string;
  odometer: string;
  serviceType: string;
  garage: string;
  technician: string;
  owner: string;
};

export interface AddMaintenanceStep1ScreenProps {
  garageName?: string;
  selectedVehicle?: GarageVehicleRecord | null;
  initialDraft?: MaintenanceStep1Data | null;
  onBackPress?: () => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onContinuePress?: (data: MaintenanceStep1Data, vehicle?: GarageVehicleRecord) => void;
  onSaveDraftPress?: (data: MaintenanceStep1Data) => void;
  onGaragePress?: () => void;
  onVehiclesPress?: () => void;
  onJobsPress?: () => void;
  onBillingPress?: () => void;
}

const SERVICE_TYPE_OPTIONS: string[] = [
  'Periodic engine service',
  'Engine Oil & Filter Swap',
  'Brake System Inspection & Service',
  'Transmission & Fluid Service',
  'Diagnostic Scan & Electronics',
  'General Repair',
];

const getTodayIso = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
};

const formatVehicleLabel = (v: GarageVehicleRecord): string =>
  `${v.registration} · ${v.model}`;

export const AddMaintenanceStep1Screen: React.FC<
  AddMaintenanceStep1ScreenProps
> = ({
  garageName = '',
  selectedVehicle,
  initialDraft,
  onBackPress,
  onNotificationsPress,
  onMenuPress,
  onContinuePress,
  onSaveDraftPress,
  onGaragePress,
  onVehiclesPress,
  onJobsPress,
  onBillingPress,
}) => {
  const [vehicles, setVehicles] = useState<GarageVehicleRecord[]>(
    selectedVehicle ? [selectedVehicle] : []
  );
  const [loadingVehicles, setLoadingVehicles] = useState<boolean>(true);
  const [lookupTerm, setLookupTerm] = useState<string>('');
  const [lookingUp, setLookingUp] = useState<boolean>(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const [vehicleId, setVehicleId] = useState<string>(
    initialDraft?.vehicleId || selectedVehicle?.id || ''
  );
  const [vehicleLabel, setVehicleLabel] = useState<string>(
    initialDraft?.vehicleLabel ||
      (selectedVehicle ? formatVehicleLabel(selectedVehicle) : '')
  );
  const [owner, setOwner] = useState<string>(
    initialDraft?.owner || selectedVehicle?.owner || ''
  );
  const [serviceDate, setServiceDate] = useState<string>(
    initialDraft?.serviceDate || getTodayIso()
  );
  const [odometer, setOdometer] = useState<string>(
    initialDraft?.odometer ||
      (typeof selectedVehicle?.currentMileage === 'number'
        ? String(selectedVehicle.currentMileage)
        : '')
  );
  const [serviceType, setServiceType] = useState<string>(
    initialDraft?.serviceType || SERVICE_TYPE_OPTIONS[0]
  );
  const [garage, setGarage] = useState<string>(
    initialDraft?.garage || garageName || ''
  );
  const [technician, setTechnician] = useState<string>(
    initialDraft?.technician || ''
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadCustomerVehicles = useCallback(async () => {
    setLoadingVehicles(true);
    try {
      const res = await garageService.getCustomerVehicles();
      const mapped = res.vehicles.map(customerVehicleToGarageRecord);
      const merged =
        selectedVehicle && !mapped.some((m) => m.id === selectedVehicle.id)
          ? [selectedVehicle, ...mapped]
          : mapped;
      setVehicles(merged);
      if (!vehicleId && merged.length > 0) {
        const first = merged[0];
        setVehicleId(first.id);
        setVehicleLabel(formatVehicleLabel(first));
        setOwner(first.owner);
        if (!odometer && typeof first.currentMileage === 'number') {
          setOdometer(String(first.currentMileage));
        }
      }
    } catch {
      // Lookup input still lets garage find any vehicle directly
    } finally {
      setLoadingVehicles(false);
    }
  }, [selectedVehicle]);

  useEffect(() => {
    loadCustomerVehicles();
  }, [loadCustomerVehicles]);

  const selectVehicle = (v: GarageVehicleRecord) => {
    setVehicleId(v.id);
    setVehicleLabel(formatVehicleLabel(v));
    setOwner(v.owner);
    if (typeof v.currentMileage === 'number') {
      setOdometer(String(v.currentMileage));
    }
    setErrorMsg(null);
  };

  const handleLookup = async () => {
    const trimmed = lookupTerm.trim();
    if (!trimmed) {
      setLookupError('Enter a plate number or VIN to search.');
      return;
    }
    setLookingUp(true);
    setLookupError(null);
    try {
      const found = await vehiclesService.lookupVehicle(trimmed);
      if (!found) {
        setLookupError(`No vehicle matched "${trimmed}".`);
      } else {
        const rec = customerVehicleToGarageRecord(found);
        setVehicles((prev) =>
          prev.some((p) => p.id === rec.id) ? prev : [rec, ...prev]
        );
        selectVehicle(rec);
      }
    } catch (err) {
      setLookupError(
        err instanceof ApiError ? err.message : 'Vehicle lookup failed.'
      );
    } finally {
      setLookingUp(false);
    }
  };

  const buildDraft = (): MaintenanceStep1Data => ({
    vehicleId,
    vehicleLabel,
    serviceDate: serviceDate.trim(),
    odometer: odometer.trim(),
    serviceType: serviceType.trim(),
    garage: garage.trim(),
    technician: technician.trim(),
    owner: owner.trim(),
  });

  const handleContinue = () => {
    setErrorMsg(null);
    if (!vehicleId) {
      setErrorMsg('Please select or look up a registered vehicle first.');
      return;
    }
    if (!serviceDate.trim() || Number.isNaN(new Date(serviceDate.trim()).getTime())) {
      setErrorMsg('Please enter a valid service date (YYYY-MM-DD).');
      return;
    }
    const cleanOdo = Number(odometer.replace(/[^\d.]/g, ''));
    if (!odometer.trim() || !Number.isFinite(cleanOdo) || cleanOdo < 0) {
      setErrorMsg('Please enter a valid non-negative odometer reading in km.');
      return;
    }
    if (!serviceType.trim()) {
      setErrorMsg('Please enter or select a service type.');
      return;
    }
    const chosen = vehicles.find((v) => v.id === vehicleId);
    onContinuePress?.(buildDraft(), chosen);
  };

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

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <TouchableOpacity style={styles.backBtn} onPress={() => onBackPress?.()}>
            <Ionicons name="chevron-back" size={18} color="#0056A2" />
            <Text style={styles.backBtnText}>Back</Text>
          </TouchableOpacity>

          <Text style={styles.eyebrow}>STEP 1 OF 3 · VERIFIED SERVICE RECORD</Text>
          <Text style={styles.title}>Select Vehicle &amp; Service Info</Text>
          <Text style={styles.subtitle}>
            Choose a customer vehicle or look up by registration plate / VIN.
          </Text>

          <View style={styles.card}>
            <Text style={styles.label}>Lookup Vehicle by Plate or VIN</Text>
            <View style={styles.lookupRow}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={lookupTerm}
                onChangeText={setLookupTerm}
                placeholder="e.g. CAB-4582"
                placeholderTextColor="#94a3b8"
                autoCapitalize="characters"
                onSubmitEditing={handleLookup}
              />
              <TouchableOpacity
                style={styles.lookupBtn}
                onPress={handleLookup}
                disabled={lookingUp}
              >
                {lookingUp ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.lookupBtnText}>Lookup</Text>
                )}
              </TouchableOpacity>
            </View>
            {lookupError ? <Text style={styles.errorText}>{lookupError}</Text> : null}

            <Text style={styles.label}>Select Customer Vehicle *</Text>
            {loadingVehicles ? (
              <ActivityIndicator size="small" color="#0056A2" />
            ) : vehicles.length === 0 ? (
              <Text style={styles.helperText}>
                No linked vehicles yet. Use Lookup above to find any registered vehicle.
              </Text>
            ) : (
              <View style={styles.chipsWrap}>
                {vehicles.map((v) => {
                  const active = v.id === vehicleId;
                  return (
                    <Pressable
                      key={v.id}
                      style={[styles.chip, active ? styles.chipActive : null]}
                      onPress={() => selectVehicle(v)}
                    >
                      <Text
                        style={[styles.chipText, active ? styles.chipTextActive : null]}
                      >
                        {formatVehicleLabel(v)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            <View style={styles.rowTwo}>
              <View style={{ flex: 1 }}>
                <DateField
                  label="Service Date *"
                  value={serviceDate}
                  onChange={setServiceDate}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Odometer (km) *</Text>
                <TextInput
                  style={styles.input}
                  value={odometer}
                  onChangeText={setOdometer}
                  placeholder="45000"
                  placeholderTextColor="#94a3b8"
                  keyboardType="numeric"
                />
              </View>
            </View>

            <Text style={styles.label}>Service Type *</Text>
            <View style={styles.chipsWrap}>
              {SERVICE_TYPE_OPTIONS.map((opt) => {
                const active = serviceType === opt;
                return (
                  <Pressable
                    key={opt}
                    style={[styles.chip, active ? styles.chipActive : null]}
                    onPress={() => setServiceType(opt)}
                  >
                    <Text
                      style={[styles.chipText, active ? styles.chipTextActive : null]}
                    >
                      {opt}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>Technician Name</Text>
            <TextInput
              style={styles.input}
              value={technician}
              onChangeText={setTechnician}
              placeholder="Enter technician name (optional)"
              placeholderTextColor="#94a3b8"
            />

            {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

            <View style={styles.actionsRow}>
              <TouchableOpacity
                style={styles.draftBtn}
                onPress={() => onSaveDraftPress?.(buildDraft())}
              >
                <Text style={styles.draftBtnText}>Save Draft</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.primaryBtn} onPress={handleContinue}>
                <Text style={styles.primaryBtnText}>Continue to Step 2</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <View style={styles.bottomTabBar}>
        <TouchableOpacity style={styles.tabItem} onPress={() => onGaragePress?.()}>
          <Ionicons name="home-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Garage</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => onVehiclesPress?.()}>
          <Ionicons name="car-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Vehicles</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => onJobsPress?.()}>
          <Ionicons name="construct" size={20} color="#0056A2" />
          <Text style={[styles.tabLabel, styles.tabLabelActive]}>Jobs</Text>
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
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 16,
    gap: 10,
  },
  label: { fontSize: 12, fontWeight: '600', color: '#334155', marginTop: 2 },
  helperText: { fontSize: 12.5, color: '#64748b' },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0f172a',
  },
  lookupRow: { flexDirection: 'row', gap: 8 },
  lookupBtn: {
    backgroundColor: '#0056A2',
    borderRadius: 10,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  lookupBtnText: { fontSize: 13, fontWeight: '700', color: '#ffffff' },
  rowTwo: { flexDirection: 'row', gap: 10 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
  },
  chipActive: { borderColor: '#0056A2', backgroundColor: '#ebf5ff' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  chipTextActive: { color: '#0056A2' },
  errorText: { fontSize: 12.5, color: '#dc2626', fontWeight: '600' },
  actionsRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
  draftBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  draftBtnText: { fontSize: 13.5, fontWeight: '600', color: '#475569' },
  primaryBtn: {
    flex: 2,
    backgroundColor: '#0056A2',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: { fontSize: 13.5, fontWeight: '700', color: '#ffffff' },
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
