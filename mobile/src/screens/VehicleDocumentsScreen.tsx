import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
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
import * as DocumentPicker from 'expo-document-picker';
import { VehicleItem } from './VehiclesScreen';
import { documentsService } from '../services/documents.service';
import { ApiError } from '../types/api.types';
import { formatShortDate, VehicleDocument } from '../types/domain.types';
import {
  buildSingleFileFormData,
  PickedFileAsset,
  validateDocumentAsset,
} from '../utils/media';
import {
  DocumentPreviewData,
  DocumentPreviewModal,
} from '../components/DocumentPreviewModal';
import {
  DateField,
  InlineNotice,
  NotificationBellButton,
} from '../components/ui';

const DOCUMENT_TYPE_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'insurance', label: 'Insurance' },
  { value: 'revenue_license', label: 'Revenue License' },
  { value: 'emission_certificate', label: 'Emission Test' },
  { value: 'registration', label: 'Registration' },
  { value: 'service_invoice', label: 'Service Invoice' },
  { value: 'inspection_report', label: 'Inspection Report' },
  { value: 'warranty', label: 'Warranty' },
  { value: 'other', label: 'Other' },
];

const formatDocTypeLabel = (raw?: string): string => {
  const match = DOCUMENT_TYPE_OPTIONS.find(
    (opt) => opt.value === (raw || '').toLowerCase()
  );
  if (match) return match.label;
  return (raw || 'Document')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
};

const getComplianceBadge = (
  expiryDate?: string | null
): { label: string; bg: string; color: string; border: string } => {
  if (!expiryDate) {
    return {
      label: 'No Expiry',
      bg: '#f1f5f9',
      color: '#475569',
      border: '#cbd5e1',
    };
  }
  const d = new Date(expiryDate);
  if (Number.isNaN(d.getTime())) {
    return {
      label: 'Recorded',
      bg: '#f1f5f9',
      color: '#475569',
      border: '#cbd5e1',
    };
  }
  const daysLeft = Math.ceil((d.getTime() - Date.now()) / 86400_000);
  if (daysLeft < 0) {
    return {
      label: 'Expired',
      bg: '#fef2f2',
      color: '#dc2626',
      border: '#fecaca',
    };
  }
  if (daysLeft <= 30) {
    return {
      label: `Expiring (${daysLeft}d)`,
      bg: '#fffbeb',
      color: '#b45309',
      border: '#fde68a',
    };
  }
  return {
    label: 'Valid',
    bg: '#f0fdf4',
    color: '#15803d',
    border: '#bbf7d0',
  };
};

