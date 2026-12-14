import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Linking,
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
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { MaintenanceStep1Data } from './AddMaintenanceStep1Screen';
import {
  formatLkr,
  MaintenanceStep2Data,
  parseCostAmount,
} from './AddMaintenanceStep2Screen';
import { servicesService } from '../services/services.service';
import { ApiError } from '../types/api.types';
import { ServiceRecord } from '../types/domain.types';
import {
  buildServiceUploadFormData,
  formatFileSize,
  isImageFileNameOrMime,
  MAX_SERVICE_UPLOAD_FILES,
  PickedFileAsset,
  validateServiceAttachmentAsset,
} from '../utils/media';

export type MaintenanceStep3Data = {
  invoiceNumber: string;
  notes: string;
  confirmedAccuracy: boolean;
};

export type PreparedMaintenanceRecord = {
  step1: MaintenanceStep1Data;
  step2: MaintenanceStep2Data;
  step3: MaintenanceStep3Data;
  createdRecord?: ServiceRecord;
  preparedAt: string;
};

export interface AddMaintenanceStep3ScreenProps {
  step1Data?: MaintenanceStep1Data | null;
  step2Data?: MaintenanceStep2Data | null;
  initialDraft?: MaintenanceStep3Data | null;
  vehicleLabel?: string;
  onBackPress?: (currentDraft: MaintenanceStep3Data) => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onPrepareRecordPress?: (record: PreparedMaintenanceRecord) => void;
  onRecordCreated?: (created: ServiceRecord) => void;
  onSaveDraftPress?: (data: MaintenanceStep3Data) => void;
  onGaragePress?: () => void;
  onVehiclesPress?: () => void;
  onJobsPress?: () => void;
  onBillingPress?: () => void;
}

export const AddMaintenanceStep3Screen: React.FC<
  AddMaintenanceStep3ScreenProps
