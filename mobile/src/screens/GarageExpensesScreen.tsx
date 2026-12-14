import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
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
import { DateField } from '../components/ui';
import { garageService } from '../services/garage.service';
import { ApiError } from '../types/api.types';
import {
  formatLkr,
  formatShortDate,
  formatVehicleRefLabel,
  GarageExpense,
} from '../types/domain.types';

const GARAGE_EXPENSE_CATEGORIES = [
  'Parts & Inventory',
  'Tools & Equipment',
  'Workshop Utilities',
  'Consumables',
  'Subcontractor',
  'Other',
];

const PAYMENT_METHODS = ['Debit card', 'Cash', 'Bank Transfer', 'Credit card'];

const getTodayIso = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
};

export interface GarageExpensesScreenProps {
  onBackPress?: () => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onGaragePress?: () => void;
  onVehiclesPress?: () => void;
  onJobsPress?: () => void;
  onBillingPress?: () => void;
}

export const GarageExpensesScreen: React.FC<GarageExpensesScreenProps> = ({
  onBackPress,
  onNotificationsPress,
  onMenuPress,
  onGaragePress,
  onVehiclesPress,
  onJobsPress,
  onBillingPress,
}) => {
  const [expenses, setExpenses] = useState<GarageExpense[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [showAddForm, setShowAddForm] = useState<boolean>(false);
  const [title, setTitle] = useState<string>('');
  const [category, setCategory] = useState<string>(GARAGE_EXPENSE_CATEGORIES[0]);
  const [amount, setAmount] = useState<string>('');
  const [expenseDate, setExpenseDate] = useState<string>(getTodayIso());
  const [vendor, setVendor] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<string>(PAYMENT_METHODS[0]);
  const [notes, setNotes] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadExpenses = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setErrorMsg(null);
    try {
      const list = await garageService.getExpenses();
      setExpenses(list);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Unable to load garage expenses right now.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadExpenses(false);
  }, [loadExpenses]);

  const totalSpend = useMemo(
    () => expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0),
    [expenses]
  );

  const handleAddExpense = async () => {
    if (submitting) return;
    setFormError(null);
    setSuccessMsg(null);

    if (!title.trim()) {
      setFormError('Expense title is required.');
      return;
    }
    const parsedAmount = Number(amount.trim());
    if (!amount.trim() || !Number.isFinite(parsedAmount) || parsedAmount < 0) {
      setFormError('Enter a valid non-negative LKR amount.');
      return;
    }
    const parsedDate = new Date(expenseDate.trim());
    if (!expenseDate.trim() || Number.isNaN(parsedDate.getTime())) {
      setFormError('Enter a valid date in YYYY-MM-DD format.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await garageService.createExpense({
        title: title.trim(),
        category,
        amount: parsedAmount,
        expenseDate: expenseDate.trim(),
        vendor: vendor.trim() || undefined,
        paymentMethod,
        notes: notes.trim() || undefined,
      });
      setExpenses((prev) => [created, ...prev]);
      setTitle('');
      setAmount('');
      setVendor('');
      setNotes('');
      setShowAddForm(false);
      setSuccessMsg(`Recorded workshop expense "${created.title}".`);
    } catch (err) {
      setFormError(
        err instanceof ApiError
          ? err.message
          : 'Unable to save expense. Please try again.'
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
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadExpenses(true)}
              tintColor="#0056A2"
            />
          }
        >
          <TouchableOpacity style={styles.backBtn} onPress={() => onBackPress?.()}>
            <Ionicons name="chevron-back" size={18} color="#0056A2" />
            <Text style={styles.backBtnText}>Back to Garage</Text>
          </TouchableOpacity>

          <View style={styles.titleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.eyebrow}>GARAGE OPERATIONS</Text>
              <Text style={styles.title}>Workshop Expenses</Text>
            </View>
            <TouchableOpacity
              style={styles.addToggleBtn}
              onPress={() => {
                setShowAddForm((prev) => !prev);
                setFormError(null);
              }}
            >
              <Ionicons
                name={showAddForm ? 'close' : 'add'}
                size={16}
                color="#ffffff"
              />
              <Text style={styles.addToggleBtnText}>
                {showAddForm ? 'Close' : 'Add expense'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Total Recorded Workshop Spend</Text>
            <Text style={styles.summaryValue}>{formatLkr(totalSpend)}</Text>
            <Text style={styles.summarySub}>
              {expenses.length} recorded entr{expenses.length === 1 ? 'y' : 'ies'}
            </Text>
          </View>

          {successMsg ? (
            <View style={styles.successBanner}>
              <Ionicons name="checkmark-circle" size={16} color="#15803d" />
              <Text style={styles.successBannerText}>{successMsg}</Text>
            </View>
          ) : null}

          {showAddForm ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Log Workshop Expense</Text>

              <Text style={styles.label}>Category *</Text>
              <View style={styles.chipsWrap}>
                {GARAGE_EXPENSE_CATEGORIES.map((cat) => {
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
                placeholder="e.g. OEM Brake Pads Stock"
                placeholderTextColor="#94a3b8"
              />

              <View style={styles.rowTwo}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Amount (LKR) *</Text>
                  <TextInput
                    style={styles.input}
                    value={amount}
                    onChangeText={setAmount}
                    placeholder="15000"
                    placeholderTextColor="#94a3b8"
                    keyboardType="numeric"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <DateField
                    label="Expense Date *"
                    value={expenseDate}
                    onChange={setExpenseDate}
                  />
                </View>
              </View>

              <Text style={styles.label}>Vendor / Supplier</Text>
              <TextInput
                style={styles.input}
                value={vendor}
                onChangeText={setVendor}
                placeholder="Optional supplier name"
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

              <Text style={styles.label}>Notes</Text>
              <TextInput
                style={styles.input}
                value={notes}
                onChangeText={setNotes}
                placeholder="Optional reference or notes"
                placeholderTextColor="#94a3b8"
              />

              {formError ? (
                <Text style={styles.errorText}>{formError}</Text>
              ) : null}

              <TouchableOpacity
                style={[styles.saveBtn, submitting ? { opacity: 0.65 } : null]}
                onPress={handleAddExpense}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.saveBtnText}>Save Garage Expense</Text>
                )}
              </TouchableOpacity>
            </View>
          ) : null}

          {loading ? (
            <View style={styles.stateCard}>
              <ActivityIndicator size="large" color="#0056A2" />
              <Text style={styles.stateText}>Loading workshop expenses...</Text>
            </View>
          ) : errorMsg ? (
            <View style={styles.stateCard}>
              <Ionicons name="alert-circle-outline" size={28} color="#dc2626" />
              <Text style={styles.stateTitle}>Could not load expenses</Text>
              <Text style={styles.stateText}>{errorMsg}</Text>
              <TouchableOpacity
                style={styles.saveBtn}
                onPress={() => loadExpenses(false)}
              >
                <Text style={styles.saveBtnText}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : expenses.length === 0 ? (
            <View style={styles.stateCard}>
              <Ionicons name="wallet-outline" size={30} color="#94a3b8" />
              <Text style={styles.stateTitle}>No workshop expenses yet</Text>
              <Text style={styles.stateText}>
                Tap &quot;Add expense&quot; above to record parts, supplies, or operating expenses.
              </Text>
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              {expenses.map((exp) => (
                <View key={exp._id} style={styles.expenseCard}>
                  <View style={styles.expenseTop}>
                    <Text style={styles.expenseTitle}>{exp.title}</Text>
                    <Text style={styles.expenseAmount}>{formatLkr(exp.amount)}</Text>
                  </View>
                  <Text style={styles.expenseMeta}>
                    {exp.category} · {formatShortDate(exp.expenseDate)}
                    {exp.vendor ? ` · ${exp.vendor}` : ''}
                  </Text>
                  {exp.vehicleId ? (
                    <Text style={styles.expenseVehicle}>
                      Vehicle: {formatVehicleRefLabel(exp.vehicleId)}
                    </Text>
                  ) : null}
                </View>
              ))}
            </View>
          )}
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
          <Ionicons name="construct-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Jobs</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={() => onBillingPress?.()}>
          <Ionicons name="receipt" size={20} color="#0056A2" />
          <Text style={[styles.tabLabel, styles.tabLabelActive]}>Billing</Text>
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
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  eyebrow: { fontSize: 11, fontWeight: '700', color: '#0056A2', letterSpacing: 0.7 },
  title: { fontSize: 22, fontWeight: '800', color: '#0f172a' },
  addToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0056A2',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  addToggleBtnText: { fontSize: 12.5, fontWeight: '700', color: '#ffffff' },
  summaryCard: {
    backgroundColor: '#003566',
    borderRadius: 14,
    padding: 16,
    gap: 4,
  },
  summaryLabel: { fontSize: 12, color: '#bae6fd', fontWeight: '600' },
  summaryValue: { fontSize: 26, fontWeight: '800', color: '#ffffff' },
  summarySub: { fontSize: 12, color: '#e0f2fe' },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 10,
    padding: 12,
  },
  successBannerText: { flex: 1, fontSize: 13, color: '#15803d', fontWeight: '600' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 16,
    gap: 10,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  label: { fontSize: 12, fontWeight: '600', color: '#334155', marginTop: 2 },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0f172a',
  },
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
  saveBtn: {
    backgroundColor: '#0056A2',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  saveBtnText: { fontSize: 13.5, fontWeight: '700', color: '#ffffff' },
  expenseCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
    gap: 4,
  },
  expenseTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  expenseTitle: { flex: 1, fontSize: 14, fontWeight: '700', color: '#0f172a' },
  expenseAmount: { fontSize: 14.5, fontWeight: '800', color: '#0056A2' },
  expenseMeta: { fontSize: 12, color: '#64748b' },
  expenseVehicle: { fontSize: 12, fontWeight: '600', color: '#334155', marginTop: 2 },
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
