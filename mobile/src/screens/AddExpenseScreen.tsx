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
import { DateField, NotificationBellButton } from '../components/ui';
import { expensesService } from '../services/expenses.service';
import { vehiclesService } from '../services/vehicles.service';
import { ApiError } from '../types/api.types';
import { Expense, Vehicle } from '../types/domain.types';
import { VehicleItem } from './VehiclesScreen';

const EXPENSE_CATEGORIES = [
  'Maintenance',
  'Repairs & parts',
  'Diagnostics',
  'Fuel',
  'Insurance',
  'Tyres & safety',
  'Tax & Licensing',
  'Other',
];

const PAYMENT_METHODS = ['Card', 'Cash', 'Bank Transfer', 'Online'];

export interface AddExpenseScreenProps {
  mode?: 'create' | 'edit';
  initialExpense?: Expense | null;
  selectedVehicle?: VehicleItem | null;
  vehicles?: VehicleItem[];
  unreadNotificationsCount?: number;
  onBack: () => void;
  onSuccess: (saved: Expense) => void;
  onHomePress: () => void;
  onVehiclesPress: () => void;
  onRecordsPress: () => void;
  onProfilePress: () => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
}

const toIsoDateInput = (raw?: string | null): string => {
  if (!raw) return getTodayIsoDate();
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return getTodayIsoDate();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const extractExpenseVehicleId = (expense?: Expense | null): string => {
  if (!expense?.vehicleId) return '';
  if (typeof expense.vehicleId === 'string') return expense.vehicleId;
  return expense.vehicleId._id || '';
};

const getTodayIsoDate = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const AddExpenseScreen: React.FC<AddExpenseScreenProps> = ({
  mode = 'create',
  initialExpense,
  selectedVehicle,
  vehicles: propVehicles = [],
  unreadNotificationsCount = 0,
  onBack,
  onSuccess,
  onHomePress,
  onVehiclesPress,
  onRecordsPress,
  onProfilePress,
  onNotificationsPress,
  onMenuPress,
}) => {
  const isEditMode = mode === 'edit' && Boolean(initialExpense?._id);
  const isServiceLinked = Boolean(
    isEditMode && initialExpense?.source === 'service_record'
  );

  const [vehicleOptions, setVehicleOptions] = useState<
    Array<{ id: string; label: string }>
  >(() =>
    propVehicles.map((v) => ({
      id: v.id,
      label: `${v.name} · ${v.registration}`,
    }))
  );
  const [loadingVehicles, setLoadingVehicles] = useState<boolean>(
    propVehicles.length === 0
  );
  const [vehicleLoadError, setVehicleLoadError] = useState<string | null>(null);

  const [vehicleId, setVehicleId] = useState<string>(
    extractExpenseVehicleId(initialExpense) ||
      selectedVehicle?.id ||
      propVehicles[0]?.id ||
      ''
  );
  const [category, setCategory] = useState<string>(
    initialExpense?.category && EXPENSE_CATEGORIES.includes(initialExpense.category)
      ? initialExpense.category
      : initialExpense?.category || EXPENSE_CATEGORIES[0]
  );
  const [title, setTitle] = useState<string>(initialExpense?.title || '');
  const [amount, setAmount] = useState<string>(
    initialExpense && typeof initialExpense.amount === 'number'
      ? String(initialExpense.amount)
      : ''
  );
  const [expenseDate, setExpenseDate] = useState<string>(
    initialExpense?.expenseDate
      ? toIsoDateInput(initialExpense.expenseDate)
      : getTodayIsoDate()
  );
  const [vendor, setVendor] = useState<string>(initialExpense?.vendor || '');
  const [paymentMethod, setPaymentMethod] = useState<string>(
    initialExpense?.paymentMethod &&
      PAYMENT_METHODS.includes(initialExpense.paymentMethod)
      ? initialExpense.paymentMethod
      : PAYMENT_METHODS[0]
  );
  const [description, setDescription] = useState<string>(
    initialExpense?.description || ''
  );
  const [notes, setNotes] = useState<string>(initialExpense?.notes || '');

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
      }));
      setVehicleOptions(mapped);
      if (!vehicleId && mapped.length > 0) {
        setVehicleId(mapped[0].id);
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
    if (isServiceLinked) {
      setErrorMsg(
        'Service-linked expenses are managed by their verified service record and cannot be edited here.'
      );
      return;
    }
    setErrorMsg(null);

    if (!vehicleId) {
      setErrorMsg('Please select a vehicle.');
      return;
    }
    if (!title.trim()) {
      setErrorMsg('Please enter an expense title.');
      return;
    }
    const parsedAmount = Number(amount.trim());
    if (!amount.trim() || !Number.isFinite(parsedAmount) || parsedAmount < 0) {
      setErrorMsg('Please enter a valid non-negative amount in LKR.');
      return;
    }
    const parsedDate = new Date(expenseDate.trim());
    if (!expenseDate.trim() || Number.isNaN(parsedDate.getTime())) {
      setErrorMsg('Please enter a valid expense date (YYYY-MM-DD).');
      return;
    }
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);
    if (parsedDate > endOfToday) {
      setErrorMsg('Expense date cannot be in the future.');
      return;
    }

    setSubmitting(true);
    try {
      const saved =
        isEditMode && initialExpense?._id
          ? await expensesService.updateExpense(initialExpense._id, {
              category,
              title: title.trim(),
              amount: parsedAmount,
              expenseDate: expenseDate.trim(),
              vendor: vendor.trim(),
              paymentMethod,
              description: description.trim(),
              notes: notes.trim(),
            })
          : await expensesService.createExpense({
              vehicleId,
              category,
              title: title.trim(),
              amount: parsedAmount,
              expenseDate: expenseDate.trim(),
              vendor: vendor.trim() || undefined,
              paymentMethod,
              description: description.trim() || undefined,
              notes: notes.trim() || undefined,
            });
      onSuccess(saved);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : isEditMode
          ? 'Failed to update expense. Please try again.'
          : 'Failed to save expense. Please try again.'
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
          <NotificationBellButton
            unreadCount={unreadNotificationsCount}
            onPress={() => onNotificationsPress?.()}
          />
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
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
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
              <Text style={styles.backButtonText}>Back to Expenses</Text>
            </TouchableOpacity>
            <Text style={styles.eyebrow}>OWNER FINANCES</Text>
            <Text style={styles.title}>
              {isEditMode ? 'Edit Vehicle Expense' : 'Add Vehicle Expense'}
            </Text>
            <Text style={styles.subtitle}>
              {isEditMode
                ? 'Update details for this manual vehicle expense entry.'
                : 'Log maintenance, fuel, insurance, or repair expenses against your registered vehicle.'}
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
              <Text style={styles.stateTitle}>No vehicles found</Text>
              <Text style={styles.stateText}>
                Add a vehicle first before recording an expense.
              </Text>
            </View>
          ) : (
            <View style={styles.card}>
              <Text style={styles.label}>Vehicle *</Text>
              <View style={styles.chipsWrap}>
                {vehicleOptions.map((opt) => {
                  const active = opt.id === vehicleId;
                  return (
                    <Pressable
                      key={opt.id}
                      style={[styles.chip, active ? styles.chipActive : null]}
                      onPress={() => {
                        if (!isEditMode) setVehicleId(opt.id);
                      }}
                      disabled={isEditMode}
                    >
                      <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.label}>Category *</Text>
              <View style={styles.chipsWrap}>
                {EXPENSE_CATEGORIES.map((cat) => {
                  const active = category === cat;
                  return (
                    <Pressable
                      key={cat}
                      style={[styles.chip, active ? styles.chipActive : null]}
                      onPress={() => setCategory(cat)}
                    >
                      <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>
                        {cat}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.label}>Title *</Text>
              <TextInput
                style={styles.input}
                value={title}
                onChangeText={setTitle}
                placeholder="e.g. Annual Insurance Renewal or Oil Change"
                placeholderTextColor="#94a3b8"
              />

              <View style={styles.rowTwo}>
                <View style={styles.col}>
                  <Text style={styles.label}>Amount (LKR) *</Text>
                  <TextInput
                    style={styles.input}
                    value={amount}
                    onChangeText={setAmount}
                    placeholder="e.g. 12500"
                    placeholderTextColor="#94a3b8"
                    keyboardType="numeric"
                  />
                </View>
                <View style={styles.col}>
                  <DateField
                    label="Expense Date *"
                    value={expenseDate}
                    onChange={setExpenseDate}
                  />
                </View>
              </View>

              <Text style={styles.label}>Vendor / Service Center</Text>
              <TextInput
                style={styles.input}
                value={vendor}
                onChangeText={setVendor}
                placeholder="Optional workshop or merchant name"
                placeholderTextColor="#94a3b8"
              />

              <Text style={styles.label}>Payment Method</Text>
              <View style={styles.chipsWrap}>
                {PAYMENT_METHODS.map((pm) => {
                  const active = paymentMethod === pm;
                  return (
                    <Pressable
                      key={pm}
                      style={[styles.chip, active ? styles.chipActive : null]}
                      onPress={() => setPaymentMethod(pm)}
                    >
                      <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>
                        {pm}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.label}>Description</Text>
              <TextInput
                style={[styles.input, styles.multilineInput]}
                value={description}
                onChangeText={setDescription}
                placeholder="Optional expense details"
                placeholderTextColor="#94a3b8"
                multiline
                numberOfLines={2}
                textAlignVertical="top"
              />

              <Text style={styles.label}>Notes</Text>
              <TextInput
                style={styles.input}
                value={notes}
                onChangeText={setNotes}
                placeholder="Optional invoice reference or notes"
                placeholderTextColor="#94a3b8"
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
                    <Text style={styles.saveBtnText}>Save Expense</Text>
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
  multilineInput: { minHeight: 68 },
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