const toIsoDateInput = (raw?: string | null): string => {
  if (!raw) return '';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export interface VehicleDocumentsScreenProps {
  vehicle?: VehicleItem | null;
  vehicles?: VehicleItem[];
  unreadNotificationsCount?: number;
  onBack: () => void;
  onDocumentsMutated?: () => void;
  onHomePress: () => void;
  onVehiclesPress: () => void;
  onRecordsPress: () => void;
  onProfilePress: () => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
}

export const VehicleDocumentsScreen: React.FC<VehicleDocumentsScreenProps> = ({
  vehicle,
  vehicles = [],
  unreadNotificationsCount = 0,
  onBack,
  onDocumentsMutated,
  onHomePress,
  onVehiclesPress,
  onRecordsPress,
  onProfilePress,
  onNotificationsPress,
  onMenuPress,
}) => {
  const activeVehicle = vehicle ?? vehicles[0] ?? null;

  const [documents, setDocuments] = useState<VehicleDocument[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Preview modal
  const [previewDoc, setPreviewDoc] = useState<DocumentPreviewData | null>(null);

  // Upload modal
  const [showUploadModal, setShowUploadModal] = useState<boolean>(false);
  const [uploadTitle, setUploadTitle] = useState<string>('');
  const [uploadType, setUploadType] = useState<string>('insurance');
  const [uploadDescription, setUploadDescription] = useState<string>('');
  const [uploadIssueDate, setUploadIssueDate] = useState<string>('');
  const [uploadExpiryDate, setUploadExpiryDate] = useState<string>('');
  const [uploadNotes, setUploadNotes] = useState<string>('');
  const [pickedAsset, setPickedAsset] = useState<PickedFileAsset | null>(null);
  const [uploading, setUploading] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Edit metadata modal (PATCH /api/documents/:id is metadata-only)
  const [editingDoc, setEditingDoc] = useState<VehicleDocument | null>(null);
  const [editTitle, setEditTitle] = useState<string>('');
  const [editType, setEditType] = useState<string>('insurance');
  const [editDescription, setEditDescription] = useState<string>('');
  const [editIssueDate, setEditIssueDate] = useState<string>('');
  const [editExpiryDate, setEditExpiryDate] = useState<string>('');
  const [editNotes, setEditNotes] = useState<string>('');
  const [savingEdit, setSavingEdit] = useState<boolean>(false);
  const [editError, setEditError] = useState<string | null>(null);

  const loadDocuments = useCallback(
    async (isRefresh = false) => {
      if (!activeVehicle?.id) {
        setDocuments([]);
        setLoading(false);
        return;
      }
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const list = await documentsService.getVehicleDocuments(activeVehicle.id);
        setDocuments(list);
      } catch (err) {
        setErrorMsg(
          err instanceof ApiError
            ? err.message
            : 'Unable to load vehicle documents right now.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeVehicle?.id]
  );

  useEffect(() => {
    loadDocuments(false);
  }, [loadDocuments]);

  const filteredDocuments = useMemo(() => {
    if (selectedCategory === 'all') return documents;
    return documents.filter(
      (d) => (d.documentType || '').toLowerCase() === selectedCategory
    );
  }, [documents, selectedCategory]);

  const handlePickFile = async () => {
    setUploadError(null);
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (res.canceled || !res.assets || res.assets.length === 0) return;
      const asset = res.assets[0];
      const candidate: PickedFileAsset = {
        uri: asset.uri,
        fileName: asset.name || 'document',
        mimeType: asset.mimeType || 'application/octet-stream',
        fileSize: asset.size,
      };
      const check = validateDocumentAsset(candidate);
      if (!check.valid) {
        setUploadError(check.message || 'Unsupported file type or size (max 10 MB).');
        return;
      }
      setPickedAsset(candidate);
      if (!uploadTitle.trim() && asset.name) {
        setUploadTitle(asset.name.replace(/\.[^.]+$/, ''));
      }
    } catch {
      setUploadError('Unable to open document picker on this device.');
    }
  };

  const resetUploadForm = () => {
    setUploadTitle('');
    setUploadType('insurance');
    setUploadDescription('');
    setUploadIssueDate('');
    setUploadExpiryDate('');
    setUploadNotes('');
    setPickedAsset(null);
    setUploadError(null);
  };

  const handleUploadSubmit = async () => {
    if (uploading || !activeVehicle?.id) return;
    setUploadError(null);
    if (!uploadTitle.trim() || uploadTitle.trim().length < 2) {
      setUploadError('Document title must be at least 2 characters.');
      return;
    }
    if (!pickedAsset) {
      setUploadError('Please attach a PDF or image file (max 10 MB).');
      return;
    }
    if (
      uploadIssueDate.trim() &&
      uploadExpiryDate.trim() &&
      new Date(uploadExpiryDate.trim()) < new Date(uploadIssueDate.trim())
    ) {
      setUploadError('Expiry date cannot be earlier than issue date.');
      return;
    }

    setUploading(true);
    try {
      const formData = buildSingleFileFormData('document', pickedAsset, {
        documentType: uploadType,
        title: uploadTitle.trim(),
        ...(uploadDescription.trim() ? { description: uploadDescription.trim() } : {}),
        ...(uploadIssueDate.trim() ? { issueDate: uploadIssueDate.trim() } : {}),
        ...(uploadExpiryDate.trim() ? { expiryDate: uploadExpiryDate.trim() } : {}),
        ...(uploadNotes.trim() ? { notes: uploadNotes.trim() } : {}),
      });
      const created = await documentsService.uploadVehicleDocument(
        activeVehicle.id,
        formData
      );
      setDocuments((prev) => [created, ...prev]);
      setShowUploadModal(false);
      resetUploadForm();
      setStatusNotice(`Uploaded "${created.title}" securely.`);
      onDocumentsMutated?.();
    } catch (err) {
      setUploadError(
        err instanceof ApiError
          ? err.message
          : 'Failed to upload vehicle document.'
      );
    } finally {
      setUploading(false);
    }
  };

  const openEditModal = (doc: VehicleDocument) => {
    setEditingDoc(doc);
    setEditTitle(doc.title || '');
    setEditType(doc.documentType || 'other');
    setEditDescription(doc.description || '');
    setEditIssueDate(toIsoDateInput(doc.issueDate));
    setEditExpiryDate(toIsoDateInput(doc.expiryDate));
    setEditNotes(doc.notes || '');
    setEditError(null);
  };

  const handleSaveEdit = async () => {
    if (!editingDoc || savingEdit) return;
    setEditError(null);
    if (!editTitle.trim() || editTitle.trim().length < 2) {
      setEditError('Document title must be at least 2 characters.');
      return;
    }
    if (
      editIssueDate.trim() &&
      editExpiryDate.trim() &&
      new Date(editExpiryDate.trim()) < new Date(editIssueDate.trim())
    ) {
      setEditError('Expiry date cannot be earlier than issue date.');
      return;
    }

    setSavingEdit(true);
    try {
      const updated = await documentsService.updateVehicleDocument(editingDoc._id, {
        title: editTitle.trim(),
        documentType: editType,
        description: editDescription.trim(),
        issueDate: editIssueDate.trim() || null,
        expiryDate: editExpiryDate.trim() || null,
        notes: editNotes.trim(),
      });
      setDocuments((prev) =>
        prev.map((d) => (d._id === updated._id ? updated : d))
      );
      setEditingDoc(null);
      setStatusNotice(`Updated metadata for "${updated.title}".`);
      onDocumentsMutated?.();
    } catch (err) {
      setEditError(
        err instanceof ApiError
          ? err.message
          : 'Unable to update document metadata right now.'
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const confirmDelete = (doc: VehicleDocument) => {
    if (deletingId) return;
    Alert.alert(
      'Delete document',
      `Permanently remove "${doc.title}" from this vehicle passport? This action is recorded in the audit trail and cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void executeDelete(doc);
          },
        },
      ]
    );
  };

  const executeDelete = async (doc: VehicleDocument) => {
    setDeletingId(doc._id);
    setErrorMsg(null);
    setStatusNotice(null);
    try {
      await documentsService.deleteVehicleDocument(doc._id);
      setDocuments((prev) => prev.filter((d) => d._id !== doc._id));
      setStatusNotice(`Deleted "${doc.title}".`);
      onDocumentsMutated?.();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Unable to delete this document right now.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleOpenPreview = (doc: VehicleDocument) => {
    setPreviewDoc({
      title: doc.title || doc.fileName,
      documentId: doc._id,
      fileUrl: doc.fileUrl,
      mimeType: doc.mimeType,
      fileName: doc.fileName,
      documentType: formatDocTypeLabel(doc.documentType),
      date: formatShortDate(doc.issueDate || doc.createdAt),
      subtitle: activeVehicle
        ? `${activeVehicle.registration} · ${activeVehicle.name}`
        : undefined,
      sourceLabel:
        doc.source === 'verified_garage' ? 'Verified Garage Upload' : 'Owner Upload',
      statusLabel:
        doc.verificationStatus === 'verified' ? 'VERIFIED' : 'SELF-REPORTED',
    });
  };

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

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadDocuments(true)}
            tintColor="#0056A2"
          />
        }
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={onBack}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-back" size={16} color="#0056A2" />
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>

        <View style={styles.pageIntro}>
          <Text style={styles.eyebrow}>OWNER COMPLIANCE VAULT</Text>
          <Text style={styles.pageTitle}>Vehicle Documents</Text>
          <Text style={styles.pageSubtitle}>
            {activeVehicle
              ? `${activeVehicle.registration} · ${activeVehicle.name}`
              : 'Select a vehicle to manage compliance documents and certificates.'}
          </Text>
        </View>

        {activeVehicle ? (
          <TouchableOpacity
            style={styles.uploadCta}
            onPress={() => {
              resetUploadForm();
              setShowUploadModal(true);
            }}
            activeOpacity={0.85}
          >
            <Ionicons name="cloud-upload-outline" size={18} color="#ffffff" />
            <Text style={styles.uploadCtaText}>Upload vehicle document</Text>
          </TouchableOpacity>
        ) : null}

        {errorMsg ? (
          <InlineNotice
            tone="error"
            message={errorMsg}
            actionLabel="Retry"
            onAction={() => loadDocuments(false)}
          />
        ) : null}

        {statusNotice ? (
          <InlineNotice
            tone="success"
            message={statusNotice}
            onDismiss={() => setStatusNotice(null)}
          />
        ) : null}

        {/* CATEGORY FILTER CHIPS */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          <Pressable
            style={[
              styles.filterChip,
              selectedCategory === 'all' ? styles.filterChipActive : null,
            ]}
            onPress={() => setSelectedCategory('all')}
          >
            <Text
              style={[
                styles.filterChipText,
                selectedCategory === 'all' ? styles.filterChipTextActive : null,
              ]}
            >
              All ({documents.length})
            </Text>
          </Pressable>
          {DOCUMENT_TYPE_OPTIONS.map((opt) => {
            const active = selectedCategory === opt.value;
            return (
              <Pressable
                key={opt.value}
                style={[styles.filterChip, active ? styles.filterChipActive : null]}
                onPress={() => setSelectedCategory(opt.value)}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    active ? styles.filterChipTextActive : null,
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* DOCUMENT LIST */}
        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color="#0056A2" />
            <Text style={styles.stateSub}>Loading vehicle documents...</Text>
          </View>
        ) : !activeVehicle ? (
          <View style={styles.stateCard}>
            <Ionicons name="car-outline" size={28} color="#94a3b8" />
            <Text style={styles.stateTitle}>No vehicle selected</Text>
            <Text style={styles.stateSub}>
              Register or choose a vehicle to upload and manage its documents.
            </Text>
          </View>
        ) : filteredDocuments.length === 0 ? (
          <View style={styles.stateCard}>
            <Ionicons name="folder-open-outline" size={28} color="#94a3b8" />
            <Text style={styles.stateTitle}>No documents found</Text>
            <Text style={styles.stateSub}>
              Upload insurance, revenue license, emission test certificates, or
              invoices (PDF, JPG, PNG, WEBP up to 10 MB).
            </Text>
          </View>
        ) : (
          filteredDocuments.map((doc) => {
            const badge = getComplianceBadge(doc.expiryDate);
            const isDeleting = deletingId === doc._id;
            return (
              <View key={doc._id} style={styles.docCard}>
                <View style={styles.docTopRow}>
                  <View style={styles.docTitleCol}>
                    <Text style={styles.docTitle}>{doc.title}</Text>
                    <Text style={styles.docCategory}>
                      {formatDocTypeLabel(doc.documentType)} ·{' '}
                      {doc.source === 'verified_garage'
                        ? 'Verified Garage'
                        : 'Owner Upload'}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.complianceBadge,
                      { backgroundColor: badge.bg, borderColor: badge.border },
                    ]}
                  >
                    <Text
                      style={[styles.complianceBadgeText, { color: badge.color }]}
                    >
                      {badge.label}
                    </Text>
                  </View>
                </View>

                <View style={styles.metaRows}>
                  {doc.issueDate ? (
                    <Text style={styles.metaText}>
                      Issued: {formatShortDate(doc.issueDate)}
                    </Text>
                  ) : null}
                  {doc.expiryDate ? (
                    <Text style={styles.metaText}>
                      Expires: {formatShortDate(doc.expiryDate)}
                    </Text>
                  ) : null}
                  {doc.description ? (
                    <Text style={styles.descText} numberOfLines={2}>
                      {doc.description}
                    </Text>
                  ) : null}
                </View>

                <View style={styles.docActions}>
                  <TouchableOpacity
                    style={styles.actionBtnPrimary}
                    onPress={() => handleOpenPreview(doc)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="eye-outline" size={14} color="#0056A2" />
                    <Text style={styles.actionBtnPrimaryText}>View / Share</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.actionBtnSecondary}
                    onPress={() => openEditModal(doc)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="create-outline" size={14} color="#334155" />
                    <Text style={styles.actionBtnSecondaryText}>Edit</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.actionBtnDanger,
                      isDeleting ? styles.disabledBtn : null,
                    ]}
                    onPress={() => confirmDelete(doc)}
                    disabled={isDeleting}
                    activeOpacity={0.8}
                  >
                    {isDeleting ? (
                      <ActivityIndicator size="small" color="#dc2626" />
                    ) : (
                      <Ionicons name="trash-outline" size={14} color="#dc2626" />
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* BOTTOM NAV */}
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

      {/* UPLOAD MODAL */}
      <Modal
        visible={showUploadModal}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (!uploading) setShowUploadModal(false);
        }}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Upload Vehicle Document</Text>
              <TouchableOpacity
                onPress={() => !uploading && setShowUploadModal(false)}
              >
                <Ionicons name="close" size={22} color="#64748b" />
              </TouchableOpacity>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled">
              {uploadError ? (
                <InlineNotice tone="error" message={uploadError} />
              ) : null}

              <TouchableOpacity
                style={styles.filePickerBtn}
                onPress={handlePickFile}
                disabled={uploading}
              >
                <Ionicons name="attach-outline" size={18} color="#0056A2" />
                <Text style={styles.filePickerText} numberOfLines={1}>
                  {pickedAsset
                    ? pickedAsset.fileName || 'Selected file'
                    : 'Choose PDF or Image (max 10 MB)'}
                </Text>
              </TouchableOpacity>

              <Text style={styles.fieldLabel}>CATEGORY</Text>
              <View style={styles.modalChipsWrap}>
                {DOCUMENT_TYPE_OPTIONS.map((opt) => (
                  <Pressable
                    key={opt.value}
                    style={[
                      styles.modalChip,
                      uploadType === opt.value ? styles.modalChipActive : null,
                    ]}
                    onPress={() => setUploadType(opt.value)}
                  >
                    <Text
                      style={[
                        styles.modalChipText,
                        uploadType === opt.value
                          ? styles.modalChipTextActive
                          : null,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.fieldLabel}>TITLE *</Text>
              <TextInput
                style={styles.input}
                value={uploadTitle}
                onChangeText={setUploadTitle}
                placeholder="e.g. Annual Insurance Policy 2026"
                placeholderTextColor="#94a3b8"
              />

              <DateField
                label="ISSUE DATE (OPTIONAL)"
                value={uploadIssueDate}
                onChange={setUploadIssueDate}
              />

              <DateField
                label="EXPIRY DATE (OPTIONAL)"
                value={uploadExpiryDate}
                onChange={setUploadExpiryDate}
              />

              <Text style={styles.fieldLabel}>DESCRIPTION / NOTES</Text>
              <TextInput
                style={[styles.input, { minHeight: 68, textAlignVertical: 'top' }]}
                value={uploadDescription}
                onChangeText={setUploadDescription}
                placeholder="Policy number, issuing center, or remarks"
                placeholderTextColor="#94a3b8"
                multiline
              />

              <TouchableOpacity
                style={[
                  styles.uploadCta,
                  { marginTop: 12 },
                  uploading ? styles.disabledBtn : null,
                ]}
                onPress={handleUploadSubmit}
                disabled={uploading}
              >
                {uploading ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Ionicons name="cloud-upload-outline" size={17} color="#ffffff" />
                )}
                <Text style={styles.uploadCtaText}>
                  {uploading ? 'Uploading...' : 'Upload document'}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* EDIT METADATA MODAL */}
      <Modal
        visible={Boolean(editingDoc)}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (!savingEdit) setEditingDoc(null);
        }}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Document Metadata</Text>
              <TouchableOpacity
                onPress={() => !savingEdit && setEditingDoc(null)}
              >
                <Ionicons name="close" size={22} color="#64748b" />
              </TouchableOpacity>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={styles.helperBanner}>
                Metadata updates modify title, category, dates, and notes. To
                replace the underlying file, upload a new document and delete
                the old entry.
              </Text>

              {editError ? (
                <InlineNotice tone="error" message={editError} />
              ) : null}

              <Text style={styles.fieldLabel}>CATEGORY</Text>
              <View style={styles.modalChipsWrap}>
                {DOCUMENT_TYPE_OPTIONS.map((opt) => (
                  <Pressable
                    key={opt.value}
                    style={[
                      styles.modalChip,
                      editType === opt.value ? styles.modalChipActive : null,
                    ]}
                    onPress={() => setEditType(opt.value)}
                  >
                    <Text
                      style={[
                        styles.modalChipText,
                        editType === opt.value ? styles.modalChipTextActive : null,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.fieldLabel}>TITLE *</Text>
              <TextInput
                style={styles.input}
                value={editTitle}
                onChangeText={setEditTitle}
                placeholder="Document title"
                placeholderTextColor="#94a3b8"
              />

              <DateField
                label="ISSUE DATE"
                value={editIssueDate}
                onChange={setEditIssueDate}
              />

              <DateField
                label="EXPIRY DATE"
                value={editExpiryDate}
                onChange={setEditExpiryDate}
              />

              <Text style={styles.fieldLabel}>DESCRIPTION</Text>
              <TextInput
                style={[styles.input, { minHeight: 60, textAlignVertical: 'top' }]}
                value={editDescription}
                onChangeText={setEditDescription}
                placeholder="Optional description"
                placeholderTextColor="#94a3b8"
                multiline
              />

              <Text style={styles.fieldLabel}>NOTES</Text>
              <TextInput
                style={[styles.input, { minHeight: 54, textAlignVertical: 'top' }]}
                value={editNotes}
                onChangeText={setEditNotes}
                placeholder="Optional remarks"
                placeholderTextColor="#94a3b8"
                multiline
              />

              <TouchableOpacity
                style={[
                  styles.uploadCta,
                  { marginTop: 12 },
                  savingEdit ? styles.disabledBtn : null,
                ]}
                onPress={handleSaveEdit}
                disabled={savingEdit}
              >
                {savingEdit ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Ionicons name="checkmark-circle-outline" size={17} color="#ffffff" />
                )}
                <Text style={styles.uploadCtaText}>
                  {savingEdit ? 'Saving changes...' : 'Save changes'}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <DocumentPreviewModal
        visible={Boolean(previewDoc)}
        document={previewDoc}
        onClose={() => setPreviewDoc(null)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#ffffff' },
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
  headerLogo: { width: 142, height: 36 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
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
  scrollView: { flex: 1, backgroundColor: '#f8fafc' },
  scrollContent: { padding: 16, paddingBottom: 28, gap: 12 },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingVertical: 4,
  },
  backButtonText: { fontSize: 13.5, fontWeight: '700', color: '#0056A2' },
  pageIntro: { gap: 3 },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: '#0056A2',
  },
  pageTitle: { fontSize: 23, fontWeight: '800', color: '#0f172a' },
  pageSubtitle: { fontSize: 13.5, color: '#475569' },
  uploadCta: {
    backgroundColor: '#0056A2',
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  uploadCtaText: { fontSize: 14, fontWeight: '700', color: '#ffffff' },
  chipsRow: { gap: 8, paddingVertical: 2 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  filterChipActive: { backgroundColor: '#0056A2', borderColor: '#0056A2' },
  filterChipText: { fontSize: 12.5, fontWeight: '600', color: '#475569' },
  filterChipTextActive: { color: '#ffffff', fontWeight: '700' },
  stateCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 24,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    gap: 8,
  },
  stateTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  stateSub: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 19,
  },
  docCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 10,
  },
  docTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  docTitleCol: { flex: 1, gap: 2 },
  docTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  docCategory: { fontSize: 12, fontWeight: '600', color: '#0056A2' },
  complianceBadge: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  complianceBadgeText: { fontSize: 11, fontWeight: '700' },
  metaRows: { gap: 3 },
  metaText: { fontSize: 12, color: '#64748b', fontWeight: '500' },
  descText: { fontSize: 12.5, color: '#475569', lineHeight: 18 },
  docActions: { flexDirection: 'row', gap: 8, marginTop: 2 },
  actionBtnPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 9,
    paddingVertical: 8,
  },
  actionBtnPrimaryText: { fontSize: 12.5, fontWeight: '700', color: '#0056A2' },
  actionBtnSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  actionBtnSecondaryText: { fontSize: 12.5, fontWeight: '700', color: '#334155' },
  actionBtnDanger: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 9,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  disabledBtn: { opacity: 0.6 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.5)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 18,
    maxHeight: '88%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#0f172a' },
  helperBanner: {
    fontSize: 12,
    color: '#475569',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
    lineHeight: 17,
  },
  filePickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#93c5fd',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  filePickerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#0056A2',
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    color: '#475569',
    marginTop: 10,
    marginBottom: 5,
  },
  modalChipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  modalChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
  },
  modalChipActive: { backgroundColor: '#eff6ff', borderColor: '#0056A2' },
  modalChipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  modalChipTextActive: { color: '#0056A2', fontWeight: '700' },
  input: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: '#0f172a',
  },
  bottomTabBar: {
    height: 60,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  tabLabel: { fontSize: 11, fontWeight: '600', color: '#64748b' },
  tabLabelActive: { color: '#0056A2', fontWeight: '700' },
});
