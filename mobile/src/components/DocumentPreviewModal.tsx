import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { File as ExpoFile, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { documentsService } from '../services/documents.service';
import { APP_CONFIG, isTrustedApiUrl } from '../constants/config';
import { sanitizeDiagnosticMessage } from '../services/apiClient';
import { storage } from '../utils/storage';
import {
  isImageFileNameOrMime,
  isPdfFileNameOrMime,
} from '../utils/media';

export interface DocumentPreviewData {
  title: string;
  documentId?: string;
  fileUrl?: string;
  mimeType?: string;
  fileName?: string;
  documentType?: string;
  date?: string;
  subtitle?: string;
  sourceLabel?: string;
  statusLabel?: string;
  isProtectedPreview?: boolean;
  isBackendMetadata?: boolean;
}

export interface DocumentPreviewModalProps {
  visible: boolean;
  onClose: () => void;
  document?: DocumentPreviewData | null;
  title?: string;
  documentId?: string;
  fileUrl?: string;
  mimeType?: string;
  fileName?: string;
  documentType?: string;
  date?: string;
  subtitle?: string;
  sourceLabel?: string;
  statusLabel?: string;
  isProtectedPreview?: boolean;
  isBackendMetadata?: boolean;
}

export const DocumentPreviewModal: React.FC<DocumentPreviewModalProps> = ({
  visible,
  onClose,
  document,
  title,
  documentId,
  fileUrl,
  mimeType,
  fileName,
  documentType,
  date,
  subtitle,
  sourceLabel,
  statusLabel,
  isProtectedPreview,
  isBackendMetadata,
}) => {
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<boolean>(false);
  const [openingNative, setOpeningNative] = useState<boolean>(false);
  const [downloadedFile, setDownloadedFile] = useState<ExpoFile | null>(null);
  const downloadedFileRef = useRef<ExpoFile | null>(null);
  const downloadSeqRef = useRef<number>(0);
  const isVisibleRef = useRef<boolean>(visible);
  const isMountedRef = useRef<boolean>(true);
  const [fileError, setFileError] = useState<string | null>(null);

  isVisibleRef.current = visible;

  const deleteTempFileSafely = (file?: ExpoFile | null) => {
    if (!file) return;
    try {
      if (file.exists) {
        file.delete();
      }
    } catch {
      // Safe best-effort cleanup for private cached document
    }
  };

  const cleanupDownloadedFile = useCallback(() => {
    downloadSeqRef.current += 1;
    const existing = downloadedFileRef.current;
    downloadedFileRef.current = null;
    deleteTempFileSafely(existing);
  }, []);

  const resolvedTitle = document?.title ?? title ?? 'Document preview';
  const resolvedDocId = document?.documentId ?? documentId;
  const resolvedFileUrl = document?.fileUrl ?? fileUrl;
  const resolvedMime = document?.mimeType ?? mimeType;
  const resolvedFileName = document?.fileName ?? fileName;
  const resolvedDocumentType = document?.documentType ?? documentType;
  const resolvedDate = document?.date ?? date;
  const resolvedSubtitle = document?.subtitle ?? subtitle;
  const resolvedSourceLabel = document?.sourceLabel ?? sourceLabel;
  const resolvedStatusLabel = document?.statusLabel ?? statusLabel;
  const resolvedProtected = Boolean(
    document?.isProtectedPreview ?? isProtectedPreview
  );
  const resolvedBackendMetadata = Boolean(
    document?.isBackendMetadata ?? isBackendMetadata
  );

  const authenticatedUrl =
    !resolvedProtected && (resolvedDocId || resolvedFileUrl)
      ? documentsService.resolveAuthenticatedFileUrl({
          documentId: resolvedDocId,
          fileUrl: resolvedFileUrl,
          fileName: resolvedFileName,
        })
      : null;

  const isImage = isImageFileNameOrMime(resolvedFileName || resolvedFileUrl, resolvedMime);
  const isPdf = isPdfFileNameOrMime(resolvedFileName || resolvedFileUrl, resolvedMime);
  const isSupportedBinary = isImage || isPdf;

  const downloadAuthenticatedFile = useCallback(async () => {
    if (!authenticatedUrl) return;
    if (!isTrustedApiUrl(authenticatedUrl, APP_CONFIG.API_BASE_URL)) {
      setFileError('Blocked document download from an untrusted external origin.');
      return;
    }
    cleanupDownloadedFile();
    const seq = ++downloadSeqRef.current;
    setDownloading(true);
    setFileError(null);
    setDownloadedFile(null);
    try {
      const tokens = await storage.getTokens();
      const accessToken = tokens?.access_token;
      if (!accessToken) {
        if (seq === downloadSeqRef.current && isMountedRef.current) {
          setFileError('Authentication required to view this private document.');
        }
        return;
      }

      const safeFileName = (
        resolvedFileName ||
        (isPdf ? 'autocare-document.pdf' : 'autocare-image.jpg')
      ).replace(/[^a-zA-Z0-9._-]/g, '_');

      const destFile = new ExpoFile(Paths.cache, `ac360_${Date.now()}_${safeFileName}`);
      const saved = await ExpoFile.downloadFileAsync(authenticatedUrl, destFile, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        idempotent: true,
      });

      // If modal closed, unmounted, logged out, or switched documents mid-download, delete immediately
      const latestTokens = await storage.getTokens();
      if (
        !isMountedRef.current ||
        !isVisibleRef.current ||
        seq !== downloadSeqRef.current ||
        latestTokens?.access_token !== accessToken
      ) {
        deleteTempFileSafely(saved);
        return;
      }

      downloadedFileRef.current = saved;
      setDownloadedFile(saved);
    } catch (err) {
      if (seq === downloadSeqRef.current && isMountedRef.current) {
        setFileError(
          `Unable to load authenticated document: ${sanitizeDiagnosticMessage(err)}`
        );
      }
    } finally {
      if (seq === downloadSeqRef.current && isMountedRef.current) {
        setDownloading(false);
      }
    }
  }, [authenticatedUrl, cleanupDownloadedFile, isPdf, resolvedFileName]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      cleanupDownloadedFile();
    };
  }, [cleanupDownloadedFile]);

  useEffect(() => {
    if (!visible) {
      cleanupDownloadedFile();
      setShareFeedback(null);
      setDownloadedFile(null);
      setFileError(null);
      setDownloading(false);
      setOpeningNative(false);
      return;
    }

    if (authenticatedUrl && isImage) {
      downloadAuthenticatedFile();
    }
  }, [visible, authenticatedUrl, isImage, downloadAuthenticatedFile, cleanupDownloadedFile]);

  const handleOpenInNativeViewer = async () => {
    if (openingNative) return;
    setOpeningNative(true);
    setFileError(null);
    const seq = downloadSeqRef.current;
    try {
      let fileToOpen = downloadedFile;
      if (!fileToOpen && authenticatedUrl) {
        if (!isTrustedApiUrl(authenticatedUrl, APP_CONFIG.API_BASE_URL)) {
          setFileError('Blocked document download from an untrusted external origin.');
          return;
        }
        const tokens = await storage.getTokens();
        const accessToken = tokens?.access_token;
        if (!accessToken) {
          setFileError('Authentication required to download this private document.');
          return;
        }
        const safeFileName = (
          resolvedFileName ||
          (isPdf ? 'autocare-document.pdf' : 'autocare-file')
        ).replace(/[^a-zA-Z0-9._-]/g, '_');
        const destFile = new ExpoFile(Paths.cache, `ac360_${Date.now()}_${safeFileName}`);
        fileToOpen = await ExpoFile.downloadFileAsync(authenticatedUrl, destFile, {
          headers: { Authorization: `Bearer ${accessToken}` },
          idempotent: true,
        });

        const latestTokens = await storage.getTokens();
        if (
          !isMountedRef.current ||
          !isVisibleRef.current ||
          seq !== downloadSeqRef.current ||
          latestTokens?.access_token !== accessToken
        ) {
          deleteTempFileSafely(fileToOpen);
          return;
        }

        deleteTempFileSafely(downloadedFileRef.current);
        downloadedFileRef.current = fileToOpen;
        setDownloadedFile(fileToOpen);
      }

      if (!fileToOpen) {
        setFileError('No downloadable backend file is attached to this entry.');
        return;
      }

      const canPreview = await ExpoFile.canPreview(fileToOpen).catch(() => false);
      if (canPreview) {
        await ExpoFile.preview(fileToOpen, {
          title: resolvedTitle,
          mimeType: resolvedMime || (isPdf ? 'application/pdf' : undefined),
        });
        return;
      }

      const sharingAvailable = await Sharing.isAvailableAsync();
      if (sharingAvailable) {
        await Sharing.shareAsync(fileToOpen.uri, {
          dialogTitle: resolvedTitle,
          mimeType: resolvedMime || (isPdf ? 'application/pdf' : undefined),
        });
      } else {
        setFileError('Native file viewer/share sheet is not available on this device.');
      }
    } catch (err) {
      setFileError(
        err instanceof Error
          ? err.message
          : 'Unable to open document in native viewer.'
      );
    } finally {
      setOpeningNative(false);
    }
  };

  const metadataRows: Array<{ label: string; value: string }> = [
    ...(resolvedDocumentType
      ? [{ label: 'Document type', value: resolvedDocumentType }]
      : []),
    ...(resolvedFileName
      ? [{ label: 'File name', value: resolvedFileName }]
      : []),
    ...(resolvedDate ? [{ label: 'Date', value: resolvedDate }] : []),
    ...(resolvedSourceLabel
      ? [{ label: 'Source', value: resolvedSourceLabel }]
      : []),
    ...(resolvedStatusLabel
      ? [{ label: 'Status', value: resolvedStatusLabel }]
      : []),
  ];

  const handleShareSummary = async () => {
    const lines: string[] = [
      `Document: ${resolvedTitle}`,
      ...(resolvedDocumentType ? [`Type: ${resolvedDocumentType}`] : []),
      ...(resolvedFileName ? [`File: ${resolvedFileName}`] : []),
      ...(resolvedDate ? [`Date: ${resolvedDate}`] : []),
      ...(resolvedSubtitle ? [`Reference: ${resolvedSubtitle}`] : []),
      ...(resolvedSourceLabel ? [`Source: ${resolvedSourceLabel}`] : []),
      ...(resolvedStatusLabel ? [`Status: ${resolvedStatusLabel}`] : []),
    ];

    try {
      await Share.share({
        title: resolvedTitle,
        message: lines.join('\n'),
      });
      setShareFeedback(null);
    } catch {
      setShareFeedback(
        'Summary sharing is unavailable on this device right now.'
      );
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.overlayRoot}>
        <Pressable
          style={styles.backdrop}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close document preview"
        />

        <SafeAreaView style={styles.safeAreaWrap} pointerEvents="box-none">
          <View style={styles.panel} accessibilityViewIsModal>
            {/* HEADER */}
            <View style={styles.headerRow}>
              <View style={styles.headerIdentity}>
                <View
                  style={[
                    styles.headerIconBox,
                    resolvedProtected ? styles.headerIconBoxProtected : null,
                  ]}
                >
                  <Ionicons
                    name={
                      resolvedProtected
                        ? 'shield-checkmark-outline'
                        : isPdf
                        ? 'document-text-outline'
                        : 'image-outline'
                    }
                    size={20}
                    color={resolvedProtected ? '#15803d' : '#0056A2'}
                  />
                </View>

                <View style={styles.headerTextCol}>
                  <Text style={styles.titleText} numberOfLines={2}>
                    {resolvedTitle}
                  </Text>
                  {resolvedSubtitle ? (
                    <Text style={styles.subtitleText} numberOfLines={2}>
                      {resolvedSubtitle}
                    </Text>
                  ) : null}
                </View>
              </View>

              <TouchableOpacity
                style={styles.closeIconButton}
                onPress={onClose}
                activeOpacity={0.75}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Close document preview"
              >
                <Ionicons name="close" size={20} color="#0f172a" />
              </TouchableOpacity>
            </View>

            {/* STATUS BADGES */}
            <View style={styles.badgesRow}>
              <View style={styles.readOnlyBadge}>
                <Ionicons name="lock-closed-outline" size={12} color="#475569" />
                <Text style={styles.readOnlyBadgeText}>
                  {authenticatedUrl ? 'Authenticated file' : 'Read-only preview'}
                </Text>
              </View>

              {resolvedStatusLabel ? (
                <View style={styles.statusBadge}>
                  <Ionicons
                    name="information-circle-outline"
                    size={12}
                    color="#0056A2"
                  />
                  <Text style={styles.statusBadgeText}>
                    {resolvedStatusLabel}
                  </Text>
                </View>
              ) : null}

              {resolvedProtected ? (
                <View style={styles.protectedBadge}>
                  <Ionicons name="lock-closed" size={11} color="#15803d" />
                  <Text style={styles.protectedBadgeText}>
                    Protected preview
                  </Text>
                </View>
              ) : null}
            </View>

            <View style={styles.divider} />

            {/* SCROLLABLE CONTENT */}
            <ScrollView
              style={styles.scrollArea}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              bounces={false}
            >
              {/* REAL AUTHENTICATED DOCUMENT VIEW AREA */}
              {authenticatedUrl ? (
                downloading ? (
                  <View style={styles.previewFrame}>
                    <ActivityIndicator size="large" color="#0056A2" />
                    <Text style={styles.previewUnavailableText}>
                      Loading authenticated document securely...
                    </Text>
                  </View>
                ) : fileError ? (
                  <View style={styles.previewFrame}>
                    <Ionicons name="alert-circle-outline" size={30} color="#dc2626" />
                    <Text style={[styles.previewUnavailableText, { color: '#b91c1c' }]}>
                      {fileError}
                    </Text>
                    <TouchableOpacity
                      style={styles.retryInlineBtn}
                      onPress={downloadAuthenticatedFile}
                    >
                      <Text style={styles.retryInlineBtnText}>Retry</Text>
                    </TouchableOpacity>
                  </View>
                ) : isImage && downloadedFile ? (
                  <View style={styles.imagePreviewBox}>
                    <Image
                      source={{ uri: downloadedFile.uri }}
                      style={styles.previewImage}
                      resizeMode="contain"
                    />
                  </View>
                ) : isPdf ? (
                  <View style={styles.previewFrame}>
                    <View style={styles.previewDocIconCircle}>
                      <Ionicons name="document-text" size={28} color="#0056A2" />
                    </View>
                    <Text style={styles.previewFileName}>
                      {resolvedFileName || resolvedTitle}
                    </Text>
                    <Text style={styles.previewUnavailableText}>
                      PDF documents download securely to encrypted app cache and
                      open with your device&apos;s native PDF viewer.
                    </Text>
                    <TouchableOpacity
                      style={styles.openNativeBtn}
                      disabled={openingNative}
                      onPress={handleOpenInNativeViewer}
                    >
                      {openingNative ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                      ) : (
                        <>
                          <Ionicons name="open-outline" size={16} color="#ffffff" />
                          <Text style={styles.openNativeBtnText}>
                            Open PDF in Native Viewer
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                ) : !isSupportedBinary ? (
                  <View style={styles.previewFrame}>
                    <Ionicons name="document-outline" size={28} color="#64748b" />
                    <Text style={styles.previewFileName}>
                      {resolvedFileName || resolvedTitle}
                    </Text>
                    <Text style={styles.previewUnavailableText}>
                      Unsupported inline file type. Download and open with a compatible app.
                    </Text>
                    <TouchableOpacity
                      style={styles.openNativeBtn}
                      disabled={openingNative}
                      onPress={handleOpenInNativeViewer}
                    >
                      {openingNative ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                      ) : (
                        <>
                          <Ionicons name="download-outline" size={16} color="#ffffff" />
                          <Text style={styles.openNativeBtnText}>
                            Download &amp; Open
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                ) : null
              ) : (
                <View style={styles.previewFrame}>
                  <View style={styles.previewDocIconCircle}>
                    <Ionicons name="document-outline" size={28} color="#0056A2" />
                  </View>
                  <Text style={styles.previewFileName}>
                    {resolvedFileName || resolvedTitle}
                  </Text>
                  <Text style={styles.previewUnavailableText}>
                    {resolvedBackendMetadata
                      ? 'Metadata entry only — no binary file is attached to this record.'
                      : 'Local preview metadata only.'}
                  </Text>
                </View>
              )}

              {/* METADATA ROWS */}
              {metadataRows.length > 0 ? (
                <View style={styles.metadataCard}>
                  <Text style={styles.metadataSectionTitle}>
                    Document details
                  </Text>
                  <View style={styles.metadataList}>
                    {metadataRows.map((row, idx) => (
                      <View key={row.label}>
                        <View style={styles.metadataRow}>
                          <Text style={styles.metadataLabel}>{row.label}</Text>
                          <Text style={styles.metadataValue}>{row.value}</Text>
                        </View>
                        {idx < metadataRows.length - 1 ? (
                          <View style={styles.metadataDivider} />
                        ) : null}
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}

              {shareFeedback ? (
                <View style={styles.shareFeedbackBox}>
                  <Text style={styles.shareFeedbackText}>{shareFeedback}</Text>
                </View>
              ) : null}
            </ScrollView>

            <View style={styles.divider} />

            {/* FOOTER ACTIONS */}
            <View style={styles.footerActions}>
              {authenticatedUrl && downloadedFile && isImage ? (
                <TouchableOpacity
                  style={styles.secondaryButton}
                  disabled={openingNative}
                  onPress={handleOpenInNativeViewer}
                  activeOpacity={0.8}
                >
                  <Ionicons name="open-outline" size={16} color="#0056A2" />
                  <Text style={styles.secondaryButtonText}>
                    {openingNative ? 'Opening...' : 'Open / Share File'}
                  </Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.secondaryButton}
                  onPress={handleShareSummary}
                  activeOpacity={0.8}
                >
                  <Ionicons name="share-outline" size={16} color="#0056A2" />
                  <Text style={styles.secondaryButtonText}>
                    Share document summary
                  </Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={styles.primaryButton}
                onPress={onClose}
                activeOpacity={0.85}
              >
                <Text style={styles.primaryButtonText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlayRoot: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 20,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
  },
  safeAreaWrap: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '90%',
    justifyContent: 'center',
  },
  panel: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    maxHeight: '100%',
    overflow: 'hidden',
    elevation: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 10,
  },
  headerIdentity: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
  },
  headerIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#ebf5ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerIconBoxProtected: {
    backgroundColor: '#f0fdf4',
    borderColor: '#bbf7d0',
  },
  headerTextCol: { flex: 1, gap: 2 },
  titleText: { fontSize: 16.5, fontWeight: '800', color: '#0f172a', lineHeight: 22 },
  subtitleText: { fontSize: 12.5, fontWeight: '500', color: '#64748b', lineHeight: 17 },
  closeIconButton: {
    width: 44,
    height: 44,
    borderRadius: 11,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  readOnlyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  readOnlyBadgeText: { fontSize: 11, fontWeight: '700', color: '#475569' },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ebf5ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  statusBadgeText: { fontSize: 11, fontWeight: '700', color: '#0056A2' },
  protectedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  protectedBadgeText: { fontSize: 11, fontWeight: '700', color: '#15803d' },
  divider: { height: 1, backgroundColor: '#e2e8f0' },
  scrollArea: { flexGrow: 0 },
  scrollContent: { padding: 16, gap: 12 },
  previewFrame: {
    backgroundColor: '#f8fafc',
    borderWidth: 1.2,
    borderStyle: 'dashed',
    borderColor: '#cbd5e1',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  imagePreviewBox: {
    backgroundColor: '#0f172a',
    borderRadius: 14,
    overflow: 'hidden',
    height: 240,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewImage: { width: '100%', height: '100%' },
  previewDocIconCircle: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#dbeafe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewFileName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0f172a',
    textAlign: 'center',
  },
  previewUnavailableText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 17,
  },
  openNativeBtn: {
    marginTop: 6,
    backgroundColor: '#0056A2',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  openNativeBtnText: { color: '#ffffff', fontSize: 13, fontWeight: '700' },
  retryInlineBtn: {
    marginTop: 4,
    backgroundColor: '#eff6ff',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  retryInlineBtnText: { color: '#0056A2', fontSize: 12.5, fontWeight: '700' },
  metadataCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  metadataSectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: '#64748b',
    marginBottom: 8,
  },
  metadataList: { gap: 0 },
  metadataRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 8,
  },
  metadataLabel: { fontSize: 12.5, fontWeight: '600', color: '#64748b', minWidth: 96 },
  metadataValue: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0f172a',
    textAlign: 'right',
  },
  metadataDivider: { height: 1, backgroundColor: '#f1f5f9' },
  shareFeedbackBox: {
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fde68a',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  shareFeedbackText: { fontSize: 12, fontWeight: '600', color: '#92400e' },
  footerActions: { paddingHorizontal: 16, paddingVertical: 14, gap: 9 },
  secondaryButton: {
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 14,
  },
  secondaryButtonText: { fontSize: 13.5, fontWeight: '700', color: '#0056A2' },
  primaryButton: {
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: '#0056A2',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryButtonText: { fontSize: 14, fontWeight: '700', color: '#ffffff' },
});
