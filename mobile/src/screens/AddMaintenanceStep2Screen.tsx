import React, { useMemo, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

export type MaintenanceStep2Data = {
  workPerformed: string;
  partsReplaced: string;
  labourCost: string;
  partsCost: string;
};

export interface AddMaintenanceStep2ScreenProps {
  vehicleLabel?: string;
  initialDraft?: MaintenanceStep2Data | null;
  onBackPress?: (currentDraft: MaintenanceStep2Data) => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onContinuePress?: (data: MaintenanceStep2Data) => void;
  onSaveDraftPress?: (data: MaintenanceStep2Data) => void;
  onGaragePress?: () => void;
  onVehiclesPress?: () => void;
  onJobsPress?: () => void;
  onBillingPress?: () => void;
}

export function parseCostAmount(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const withoutCurrency = trimmed.replace(/^(?:LKR|RS\.?)\s*/i, '').trim();
  if (!withoutCurrency || withoutCurrency.startsWith('-')) {
    return null;
  }
  const normalized = withoutCurrency.replace(/,/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }
  return parsed;
}

export function formatLkr(amount: number): string {
  const hasDecimals = Math.round(amount * 100) % 100 !== 0;
  const formatted = amount.toLocaleString('en-US', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  });
  return `LKR ${formatted}`;
}

export const AddMaintenanceStep2Screen: React.FC<
  AddMaintenanceStep2ScreenProps
> = ({
  vehicleLabel,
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
  const [workPerformed, setWorkPerformed] = useState<string>(
    initialDraft?.workPerformed ?? ''
  );
  const [partsReplaced, setPartsReplaced] = useState<string>(
    initialDraft?.partsReplaced ?? ''
  );
  const [labourCost, setLabourCost] = useState<string>(
    initialDraft?.labourCost ?? '0'
  );
  const [partsCost, setPartsCost] = useState<string>(
    initialDraft?.partsCost ?? '0'
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const totalEstimate = useMemo(() => {
    const l = parseCostAmount(labourCost) ?? 0;
    const p = parseCostAmount(partsCost) ?? 0;
    return l + p;
  }, [labourCost, partsCost]);

  const buildDraft = (): MaintenanceStep2Data => ({
    workPerformed: workPerformed.trim(),
    partsReplaced: partsReplaced.trim(),
    labourCost: labourCost.trim(),
    partsCost: partsCost.trim(),
  });

  const handleContinue = () => {
    setErrorMsg(null);
    if (!workPerformed.trim()) {
      setErrorMsg('Please describe the work performed.');
      return;
    }
    const l = parseCostAmount(labourCost);
    const p = parseCostAmount(partsCost);
    if (l === null || p === null) {
      setErrorMsg('Labour and parts costs must be valid non-negative amounts.');
      return;
    }
    onContinuePress?.(buildDraft());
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
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => onBackPress?.(buildDraft())}
          >
            <Ionicons name="chevron-back" size={18} color="#0056A2" />
            <Text style={styles.backBtnText}>Back to Step 1</Text>
          </TouchableOpacity>

          <Text style={styles.eyebrow}>STEP 2 OF 3 · WORK &amp; COST DETAILS</Text>
          <Text style={styles.title}>Work Performed &amp; Parts</Text>
          <Text style={styles.subtitle}>
            {vehicleLabel || 'Selected vehicle'} · Enter completed tasks and verified costs.
          </Text>

          <View style={styles.card}>
            <Text style={styles.label}>Work Performed *</Text>
            <TextInput
              style={[styles.input, styles.multilineInput]}
              value={workPerformed}
              onChangeText={setWorkPerformed}
              placeholder="Describe service work, inspections, or repairs completed"
              placeholderTextColor="#94a3b8"
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />

            <Text style={styles.label}>Parts Replaced (comma-separated)</Text>
            <TextInput
              style={styles.input}
              value={partsReplaced}
              onChangeText={setPartsReplaced}
              placeholder="e.g. Oil filter, 4L synthetic oil, Air filter"
              placeholderTextColor="#94a3b8"
            />

            <View style={styles.rowTwo}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Labour Cost (LKR) *</Text>
                <TextInput
                  style={styles.input}
                  value={labourCost}
                  onChangeText={setLabourCost}
                  placeholder="0"
                  placeholderTextColor="#94a3b8"
                  keyboardType="numeric"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Parts Cost (LKR) *</Text>
                <TextInput
                  style={styles.input}
                  value={partsCost}
                  onChangeText={setPartsCost}
                  placeholder="0"
                  placeholderTextColor="#94a3b8"
                  keyboardType="numeric"
                />
              </View>
            </View>

            <View style={styles.totalBox}>
              <Text style={styles.totalLabel}>Calculated Service Total</Text>
              <Text style={styles.totalValue}>{formatLkr(totalEstimate)}</Text>
            </View>

            {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

            <View style={styles.actionsRow}>
              <TouchableOpacity
                style={styles.draftBtn}
                onPress={() => onSaveDraftPress?.(buildDraft())}
              >
                <Text style={styles.draftBtnText}>Save Draft</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.primaryBtn} onPress={handleContinue}>
                <Text style={styles.primaryBtnText}>Continue to Step 3</Text>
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
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0f172a',
  },
  multilineInput: { minHeight: 86 },
  rowTwo: { flexDirection: 'row', gap: 10 },
  totalBox: {
    backgroundColor: '#ebf5ff',
    borderRadius: 10,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: { fontSize: 13, fontWeight: '600', color: '#0056A2' },
  totalValue: { fontSize: 16, fontWeight: '800', color: '#003566' },
  errorText: { fontSize: 12.5, color: '#dc2626', fontWeight: '600' },
  actionsRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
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