> = ({
  step1Data,
  step2Data,
  initialDraft,
  vehicleLabel,
  onBackPress,
  onNotificationsPress,
  onMenuPress,
  onPrepareRecordPress,
  onRecordCreated,
  onSaveDraftPress,
  onGaragePress,
  onVehiclesPress,
  onJobsPress,
  onBillingPress,
}) => {
  const [invoiceNumber, setInvoiceNumber] = useState<string>(
    initialDraft?.invoiceNumber ?? ''
  );
  const [notes, setNotes] = useState<string>(initialDraft?.notes ?? '');
  const [confirmedAccuracy, setConfirmedAccuracy] = useState<boolean>(
    initialDraft?.confirmedAccuracy ?? false
  );
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdRecord, setCreatedRecord] = useState<ServiceRecord | null>(null);
  const [attachments, setAttachments] = useState<
    Array<{ id: string; fieldName: 'invoice' | 'photos'; asset: PickedFileAsset }>
  >([]);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [attachmentSettingsNeeded, setAttachmentSettingsNeeded] =
    useState<boolean>(false);

  const handleAddPhotoAttachment = async () => {
    if (attachments.length >= MAX_SERVICE_UPLOAD_FILES) {
      setAttachmentError(`Maximum ${MAX_SERVICE_UPLOAD_FILES} attachments per service record.`);
      return;
    }
    setAttachmentError(null);
    setAttachmentSettingsNeeded(false);

    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setAttachmentSettingsNeeded(perm.canAskAgain === false);
      setAttachmentError('Photo library permission is required to attach service photos.');
      return;
    }

    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const raw = res.assets[0];
    const check = validateServiceAttachmentAsset({
      uri: raw.uri,
      fileName: raw.fileName,
      mimeType: raw.mimeType,
      fileSize: raw.fileSize,
    });
    if (!check.valid) {
      setAttachmentError(check.message);
      return;
    }
    setAttachments((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${prev.length}`,
        fieldName: 'photos',
        asset: check.normalized,
      },
    ]);
  };

  const handleAddDocumentAttachment = async () => {
    if (attachments.length >= MAX_SERVICE_UPLOAD_FILES) {
      setAttachmentError(`Maximum ${MAX_SERVICE_UPLOAD_FILES} attachments per service record.`);
      return;
    }
    setAttachmentError(null);
    setAttachmentSettingsNeeded(false);

    const res = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const raw = res.assets[0];
    const check = validateServiceAttachmentAsset({
      uri: raw.uri,
      fileName: raw.name,
      mimeType: raw.mimeType,
      fileSize: raw.size,
    });
    if (!check.valid) {
      setAttachmentError(check.message);
      return;
    }
    setAttachments((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${prev.length}`,
        fieldName: check.normalized.mimeType === 'application/pdf' ? 'invoice' : 'photos',
        asset: check.normalized,
      },
    ]);
  };

  const handleRemoveAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((item) => item.id !== id));
    setAttachmentError(null);
  };

  const labourAmount = useMemo(
    () => (step2Data ? parseCostAmount(step2Data.labourCost) ?? 0 : 0),
    [step2Data]
  );
  const partsAmount = useMemo(
    () => (step2Data ? parseCostAmount(step2Data.partsCost) ?? 0 : 0),
    [step2Data]
  );
  const totalAmount = labourAmount + partsAmount;

  const buildDraft = (): MaintenanceStep3Data => ({
    invoiceNumber: invoiceNumber.trim(),
    notes: notes.trim(),
    confirmedAccuracy,
  });

  const handleSubmit = async () => {
    if (submitting || createdRecord) return;
    setErrorMsg(null);

    if (!step1Data?.vehicleId) {
      setErrorMsg('Missing selected vehicle from Step 1. Go back and select a vehicle.');
      return;
    }
    if (!step2Data?.workPerformed?.trim()) {
      setErrorMsg('Missing work performed details from Step 2.');
      return;
    }
    if (!confirmedAccuracy) {
      setErrorMsg('Please confirm the accuracy of this verified garage service record.');
      return;
    }

    const numericMileage = Number(step1Data.odometer.replace(/[^\d.]/g, ''));
    if (!Number.isFinite(numericMileage) || numericMileage < 0) {
      setErrorMsg('Invalid odometer reading from Step 1.');
      return;
    }

    const partsList = step2Data.partsReplaced
      ? step2Data.partsReplaced
          .split(/[·,]/)
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

    setSubmitting(true);
    try {
      let uploadedInvoiceUrl: string | undefined;
      let uploadedPhotoUrls: string[] | undefined;

      if (attachments.length > 0) {
        const formData = buildServiceUploadFormData(
          attachments.map((a) => ({ fieldName: a.fieldName, asset: a.asset }))
        );
        const uploadRes = await servicesService.uploadServiceMedia(formData);
        if (uploadRes.invoiceUrl) {
          uploadedInvoiceUrl = uploadRes.invoiceUrl;
        }
        if (uploadRes.photoUrls && uploadRes.photoUrls.length > 0) {
          uploadedPhotoUrls = uploadRes.photoUrls;
        }
      }

      const saved = await servicesService.createServiceRecord({
        vehicleId: step1Data.vehicleId,
        serviceDate: step1Data.serviceDate,
        mileage: numericMileage,
        serviceType: step1Data.serviceType,
        workPerformed: step2Data.workPerformed,
        partsReplaced: partsList.length > 0 ? partsList : undefined,
        labourCost: labourAmount,
        partsCost: partsAmount,
        totalCost: totalAmount,
        technicianName: step1Data.technician || undefined,
        invoiceNumber: invoiceNumber.trim() || undefined,
        invoiceUrl: uploadedInvoiceUrl,
        serviceImages: uploadedPhotoUrls,
        notes: notes.trim() || undefined,
      });

      setCreatedRecord(saved);
      onPrepareRecordPress?.({
        step1: step1Data,
        step2: step2Data,
        step3: buildDraft(),
        createdRecord: saved,
        preparedAt: new Date().toISOString(),
      });
      onRecordCreated?.(saved);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Unable to publish verified service record right now.'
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
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => onBackPress?.(buildDraft())}
          >
            <Ionicons name="chevron-back" size={18} color="#0056A2" />
            <Text style={styles.backBtnText}>Back to Step 2</Text>
          </TouchableOpacity>

          <Text style={styles.eyebrow}>STEP 3 OF 3 · REVIEW &amp; PUBLISH</Text>
          <Text style={styles.title}>Confirm Verified Service Record</Text>
          <Text style={styles.subtitle}>
            {vehicleLabel || step1Data?.vehicleLabel || 'Selected vehicle'}
          </Text>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Record Summary</Text>
            {[
              { label: 'Vehicle', value: step1Data?.vehicleLabel || 'Not selected' },
              { label: 'Service Type', value: step1Data?.serviceType || '—' },
              { label: 'Service Date', value: step1Data?.serviceDate || '—' },
              { label: 'Odometer', value: step1Data ? `${step1Data.odometer} km` : '—' },
              { label: 'Technician', value: step1Data?.technician || 'Not specified' },
              { label: 'Labour Cost', value: formatLkr(labourAmount) },
              { label: 'Parts Cost', value: formatLkr(partsAmount) },
              { label: 'Total Cost', value: formatLkr(totalAmount) },
            ].map((row) => (
              <View key={row.label} style={styles.kvRow}>
                <Text style={styles.kvLabel}>{row.label}</Text>
                <Text style={styles.kvVal}>{row.value}</Text>
              </View>
            ))}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              Attachments &amp; Notes ({attachments.length}/{MAX_SERVICE_UPLOAD_FILES})
            </Text>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                style={[styles.uploadBtn, { flex: 1 }]}
                disabled={submitting}
                onPress={handleAddDocumentAttachment}
              >
                <Ionicons name="document-attach-outline" size={17} color="#0056A2" />
                <Text style={styles.uploadBtnText}>Attach Invoice / PDF</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.uploadBtn, { flex: 1 }]}
                disabled={submitting}
                onPress={handleAddPhotoAttachment}
              >
                <Ionicons name="images-outline" size={17} color="#0056A2" />
                <Text style={styles.uploadBtnText}>Add Photo</Text>
              </TouchableOpacity>
            </View>

            <Text style={{ fontSize: 11.5, color: '#64748b', marginTop: 4 }}>
              Supported: PDF, JPG, PNG, WEBP · Max 10 MB each · Uploaded securely when publishing.
            </Text>

            {attachmentError ? (
              <View style={{ marginTop: 6, gap: 4 }}>
                <Text style={styles.errorText}>{attachmentError}</Text>
                {attachmentSettingsNeeded ? (
                  <TouchableOpacity onPress={() => Linking.openSettings()}>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#0056A2' }}>
                      Open Device Settings
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : null}

            {attachments.length > 0 ? (
              <View style={{ marginTop: 8, gap: 8 }}>
                {attachments.map((item) => (
                  <View
                    key={item.id}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 10,
                      backgroundColor: '#f8fafc',
                      borderWidth: 1,
                      borderColor: '#e2e8f0',
                      borderRadius: 10,
                      padding: 8,
                    }}
                  >
                    {isImageFileNameOrMime(
                      item.asset.fileName,
                      item.asset.mimeType
                    ) ? (
                      <Image
                        source={{ uri: item.asset.uri }}
                        style={{ width: 40, height: 40, borderRadius: 7 }}
                        resizeMode="cover"
                      />
                    ) : (
                      <View
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 7,
                          backgroundColor: '#eff6ff',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Ionicons name="document-text-outline" size={20} color="#0056A2" />
                      </View>
                    )}
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{ fontSize: 12.5, fontWeight: '700', color: '#0f172a' }}
                        numberOfLines={1}
                      >
                        {item.asset.fileName}
                      </Text>
                      <Text style={{ fontSize: 11, color: '#64748b' }}>
                        {item.fieldName === 'invoice' ? 'Invoice / PDF' : 'Service Photo'}
                        {item.asset.fileSize ? ` · ${formatFileSize(item.asset.fileSize)}` : ''}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => handleRemoveAttachment(item.id)}
                      accessibilityLabel={`Remove ${item.asset.fileName}`}
                    >
                      <Ionicons name="close-circle" size={20} color="#dc2626" />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            ) : null}

            <Text style={styles.label}>Invoice Reference (optional)</Text>
            <TextInput
              style={styles.input}
              value={invoiceNumber}
              onChangeText={setInvoiceNumber}
              placeholder="e.g. INV-2026-0921"
              placeholderTextColor="#94a3b8"
            />

            <Text style={styles.label}>Workshop Notes (optional)</Text>
            <TextInput
              style={[styles.input, { minHeight: 70 }]}
              value={notes}
              onChangeText={setNotes}
              placeholder="Additional technician remarks"
              placeholderTextColor="#94a3b8"
              multiline
              textAlignVertical="top"
            />

            <TouchableOpacity
              style={styles.checkRow}
              onPress={() => setConfirmedAccuracy((prev) => !prev)}
            >
              <Ionicons
                name={confirmedAccuracy ? 'checkbox' : 'square-outline'}
                size={20}
                color={confirmedAccuracy ? '#0056A2' : '#64748b'}
              />
              <Text style={styles.checkText}>
                I confirm this verified garage service record is accurate and authorized for this vehicle.
              </Text>
            </TouchableOpacity>

            {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

            {createdRecord ? (
              <View style={styles.successBox}>
                <Ionicons name="checkmark-circle" size={18} color="#15803d" />
                <Text style={styles.successText}>
                  Verified service record published successfully (ID: {createdRecord._id.slice(-8).toUpperCase()}).
                </Text>
              </View>
            ) : (
              <View style={styles.actionsRow}>
                <TouchableOpacity
                  style={styles.draftBtn}
                  onPress={() => onSaveDraftPress?.(buildDraft())}
                  disabled={submitting}
                >
                  <Text style={styles.draftBtnText}>Save Draft</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.primaryBtn, submitting ? { opacity: 0.65 } : null]}
                  onPress={handleSubmit}
                  disabled={submitting}
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Text style={styles.primaryBtnText}>Publish Service Record</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}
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
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#93c5fd',
    backgroundColor: '#f8fbff',
    borderRadius: 10,
    paddingVertical: 12,
  },
  uploadBtnText: { fontSize: 13, fontWeight: '700', color: '#0056A2' },
  infoBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#ebf5ff',
    borderRadius: 10,
    padding: 10,
  },
  infoText: { flex: 1, fontSize: 12, color: '#1e3a8a', lineHeight: 17 },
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
  checkRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 4 },
  checkText: { flex: 1, fontSize: 12.5, color: '#334155', lineHeight: 18 },
  errorText: { fontSize: 12.5, color: '#dc2626', fontWeight: '600' },
  successBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 10,
    padding: 12,
  },
  successText: { flex: 1, fontSize: 13, color: '#15803d', fontWeight: '700' },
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
