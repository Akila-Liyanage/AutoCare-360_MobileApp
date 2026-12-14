import React, { useEffect, useState } from 'react';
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
import { servicesService } from '../services/services.service';
import { vehiclesService } from '../services/vehicles.service';
import { ApiError } from '../types/api.types';
import { ServiceRecord, Vehicle } from '../types/domain.types';
import { VehicleItem } from './VehiclesScreen';

const SERVICE_TYPES = [
  'Periodic Maintenance',
  'Oil & Filter Change',
  'Brake Service',
  'Tyre Service',
  'Battery & Electrical',
  'AC & Cabin Filter',
  'Inspection & Diagnostics',
  'General Repair',
];

export interface OwnerAddManualServiceScreenProps {
  selectedVehicle?: VehicleItem | null;
  vehicles?: VehicleItem[];
  onBack: () => void;
  onSuccess: (created: ServiceRecord) => void;
  onHomePress: () => void;
  onVehiclesPress: () => void;
  onRecordsPress: () => void;
  onProfilePress: () => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
}

const getTodayIsoDate = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const OwnerAddManualServiceScreen: React.FC<OwnerAddManualServiceScreenProps> = ({
  selectedVehicle,
  vehicles: propVehicles = [],
  onBack,
  onSuccess,
  onHomePress,
  onVehiclesPress,
  onRecordsPress,
  onProfilePress,
  onNotificationsPress,
  onMenuPress,
}) => {
  const [vehicleOptions, setVehicleOptions] = useState<
    Array<{ id: string; label: string; mileage?: number }>
  >(() =>
    propVehicles.map((v) => ({
      id: v.id,
      label: `${v.name} · ${v.registration}`,
      mileage: v.mileage ? Number(v.mileage) || 0 : undefined,
    }))
  );
  const [loadingVehicles, setLoadingVehicles] = useState<boolean>(
    propVehicles.length === 0
  );
  const [vehicleLoadError, setVehicleLoadError] = useState<string | null>(null);

  const [vehicleId, setVehicleId] = useState<string>(
    selectedVehicle?.id || propVehicles[0]?.id || ''
  );
  const [serviceType, setServiceType] = useState<string>(SERVICE_TYPES[0]);
  const [serviceDate, setServiceDate] = useState<string>(getTodayIsoDate());
  const [mileage, setMileage] = useState<string>(selectedVehicle?.mileage || '');
  const [workPerformed, setWorkPerformed] = useState<string>('');
  const [partsReplacedText, setPartsReplacedText] = useState<string>('');
  const [garageName, setGarageName] = useState<string>('');
  const [technicianName, setTechnicianName] = useState<string>('');
  const [labourCost, setLabourCost] = useState<string>('');
  const [partsCost, setPartsCost] = useState<string>('');
  const [totalCost, setTotalCost] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadVehicles = async () => {
    setLoadingVehicles(true);
    setVehicleLoadError(null);
    try {
      const list: Vehicle[] = await vehiclesService.getVehicles();
      const mapped = list.map((v) => ({
        id: v._id,
        label: `${v.manufacturer} ${v.model} · ${v.registrationNumber}`,
        mileage: v.currentMileage,
      }));
      setVehicleOptions(mapped);
      if (!vehicleId && mapped.length > 0) {
        setVehicleId(mapped[0].id);
        if (!mileage && typeof mapped[0].mileage === 'number') {
          setMileage(String(mapped[0].mileage));
        }
      }
    } catch (err) {
      setVehicleLoadError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load your vehicles right now.'
      );
    } finally {
      setLoadingVehicles(false);
    }
  };

  useEffect(() => {
    if (propVehicles.length === 0) {
      loadVehicles();
    }
  }, []);

  const handleSubmit = async () => {
    if (submitting) return;
    setErrorMsg(null);

    if (!vehicleId) {
      setErrorMsg('Please select a registered vehicle first.');
      return;
    }
    const parsedDate = new Date(serviceDate.trim());
    if (!serviceDate.trim() || Number.isNaN(parsedDate.getTime())) {
      setErrorMsg('Please enter a valid service date (YYYY-MM-DD).');
      return;
    }
    const parsedMileage = Number(mileage.trim());
    if (!mileage.trim() || !Number.isFinite(parsedMileage) || parsedMileage < 0) {
      setErrorMsg('Please enter a valid non-negative odometer reading.');
      return;
    }
    if (!workPerformed.trim()) {
      setErrorMsg('Please describe the work performed.');
      return;
    }

    const parsedLabour = labourCost.trim() ? Number(labourCost.trim()) : 0;
    const parsedParts = partsCost.trim() ? Number(partsCost.trim()) : 0;
    const parsedTotal = totalCost.trim()
      ? Number(totalCost.trim())
      : parsedLabour + parsedParts;

    if (
      !Number.isFinite(parsedLabour) ||
      parsedLabour < 0 ||
      !Number.isFinite(parsedParts) ||
      parsedParts < 0 ||
      !Number.isFinite(parsedTotal) ||
      parsedTotal < 0
    ) {
      setErrorMsg('Cost values must be non-negative numbers.');
      return;
    }

    const partsList = partsReplacedText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setSubmitting(true);
    try {
      const created = await servicesService.createManualServiceEntry({
        vehicleId,
        serviceDate: serviceDate.trim(),
        mileage: parsedMileage,
        serviceType: serviceType.trim(),
        workPerformed: workPerformed.trim(),
        partsReplaced: partsList.length > 0 ? partsList : undefined,
        labourCost: parsedLabour,
        partsCost: parsedParts,
        totalCost: parsedTotal,
        garageName: garageName.trim() || undefined,
        technicianName: technicianName.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      onSuccess(created);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Failed to save manual service record. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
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

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.pageHeader}>
            <TouchableOpacity style={styles.backButton} onPress={onBack} activeOpacity={0.7}>
              <Ionicons name="arrow-back" size={16} color="#0056A2" />
              <Text style={styles.backButtonText}>Back</Text>
            </TouchableOpacity>
            <Text style={styles.eyebrow}>SELF-REPORTED MAINTENANCE</Text>
            <Text style={styles.title}>Log Manual Service Record</Text>
            <Text style={styles.subtitle}>
              Owner-entered maintenance entries are clearly labeled as self-reported alongside verified garage records.
            </Text>
          </View>

          {loadingVehicles ? (
            <View style={styles.stateCard}>
              <ActivityIndicator size="small" color="#0056A2" />
              <Text style={styles.stateText}>Loading your vehicles...</Text>
            </View>
          ) : vehicleLoadError ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>{vehicleLoadError}</Text>
              <TouchableOpacity style={styles.retryBtn} onPress={loadVehicles}>
                <Text style={styles.retryBtnText}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : vehicleOptions.length === 0 ? (
            <View style={styles.stateCard}>
              <Text style={styles.stateTitle}>No registered vehicles</Text>
              <Text style={styles.stateText}>
                Add a vehicle first before logging a manual service record.
              </Text>
            </View>
          ) : (
            <View style={styles.card}>
              <Text style={styles.label}>Select Vehicle *</Text>
              <View style={styles.chipsWrap}>
                {vehicleOptions.map((opt) => {
                  const active = opt.id === vehicleId;
                  return (
                    <Pressable
                      key={opt.id}
                      style={[styles.chip, active ? styles.chipActive : null]}
                      onPress={() => {
                        setVehicleId(opt.id);
                        if (!mileage && typeof opt.mileage === 'number') {
                          setMileage(String(opt.mileage));
                        }
                      }}
                    >
                      <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.label}>Service Type *</Text>
              <View style={styles.chipsWrap}>
                {SERVICE_TYPES.map((type) => {
                  const active = serviceType === type;
                  return (
                    <Pressable
                      key={type}
                      style={[styles.chip, active ? styles.chipActive : null]}
                      onPress={() => setServiceType(type)}
                    >
                      <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>
                        {type}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.rowTwo}>
                <View style={styles.col}>
                  <DateField
                    label="Service Date *"
                    value={serviceDate}
                    onChange={setServiceDate}
                  />
                </View>
                <View style={styles.col}>
                  <Text style={styles.label}>Odometer (km) *</Text>
                  <TextInput
                    style={styles.input}
                    value={mileage}
                    onChangeText={setMileage}
                    placeholder="e.g. 54200"
                    placeholderTextColor="#94a3b8"
                    keyboardType="numeric"
                  />
                </View>
              </View>

              <Text style={styles.label}>Work Performed *</Text>
              <TextInput
                style={[styles.input, styles.multilineInput]}
                value={workPerformed}
                onChangeText={setWorkPerformed}
                placeholder="Describe inspection, oil change, parts replaced, or repair details"
                placeholderTextColor="#94a3b8"
                multiline
                numberOfLines={3}
                textAlignVertical="top"
              />

              <Text style={styles.label}>Parts Replaced (comma-separated)</Text>
              <TextInput
                style={styles.input}
                value={partsReplacedText}
                onChangeText={setPartsReplacedText}
                placeholder="e.g. Oil filter, 4L synthetic oil"
                placeholderTextColor="#94a3b8"
              />

              <View style={styles.rowTwo}>
                <View style={styles.col}>
                  <Text style={styles.label}>Workshop / Vendor</Text>
                  <TextInput
                    style={styles.input}
                    value={garageName}
                    onChangeText={setGarageName}
                    placeholder="Optional"
                    placeholderTextColor="#94a3b8"
                  />
                </View>
                <View style={styles.col}>
                  <Text style={styles.label}>Technician</Text>
                  <TextInput
                    style={styles.input}
                    value={technicianName}
                    onChangeText={setTechnicianName}
                    placeholder="Optional"
                    placeholderTextColor="#94a3b8"
                  />
                </View>
              </View>

              <View style={styles.rowThree}>
                <View style={styles.col}>
                  <Text style={styles.label}>Labour (LKR)</Text>
                  <TextInput
                    style={styles.input}
                    value={labourCost}
                    onChangeText={setLabourCost}
                    placeholder="0"
                    placeholderTextColor="#94a3b8"
                    keyboardType="numeric"
                  />
                </View>
                <View style={styles.col}>
                  <Text style={styles.label}>Parts (LKR)</Text>
                  <TextInput
                    style={styles.input}
                    value={partsCost}
                    onChangeText={setPartsCost}
                    placeholder="0"
                    placeholderTextColor="#94a3b8"
                    keyboardType="numeric"
                  />
                </View>
                <View style={styles.col}>
                  <Text style={styles.label}>Total (LKR)</Text>
                  <TextInput
                    style={styles.input}
                    value={totalCost}
                    onChangeText={setTotalCost}
                    placeholder="Auto"
                    placeholderTextColor="#94a3b8"
                    keyboardType="numeric"
                  />
                </View>
              </View>

              <Text style={styles.label}>Additional Notes</Text>
              <TextInput
                style={[styles.input, styles.multilineInput]}
                value={notes}
                onChangeText={setNotes}
                placeholder="Optional receipt notes or reminders"
                placeholderTextColor="#94a3b8"
                multiline
                numberOfLines={2}
                textAlignVertical="top"
              />

              {errorMsg ? (
                <View style={styles.errorBanner}>
                  <Text style={styles.errorBannerText}>{errorMsg}</Text>
                </View>
              ) : null}

              <View style={styles.actionsRow}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={onBack}
                  disabled={submitting}
                >
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.saveBtn, submitting ? styles.saveBtnDisabled : null]}
                  onPress={handleSubmit}
                  disabled={submitting}
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Text style={styles.saveBtnText}>Save Service Record</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <View style={styles.bottomTabBar}>
        <TouchableOpacity style={styles.tabItem} onPress={onHomePress}>
          <Ionicons name="home-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={onVehiclesPress}>
          <Ionicons name="car-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Vehicles</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={onRecordsPress}>
          <Ionicons name="document-text" size={20} color="#0056A2" />
          <Text style={[styles.tabLabel, styles.tabLabelActive]}>Records</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={onProfilePress}>
          <Ionicons name="person-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Profile</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  flex: { flex: 1 },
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
  scrollContent: { padding: 16, paddingBottom: 32 },
  pageHeader: { marginBottom: 16 },
  backButton: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  backButtonText: { fontSize: 13, fontWeight: '600', color: '#0056A2' },
  eyebrow: { fontSize: 11, fontWeight: '700', color: '#0056A2', letterSpacing: 0.7 },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a', marginTop: 4 },
  subtitle: { fontSize: 13, color: '#64748b', marginTop: 4, lineHeight: 19 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 16,
    gap: 10,
  },
  label: { fontSize: 12, fontWeight: '600', color: '#334155', marginTop: 4 },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0f172a',
    backgroundColor: '#ffffff',
  },
  multilineInput: { minHeight: 74 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
  },
  chipActive: { borderColor: '#0056A2', backgroundColor: '#ebf5ff' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  chipTextActive: { color: '#0056A2' },
  rowTwo: { flexDirection: 'row', gap: 10 },
  rowThree: { flexDirection: 'row', gap: 8 },
  col: { flex: 1 },
  stateCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  stateTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  stateText: { fontSize: 13, color: '#64748b', textAlign: 'center' },
  errorBanner: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 10,
    padding: 12,
    gap: 8,
  },
  errorBannerText: { fontSize: 13, color: '#b91c1c' },
  retryBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#dc2626',
  },
  retryBtnText: { fontSize: 12, fontWeight: '700', color: '#ffffff' },
  actionsRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
  cancelBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  cancelBtnText: { fontSize: 14, fontWeight: '600', color: '#475569' },
  saveBtn: {
    flex: 2,
    backgroundColor: '#0056A2',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  saveBtnDisabled: { opacity: 0.65 },
  saveBtnText: { fontSize: 14, fontWeight: '700', color: '#ffffff' },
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
