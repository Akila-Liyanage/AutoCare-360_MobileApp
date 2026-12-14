import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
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
import {
  DocumentPreviewData,
  DocumentPreviewModal,
} from '../components/DocumentPreviewModal';
import { servicesService } from '../services/services.service';
import { ApiError } from '../types/api.types';
import {
  formatLkr,
  formatShortDate,
  formatVehicleRefLabel,
  ServiceRecord,
} from '../types/domain.types';

export type GarageServiceRecordStatus = 'committed' | 'pending';

export type GarageServiceRecordPart = {
  name: string;
  badge: string;
};

export type GarageServiceRecordDocument = {
  id: string;
  fileName: string;
  fileUrl?: string;
  label: string;
};

export type GarageServiceRecord = {
  id: string;
  vehicleId?: string;
  recordCode: string;
  vehicleModel: string;
  registration: string;
  odometer: string;
  serviceTitle: string;
  serviceDate: string;
  garage: string;
  technician: string;
  status: GarageServiceRecordStatus;
  labourCost: string;
  partsCost: string;
  totalCost: string;
  workItems: string[];
  partsReplaced: GarageServiceRecordPart[];
  documents: GarageServiceRecordDocument[];
};

export const serviceRecordToGarageDetail = (
  r: ServiceRecord
): GarageServiceRecord => {
  const vehObj =
    r.vehicleId && typeof r.vehicleId === 'object' ? r.vehicleId : undefined;
  const reg = vehObj?.registrationNumber || 'Registered Vehicle';
  const model = vehObj
    ? `${vehObj.manufacturer || ''} ${vehObj.model || ''}`.trim() || reg
    : 'Customer Vehicle';
  const docs: GarageServiceRecordDocument[] = [];
  if (r.invoiceUrl) {
    docs.push({
      id: `${r._id}-inv`,
      fileName: r.invoiceUrl.split('/').pop() || 'service-invoice.pdf',
      fileUrl: r.invoiceUrl,
      label: r.invoiceNumber ? `Invoice #${r.invoiceNumber}` : 'Service Invoice',
    });
  }
  if (Array.isArray(r.serviceImages)) {
    r.serviceImages.forEach((imgUrl, idx) => {
      if (imgUrl) {
        docs.push({
          id: `${r._id}-img-${idx}`,
          fileName: imgUrl.split('/').pop() || `service-photo-${idx + 1}.jpg`,
          fileUrl: imgUrl,
          label: `Service Photo #${idx + 1}`,
        });
      }
    });
  }
  return {
    id: r._id,
    vehicleId: typeof r.vehicleId === 'string' ? r.vehicleId : vehObj?._id,
    recordCode: r._id.slice(-8).toUpperCase(),
    vehicleModel: model,
    registration: reg,
    odometer: `${(r.mileage || 0).toLocaleString()} km`,
    serviceTitle: r.serviceType,
    serviceDate: formatShortDate(r.serviceDate),
    garage: r.garageName || 'Verified Workshop',
    technician: r.technicianName || 'Not specified',
    status: r.verificationStatus === 'verified' ? 'committed' : 'pending',
    labourCost: formatLkr(r.labourCost),
    partsCost: formatLkr(r.partsCost),
    totalCost: formatLkr(r.totalCost),
    workItems: [r.workPerformed].filter(Boolean),
    partsReplaced: (r.partsReplaced || []).map((name) => ({
      name,
      badge: 'Replaced',
    })),
    documents: docs,
  };
};

export interface GarageServiceRecordDetailScreenProps {
  recordId?: string | null;
  record?: GarageServiceRecord | null;
  onBackPress?: () => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onViewDocumentPress?: (documentId: string) => void;
  onViewVehiclePassportPress?: (record: GarageServiceRecord) => void;
  onAddAnotherRecordPress?: (record: GarageServiceRecord) => void;
  onGaragePress?: () => void;
  onVehiclesPress?: () => void;
  onJobsPress?: () => void;
  onBillingPress?: () => void;
}

export const GarageServiceRecordDetailScreen: React.FC<
  GarageServiceRecordDetailScreenProps
