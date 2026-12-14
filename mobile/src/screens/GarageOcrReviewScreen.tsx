import React, { useState } from 'react';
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

export type OcrOdometerChoice = 'extracted' | 'passport';

export type OcrReviewDecision = 'none' | 'approved' | 'rejected';

export type OcrReviewDraftData = {
  invoiceNumber: string;
  serviceDate: string;
  registration: string;
  vehicle: string;
  serviceType: string;
  garage: string;
  technician: string;
  odometer: string;
  totalAmount: string;
  odometerChoice: OcrOdometerChoice;
  reviewNotes: string;
  decision: OcrReviewDecision;
};

export interface GarageOcrReviewScreenProps {
  garageName?: string;
  initialDraft?: OcrReviewDraftData | null;
  onBackPress?: (currentDraft: OcrReviewDraftData) => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onApprovePress?: (data: OcrReviewDraftData) => void;
  onRejectPress?: (data: OcrReviewDraftData) => void;
  onContinueToServiceRecordPress?: (data: OcrReviewDraftData) => void;
  onGaragePress?: () => void;
  onVehiclesPress?: () => void;
  onJobsPress?: () => void;
  onBillingPress?: () => void;
}

const getTodayIso = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
};

export const GarageOcrReviewScreen: React.FC<GarageOcrReviewScreenProps> = ({
  garageName = '',
  initialDraft,
  onBackPress,
  onNotificationsPress,
  onMenuPress,
  onContinueToServiceRecordPress,
  onGaragePress,
  onVehiclesPress,
  onJobsPress,
  onBillingPress,
}) => {
  const [invoiceNumber, setInvoiceNumber] = useState<string>(
    initialDraft?.invoiceNumber ?? ''
  );
  const [serviceDate, setServiceDate] = useState<string>(
    initialDraft?.serviceDate ?? getTodayIso()
  );
  const [registration, setRegistration] = useState<string>(
    initialDraft?.registration ?? ''
  );
  const [serviceType, setServiceType] = useState<string>(
    initialDraft?.serviceType ?? ''
  );
  const [technician, setTechnician] = useState<string>(
    initialDraft?.technician ?? ''
  );
  const [odometer, setOdometer] = useState<string>(
    initialDraft?.odometer ?? ''
  );
  const [reviewNotes, setReviewNotes] = useState<string>(
    initialDraft?.reviewNotes ?? ''
  );

  const buildDraft = (): OcrReviewDraftData => ({
    invoiceNumber: invoiceNumber.trim(),
    serviceDate: serviceDate.trim(),
    registration: registration.trim(),
    vehicle: '',
    serviceType: serviceType.trim(),
    garage: garageName.trim(),
    technician: technician.trim(),
    odometer: odometer.trim(),
    totalAmount: '',
    odometerChoice: 'passport',
    reviewNotes,
    decision: 'none',
  });

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* HEADER */}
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
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => onBackPress?.(buildDraft())}
            activeOpacity={0.7}
          >
            <Ionicons name="chevron-back" size={18} color="#0056A2" />
            <Text style={styles.backButtonText}>Back</Text>
          </TouchableOpacity>

          <View style={styles.pageIntro}>
            <Text style={styles.eyebrow}>GARAGE / INVOICE OCR</Text>
            <Text style={styles.pageTitle}>OCR scan review</Text>
            <Text style={styles.pageSubtitle}>
              Automated invoice scanning is planned for a future release. Enter
              details manually to log a verified service record.
            </Text>
          </View>

          {/* HONEST UNAVAILABLE STATUS CARD */}
          <View style={styles.unavailableCard}>
            <View style={styles.unavailableHeader}>
              <View style={styles.unavailableIconBox}>
                <Ionicons name="scan-outline" size={20} color="#b45309" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.unavailableTitle}>
                  Automated OCR extraction is not yet available
                </Text>
                <Text style={styles.unavailableTag}>Future integration</Text>
              </View>
            </View>

            <Text style={styles.unavailableBody}>
              The AutoCare 360 backend does not currently run automated OCR
              parsing on uploaded paper invoices. No scanned document data or
              confidence scores are fabricated here.
            </Text>
            <Text style={styles.unavailableBody}>
              You can use the manual fields below to carry details directly into
              the verified Service Record workflow.
            </Text>
          </View>

          {/* OPTIONAL MANUAL HANDOFF FORM */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardIconBox}>
                <Ionicons name="create-outline" size={17} color="#0056A2" />
              </View>
              <Text style={styles.cardTitle}>Manual invoice entry</Text>
            </View>
            <View style={styles.divider} />

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Vehicle registration</Text>
              <TextInput
                style={styles.textInput}
                value={registration}
                onChangeText={setRegistration}
                placeholder="e.g. WP CAB-1234"
                placeholderTextColor="#94a3b8"
                autoCapitalize="characters"
              />
            </View>

            <View style={styles.twoColRow}>
              <View style={styles.halfCol}>
                <Text style={styles.fieldLabel}>Service date</Text>
                <TextInput
                  style={styles.textInput}
                  value={serviceDate}
                  onChangeText={setServiceDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor="#94a3b8"
                />
              </View>
              <View style={styles.halfCol}>
                <Text style={styles.fieldLabel}>Odometer (km)</Text>
                <TextInput
                  style={styles.textInput}
                  value={odometer}
                  onChangeText={setOdometer}
                  keyboardType="numeric"
                  placeholder="e.g. 52400"
                  placeholderTextColor="#94a3b8"
                />
              </View>
            </View>

            <View style={[styles.fieldGroup, { marginTop: 12 }]}>
              <Text style={styles.fieldLabel}>Service type</Text>
              <TextInput
                style={styles.textInput}
                value={serviceType}
                onChangeText={setServiceType}
                placeholder="e.g. Periodic engine service"
                placeholderTextColor="#94a3b8"
              />
            </View>

            <View style={styles.twoColRow}>
              <View style={styles.halfCol}>
                <Text style={styles.fieldLabel}>Invoice ref (optional)</Text>
                <TextInput
                  style={styles.textInput}
                  value={invoiceNumber}
                  onChangeText={setInvoiceNumber}
                  placeholder="Invoice #"
                  placeholderTextColor="#94a3b8"
                />
              </View>
              <View style={styles.halfCol}>
                <Text style={styles.fieldLabel}>Technician (optional)</Text>
                <TextInput
                  style={styles.textInput}
                  value={technician}
                  onChangeText={setTechnician}
                  placeholder="Technician name"
                  placeholderTextColor="#94a3b8"
                />
              </View>
            </View>

            <View style={{ marginTop: 12 }}>
              <Text style={styles.fieldLabel}>Notes (optional)</Text>
              <TextInput
                style={styles.notesInput}
                value={reviewNotes}
                onChangeText={setReviewNotes}
                multiline
                textAlignVertical="top"
                placeholder="Add any reference notes from the paper invoice"
                placeholderTextColor="#94a3b8"
              />
            </View>

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={() => onContinueToServiceRecordPress?.(buildDraft())}
              activeOpacity={0.85}
            >
              <Ionicons name="construct-outline" size={17} color="#ffffff" />
              <Text style={styles.primaryButtonText}>
                Continue to Manual Service Record
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* BOTTOM NAV */}
      <View style={styles.bottomTabBar}>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onGaragePress?.()}
        >
          <Ionicons name="construct-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Garage</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onVehiclesPress?.()}
        >
          <Ionicons name="car-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Vehicles</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onJobsPress?.()}
        >
          <Ionicons name="clipboard" size={20} color="#0056A2" />
          <Text style={[styles.tabLabel, styles.tabLabelActive]}>Jobs</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onBillingPress?.()}
        >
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  headerLogo: { width: 132, height: 34 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  headerIconButton: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 28, gap: 14 },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingVertical: 4,
  },
  backButtonText: { fontSize: 14, fontWeight: '700', color: '#0056A2' },
  pageIntro: { gap: 4 },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0056A2',
    letterSpacing: 0.7,
  },
  pageTitle: { fontSize: 22, fontWeight: '800', color: '#0f172a' },
  pageSubtitle: { fontSize: 13, color: '#475569', lineHeight: 19 },
  unavailableCard: {
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fde68a',
    borderRadius: 16,
    padding: 15,
    gap: 10,
  },
  unavailableHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  unavailableIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#fef3c7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unavailableTitle: { fontSize: 14.5, fontWeight: '800', color: '#92400e' },
  unavailableTag: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#b45309',
    marginTop: 1,
  },
  unavailableBody: { fontSize: 13, color: '#78350f', lineHeight: 19 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 15,
  },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardIconBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  divider: { height: 1, backgroundColor: '#e2e8f0', marginVertical: 12 },
  fieldGroup: { marginBottom: 12 },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 5,
  },
  twoColRow: { flexDirection: 'row', gap: 10 },
  halfCol: { flex: 1 },
  textInput: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13.5,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
  },
  notesInput: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
    minHeight: 72,
    fontSize: 13,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
  },
  primaryButton: {
    marginTop: 14,
    backgroundColor: '#0056A2',
    borderRadius: 12,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryButtonText: { color: '#ffffff', fontSize: 14, fontWeight: '700' },
  bottomTabBar: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingVertical: 8,
  },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  tabLabel: { fontSize: 11, fontWeight: '600', color: '#64748b' },
  tabLabelActive: { color: '#0056A2', fontWeight: '700' },
});

export default GarageOcrReviewScreen;