> = ({
  recordId,
  record: initialRecord,
  onBackPress,
  onNotificationsPress,
  onMenuPress,
  onViewVehiclePassportPress,
  onAddAnotherRecordPress,
  onGaragePress,
  onVehiclesPress,
  onJobsPress,
  onBillingPress,
}) => {
  const [liveRecord, setLiveRecord] = useState<ServiceRecord | null>(null);
  const [displayRecord, setDisplayRecord] = useState<GarageServiceRecord | null>(
    initialRecord ?? null
  );
  const [loading, setLoading] = useState<boolean>(Boolean(recordId || initialRecord?.id));
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<DocumentPreviewData | null>(null);

  const [editingNotes, setEditingNotes] = useState<boolean>(false);
  const [notesInput, setNotesInput] = useState<string>('');
  const [savingNotes, setSavingNotes] = useState<boolean>(false);

  const targetId = recordId || initialRecord?.id;

  const loadRecord = useCallback(
    async (isRefresh = false) => {
      if (!targetId) {
        setLoading(false);
        return;
      }
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const res = await servicesService.getServiceById(targetId);
        setLiveRecord(res);
        setDisplayRecord(serviceRecordToGarageDetail(res));
        setNotesInput(res.notes || '');
      } catch (err) {
        setErrorMsg(
          err instanceof ApiError
            ? err.message
            : 'Unable to load service record details.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [targetId]
  );

  useEffect(() => {
    loadRecord(false);
  }, [loadRecord]);

  const handleUpdateNotes = async () => {
    if (!targetId || savingNotes) return;
    setSavingNotes(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const updated = await servicesService.updateServiceRecord(targetId, {
        notes: notesInput.trim(),
      });
      setLiveRecord(updated);
      setDisplayRecord(serviceRecordToGarageDetail(updated));
      setEditingNotes(false);
      setSuccessMsg('Service record notes updated.');
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Unable to update service record.'
      );
    } finally {
      setSavingNotes(false);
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
              onRefresh={() => loadRecord(true)}
              tintColor="#0056A2"
            />
          }
        >
        <TouchableOpacity style={styles.backBtn} onPress={() => onBackPress?.()}>
          <Ionicons name="chevron-back" size={18} color="#0056A2" />
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>

        {successMsg ? (
          <View style={styles.successBanner}>
            <Ionicons name="checkmark-circle" size={16} color="#15803d" />
            <Text style={styles.successBannerText}>{successMsg}</Text>
          </View>
        ) : null}

        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color="#0056A2" />
            <Text style={styles.stateText}>Loading service record...</Text>
          </View>
        ) : errorMsg && !displayRecord ? (
          <View style={styles.stateCard}>
            <Ionicons name="alert-circle-outline" size={28} color="#dc2626" />
            <Text style={styles.stateTitle}>Could not load service record</Text>
            <Text style={styles.stateText}>{errorMsg}</Text>
            <TouchableOpacity style={styles.primaryBtn} onPress={() => loadRecord(false)}>
              <Text style={styles.primaryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : !displayRecord ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>No record selected</Text>
            <Text style={styles.stateText}>
              Select a service record from your dashboard or vehicle history.
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <View style={styles.topRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.eyebrow}>RECORD #{displayRecord.recordCode}</Text>
                  <Text style={styles.title}>{displayRecord.serviceTitle}</Text>
                  <Text style={styles.subtitle}>
                    {displayRecord.registration} · {displayRecord.vehicleModel}
                  </Text>
                </View>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {liveRecord?.recordSource === 'verified_garage'
                      ? 'VERIFIED'
                      : (liveRecord?.verificationStatus || displayRecord.status).toUpperCase()}
                  </Text>
                </View>
              </View>

              {[
                { label: 'Service Date', value: displayRecord.serviceDate },
                { label: 'Odometer', value: displayRecord.odometer },
                { label: 'Workshop', value: displayRecord.garage },
                { label: 'Technician', value: displayRecord.technician },
                { label: 'Labour Cost', value: displayRecord.labourCost },
                { label: 'Parts Cost', value: displayRecord.partsCost },
                { label: 'Total Cost', value: displayRecord.totalCost },
              ].map((row) => (
                <View key={row.label} style={styles.kvRow}>
                  <Text style={styles.kvLabel}>{row.label}</Text>
                  <Text style={styles.kvVal}>{row.value}</Text>
                </View>
              ))}
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Work Performed &amp; Parts Replaced</Text>
              {displayRecord.workItems.map((item, idx) => (
                <Text key={`work-${idx}`} style={styles.bodyText}>
                  • {item}
                </Text>
              ))}
              {displayRecord.partsReplaced.length > 0 ? (
                <View style={styles.chipsWrap}>
                  {displayRecord.partsReplaced.map((p, idx) => (
                    <View key={`part-${idx}`} style={styles.partChip}>
                      <Text style={styles.partChipText}>{p.name}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>

            <View style={styles.card}>
              <View style={styles.topRow}>
                <Text style={styles.cardTitle}>Notes</Text>
                <TouchableOpacity onPress={() => setEditingNotes((prev) => !prev)}>
                  <Text style={styles.linkText}>
                    {editingNotes ? 'Cancel' : 'Edit Notes'}
                  </Text>
                </TouchableOpacity>
              </View>
              {editingNotes ? (
                <View style={{ gap: 8 }}>
                  <TextInput
                    style={styles.input}
                    value={notesInput}
                    onChangeText={setNotesInput}
                    placeholder="Add workshop service notes"
                    placeholderTextColor="#94a3b8"
                    multiline
                  />
                  <TouchableOpacity
                    style={[styles.primaryBtn, savingNotes ? { opacity: 0.65 } : null]}
                    onPress={handleUpdateNotes}
                    disabled={savingNotes}
                  >
                    <Text style={styles.primaryBtnText}>
                      {savingNotes ? 'Saving...' : 'Save Notes'}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <Text style={styles.bodyText}>
                  {liveRecord?.notes || 'No notes recorded for this service entry.'}
                </Text>
              )}
              {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}
            </View>

            {displayRecord.documents.length > 0 ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Attached Documents</Text>
                {displayRecord.documents.map((doc) => (
                  <TouchableOpacity
                    key={doc.id}
                    style={styles.docRow}
                    onPress={() =>
                      setPreviewDoc({
                        title: doc.label,
                        fileName: doc.fileName,
                        fileUrl: doc.fileUrl,
                        documentType: 'Service Attachment',
                        date: displayRecord.serviceDate,
                        subtitle: liveRecord
                          ? formatVehicleRefLabel(liveRecord.vehicleId)
                          : displayRecord.registration,
                        sourceLabel: displayRecord.garage,
                        statusLabel: 'VERIFIED',
                        isBackendMetadata: true,
                      })
                    }
                  >
                    <Ionicons name="document-text-outline" size={18} color="#0056A2" />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.docTitle}>{doc.label}</Text>
                      <Text style={styles.docMeta}>{doc.fileName}</Text>
                    </View>
                    <Text style={styles.linkText}>View</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}

            <View style={{ gap: 8 }}>
              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={() => onViewVehiclePassportPress?.(displayRecord)}
              >
                <Text style={styles.secondaryBtnText}>View Vehicle Passport</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => onAddAnotherRecordPress?.(displayRecord)}
              >
                <Text style={styles.primaryBtnText}>Add Another Service Record</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
        </ScrollView>
      </KeyboardAvoidingView>

      <DocumentPreviewModal
        visible={Boolean(previewDoc)}
        document={previewDoc}
        onClose={() => setPreviewDoc(null)}
      />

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
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  eyebrow: { fontSize: 11, fontWeight: '700', color: '#0056A2' },
  title: { fontSize: 19, fontWeight: '800', color: '#0f172a', marginTop: 2 },
  subtitle: { fontSize: 13, color: '#64748b', marginTop: 2 },
  badge: {
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  badgeText: { fontSize: 10.5, fontWeight: '700', color: '#15803d' },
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
  bodyText: { fontSize: 13, color: '#334155', lineHeight: 19 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  partChip: {
    backgroundColor: '#ebf5ff',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  partChipText: { fontSize: 12, fontWeight: '600', color: '#0056A2' },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    padding: 10,
    fontSize: 14,
    color: '#0f172a',
    minHeight: 72,
    textAlignVertical: 'top',
  },
  linkText: { fontSize: 13, fontWeight: '700', color: '#0056A2' },
  errorText: { fontSize: 12.5, color: '#dc2626' },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 10,
  },
  docTitle: { fontSize: 13.5, fontWeight: '700', color: '#0f172a' },
  docMeta: { fontSize: 12, color: '#64748b' },
  primaryBtn: {
    backgroundColor: '#0056A2',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtnText: { fontSize: 14, fontWeight: '700', color: '#ffffff' },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: '#bfdbfe',
    backgroundColor: '#ebf5ff',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryBtnText: { fontSize: 13.5, fontWeight: '700', color: '#0056A2' },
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
