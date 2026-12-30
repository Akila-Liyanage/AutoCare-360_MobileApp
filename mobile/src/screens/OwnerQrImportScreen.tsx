import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { serviceImportService } from '../services/serviceImport.service';
import { ApiError } from '../types/api.types';
import {
  formatLkr,
  formatShortDate,
  ServiceImportConfirmResult,
  ServiceImportPreview,
} from '../types/domain.types';
import { parseServiceImportQrPayload } from '../utils/qr';

export interface OwnerQrImportScreenProps {
  onBackPress?: () => void;
  onImportSuccess?: (result: ServiceImportConfirmResult) => void;
  onViewHistoryPress?: () => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onHomePress?: () => void;
  onVehiclesPress?: () => void;
  onRecordsPress?: () => void;
  onProfilePress?: () => void;
}

type ImportStage = 'scan' | 'loadingPreview' | 'preview' | 'success';

export const OwnerQrImportScreen: React.FC<OwnerQrImportScreenProps> = ({
  onBackPress,
  onImportSuccess,
  onViewHistoryPress,
  onNotificationsPress,
  onMenuPress,
  onHomePress,
  onVehiclesPress,
  onRecordsPress,
  onProfilePress,
}) => {
  const [permission, requestPermission] = useCameraPermissions();
  const [stage, setStage] = useState<ImportStage>('scan');
  const [activeToken, setActiveToken] = useState<string | null>(null);
  const [preview, setPreview] = useState<ServiceImportPreview | null>(null);
  const [confirmResult, setConfirmResult] =
    useState<ServiceImportConfirmResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<boolean>(false);
  const [manualInput, setManualInput] = useState<string>('');
  const [showManualEntry, setShowManualEntry] = useState<boolean>(false);

  // Ref-based lock prevents duplicate camera events from firing concurrently
  const scanLockRef = useRef<boolean>(false);
  const unlockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [scanPaused, setScanPaused] = useState<boolean>(false);

  const clearUnlockTimer = useCallback(() => {
    if (unlockTimerRef.current) {
      clearTimeout(unlockTimerRef.current);
      unlockTimerRef.current = null;
    }
  }, []);

  const scheduleScanUnlock = useCallback(
    (delayMs = 1400) => {
      clearUnlockTimer();
      unlockTimerRef.current = setTimeout(() => {
        scanLockRef.current = false;
        setScanPaused(false);
        unlockTimerRef.current = null;
      }, delayMs);
    },
    [clearUnlockTimer]
  );

  useEffect(() => {
    return () => clearUnlockTimer();
  }, [clearUnlockTimer]);

  const mapImportError = (err: unknown, fallback: string): string => {
    if (err instanceof ApiError) {
      if (err.status === 400 || err.status === 404) {
        return 'Invalid AutoCare 360 service import QR code.';
      }
      if (err.status === 409) {
        return 'This service record has already been imported.';
      }
      if (err.status === 410) {
        return 'This service import link has expired or been revoked.';
      }
      if (err.status === 403) {
        if (/garage.*(not|active|verified)/i.test(err.message || '')) {
          return 'The issuing garage is not currently verified and active.';
        }
        return 'This service record is not available for this account.';
      }
      return err.message || fallback;
    }
    return fallback;
  };

  const fetchPreviewForRawQr = useCallback(
    async (rawData: string) => {
      const parsed = parseServiceImportQrPayload(rawData);
      if (!parsed.valid) {
        setErrorMsg(parsed.reason);
        setStage('scan');
        scheduleScanUnlock(1200);
        return;
      }

      clearUnlockTimer();
      setErrorMsg(null);
      setActiveToken(parsed.token);
      setStage('loadingPreview');

      try {
        const data = await serviceImportService.previewServiceImport(parsed.token);
        setPreview(data);
        setStage('preview');
      } catch (err) {
        setErrorMsg(
          mapImportError(
            err,
            'Unable to load service bill preview. Please rescan and try again.'
          )
        );
        setActiveToken(null);
        setPreview(null);
        setStage('scan');
        scheduleScanUnlock(1200);
      }
    },
    [clearUnlockTimer, scheduleScanUnlock]
  );

  const handleBarcodeScanned = useCallback(
    ({ data }: { data: string }) => {
      if (scanLockRef.current || stage !== 'scan') return;
      scanLockRef.current = true;
      setScanPaused(true);
      fetchPreviewForRawQr(data);
    },
    [fetchPreviewForRawQr, stage]
  );

  const handleRescan = () => {
    clearUnlockTimer();
    scanLockRef.current = false;
    setScanPaused(false);
    setErrorMsg(null);
    setActiveToken(null);
    setPreview(null);
    setConfirmResult(null);
    setStage('scan');
  };

  const handleManualSubmit = () => {
    const trimmed = manualInput.trim();
    if (!trimmed) {
      setErrorMsg('Invalid AutoCare 360 service import QR code.');
      return;
    }
    clearUnlockTimer();
    scanLockRef.current = true;
    setScanPaused(true);
    fetchPreviewForRawQr(trimmed);
  };

  const handleConfirmImport = async () => {
    if (!activeToken || confirming) return;
    setConfirming(true);
    setErrorMsg(null);
    try {
      const result = await serviceImportService.confirmServiceImport(activeToken);
      setConfirmResult(result);
      setActiveToken(null);
      setStage('success');
      onImportSuccess?.(result);
    } catch (err) {
      setErrorMsg(
        mapImportError(
          err,
          'Unable to confirm service import right now. Please try again.'
        )
      );
    } finally {
      setConfirming(false);
    }
  };

  const renderCameraSection = () => {
    if (!permission) {
      return (
        <View style={styles.permissionCard}>
          <ActivityIndicator size="small" color="#0056A2" />
          <Text style={styles.permissionText}>Checking camera permission...</Text>
        </View>
      );
    }

    if (!permission.granted) {
      const canAskAgain = permission.canAskAgain !== false;
      return (
        <View style={styles.permissionCard}>
          <View style={styles.permissionIconBox}>
            <Ionicons name="camera-outline" size={28} color="#0056A2" />
          </View>
          <Text style={styles.permissionTitle}>Camera Access Needed</Text>
          <Text style={styles.permissionText}>
            Allow camera access to scan verified AutoCare 360 service bill QR
            codes issued by your garage.
          </Text>
          {canAskAgain ? (
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={requestPermission}
              activeOpacity={0.85}
            >
              <Ionicons name="camera" size={16} color="#ffffff" />
              <Text style={styles.primaryBtnText}>Allow Camera Access</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => Linking.openSettings()}
              activeOpacity={0.85}
            >
              <Ionicons name="settings-outline" size={16} color="#ffffff" />
              <Text style={styles.primaryBtnText}>Open Device Settings</Text>
            </TouchableOpacity>
          )}
        </View>
      );
    }

    return (
      <View style={styles.cameraWrapper}>
        <CameraView
          style={styles.cameraView}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={scanPaused ? undefined : handleBarcodeScanned}
        />
        <View style={styles.scannerOverlay} pointerEvents="none">
          <View style={styles.scannerFrame} />
          <Text style={styles.scannerHint}>
            Align the garage service bill QR inside the frame
          </Text>
        </View>
      </View>
    );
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
          <TouchableOpacity
            style={styles.headerIconButton}
            onPress={() => onNotificationsPress?.()}
            accessibilityLabel="Notifications"
          >
            <Ionicons name="notifications-outline" size={21} color="#0f172a" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.headerIconButton}
            onPress={() => onMenuPress?.()}
            accessibilityLabel="Menu"
          >
            <Ionicons name="menu-outline" size={24} color="#0f172a" />
          </TouchableOpacity>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => onBackPress?.()}
          activeOpacity={0.7}
        >
          <Ionicons name="chevron-back" size={18} color="#0056A2" />
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>

        <View style={styles.pageIntro}>
          <Text style={styles.eyebrow}>VERIFIED SERVICE IMPORT</Text>
          <Text style={styles.pageTitle}>Scan Service QR</Text>
          <Text style={styles.pageSubtitle}>
            Scan a verified garage invoice QR to review and import the service
            record into your vehicle passport.
          </Text>
        </View>

        {errorMsg ? (
          <View style={styles.errorBanner} accessibilityLiveRegion="polite">
            <Ionicons name="alert-circle-outline" size={18} color="#dc2626" />
            <Text style={styles.errorBannerText}>{errorMsg}</Text>
            <TouchableOpacity onPress={handleRescan}>
              <Text style={styles.retryLink}>Rescan</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* STAGE 1: SCAN */}
        {stage === 'scan' ? (
          <>
            {renderCameraSection()}

            <View style={styles.card}>
              <TouchableOpacity
                style={styles.manualToggleRow}
                onPress={() => setShowManualEntry((v) => !v)}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Ionicons name="keypad-outline" size={17} color="#0056A2" />
                  <Text style={styles.manualToggleText}>
                    Or enter service-import token manually
                  </Text>
                </View>
                <Ionicons
                  name={showManualEntry ? 'chevron-up' : 'chevron-down'}
                  size={17}
                  color="#64748b"
                />
              </TouchableOpacity>

              {showManualEntry ? (
                <View style={{ marginTop: 10, gap: 8 }}>
                  <TextInput
                    style={styles.tokenInput}
                    value={manualInput}
                    onChangeText={setManualInput}
                    placeholder="Paste autocare360://service-import/... or 64-char token"
                    placeholderTextColor="#94a3b8"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <TouchableOpacity
                    style={styles.secondaryBtn}
                    onPress={handleManualSubmit}
                  >
                    <Text style={styles.secondaryBtnText}>Preview Service Bill</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
          </>
        ) : null}

        {/* STAGE 2: LOADING PREVIEW */}
        {stage === 'loadingPreview' ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color="#0056A2" />
            <Text style={styles.stateTitle}>Verifying Service QR...</Text>
            <Text style={styles.stateText}>
              Checking token validity and vehicle ownership with AutoCare 360.
            </Text>
          </View>
        ) : null}

        {/* STAGE 3: EXPLICIT OWNER PREVIEW & CONFIRM */}
        {stage === 'preview' && preview ? (
          <View style={styles.card}>
            <View style={styles.previewHeader}>
              <View style={styles.verifiedBadge}>
                <Ionicons name="shield-checkmark" size={14} color="#15803d" />
                <Text style={styles.verifiedBadgeText}>
                  {preview.garage.verified
                    ? 'Verified Garage Bill'
                    : 'Garage Service Bill'}
                </Text>
              </View>
              <Text style={styles.previewInvoiceNo}>
                {preview.invoice.invoiceNumber}
              </Text>
            </View>

            <View style={styles.divider} />

            <View style={styles.row}>
              <Text style={styles.rowLabel}>Vehicle</Text>
              <Text style={styles.rowValue}>
                {preview.vehicle.manufacturer} {preview.vehicle.model} (
                {preview.vehicle.registrationNumber})
              </Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.rowLabel}>Workshop</Text>
              <Text style={styles.rowValue}>{preview.garage.name}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.rowLabel}>Service Type</Text>
              <Text style={styles.rowValue}>{preview.invoice.serviceType}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.rowLabel}>Service Date</Text>
              <Text style={styles.rowValue}>
                {formatShortDate(preview.invoice.serviceDate)}
              </Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.rowLabel}>Odometer</Text>
              <Text style={styles.rowValue}>
                {(preview.invoice.mileage || 0).toLocaleString()} km
              </Text>
            </View>
            {preview.invoice.technicianName ? (
              <View style={styles.row}>
                <Text style={styles.rowLabel}>Technician</Text>
                <Text style={styles.rowValue}>
                  {preview.invoice.technicianName}
                </Text>
              </View>
            ) : null}

            <View style={styles.workBox}>
              <Text style={styles.workLabel}>Work Performed</Text>
              <Text style={styles.workText}>
                {preview.invoice.workPerformed}
              </Text>
              {preview.invoice.partsReplaced.length > 0 ? (
                <Text style={styles.partsText}>
                  Parts: {preview.invoice.partsReplaced.join(', ')}
                </Text>
              ) : null}
            </View>

            {/* Full Backend Cost Breakdown */}
            <View style={styles.costBreakdownCard}>
              <Text style={styles.workLabel}>Cost Breakdown</Text>
              {typeof preview.invoice.labourCost === 'number' ? (
                <View style={styles.row}>
                  <Text style={styles.rowLabel}>Labour</Text>
                  <Text style={styles.rowValue}>
                    {formatLkr(preview.invoice.labourCost)}
                  </Text>
                </View>
              ) : null}
              {typeof preview.invoice.partsCost === 'number' ? (
                <View style={styles.row}>
                  <Text style={styles.rowLabel}>Parts</Text>
                  <Text style={styles.rowValue}>
                    {formatLkr(preview.invoice.partsCost)}
                  </Text>
                </View>
              ) : null}
              {typeof preview.invoice.taxAmount === 'number' &&
              preview.invoice.taxAmount > 0 ? (
                <View style={styles.row}>
                  <Text style={styles.rowLabel}>Tax</Text>
                  <Text style={styles.rowValue}>
                    {formatLkr(preview.invoice.taxAmount)}
                  </Text>
                </View>
              ) : null}
              {typeof preview.invoice.discountAmount === 'number' &&
              preview.invoice.discountAmount > 0 ? (
                <View style={styles.row}>
                  <Text style={styles.rowLabel}>Discount</Text>
                  <Text style={[styles.rowValue, { color: '#15803d' }]}>
                    - {formatLkr(preview.invoice.discountAmount)}
                  </Text>
                </View>
              ) : null}
            </View>

            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total Billed</Text>
              <Text style={styles.totalValue}>
                {formatLkr(preview.invoice.totalAmount)}
              </Text>
            </View>

            <View
              style={[
                styles.recordLinkBanner,
                preview.invoice.existingServiceRecord
                  ? styles.recordLinkBannerExisting
                  : styles.recordLinkBannerNew,
              ]}
            >
              <Ionicons
                name={
                  preview.invoice.existingServiceRecord
                    ? 'link-outline'
                    : 'add-circle-outline'
                }
                size={16}
                color={preview.invoice.existingServiceRecord ? '#0056A2' : '#15803d'}
              />
              <Text
                style={[
                  styles.recordLinkBannerText,
                  {
                    color: preview.invoice.existingServiceRecord
                      ? '#004684'
                      : '#166534',
                  },
                ]}
              >
                {preview.invoice.existingServiceRecord
                  ? 'Existing verified service record will be linked to this invoice.'
                  : 'A new verified service record will be created.'}
              </Text>
            </View>

            <Text style={styles.confirmNotice}>
              Review carefully before confirming. Confirming imports this record
              into your verified vehicle service history.
            </Text>

            <TouchableOpacity
              style={[styles.primaryBtn, confirming && styles.disabledBtn]}
              disabled={confirming}
              onPress={handleConfirmImport}
              activeOpacity={0.85}
            >
              {confirming ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <>
                  <Ionicons
                    name="checkmark-circle-outline"
                    size={18}
                    color="#ffffff"
                  />
                  <Text style={styles.primaryBtnText}>
                    Confirm &amp; Import Service Record
                  </Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.secondaryBtn, { marginTop: 8 }]}
              disabled={confirming}
              onPress={handleRescan}
            >
              <Text style={styles.secondaryBtnText}>Cancel &amp; Scan Another</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* STAGE 4: SUCCESS */}
        {stage === 'success' && confirmResult ? (
          <View style={styles.successCard}>
            <View style={styles.successIconCircle}>
              <Ionicons name="checkmark-circle" size={40} color="#50B748" />
            </View>
            <Text style={styles.successTitle}>
              {confirmResult.alreadyLinked
                ? 'Service Record Verified & Linked'
                : 'Service Record Imported'}
            </Text>
            <Text style={styles.successBody}>
              {confirmResult.serviceRecord.serviceType} (
              {(confirmResult.serviceRecord.mileage || 0).toLocaleString()} km) is
              now in your verified vehicle maintenance history.
            </Text>

            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => onViewHistoryPress?.()}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryBtnText}>View Maintenance History</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.secondaryBtn, { marginTop: 8 }]}
              onPress={handleRescan}
            >
              <Text style={styles.secondaryBtnText}>Scan Another QR</Text>
            </TouchableOpacity>
          </View>
        ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* OWNER BOTTOM NAV */}
      <View style={styles.bottomTabBar}>
        <TouchableOpacity style={styles.tabItem} onPress={() => onHomePress?.()}>
          <Ionicons name="home-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Home</Text>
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
          onPress={() => onRecordsPress?.()}
        >
          <Ionicons name="document-text" size={20} color="#0056A2" />
          <Text style={[styles.tabLabel, styles.tabLabelActive]}>Records</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onProfilePress?.()}
        >
          <Ionicons name="person-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Profile</Text>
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
    width: 44,
    height: 44,
    borderRadius: 11,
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
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 12,
    padding: 12,
  },
  errorBannerText: { flex: 1, fontSize: 12.5, color: '#b91c1c', fontWeight: '600' },
  retryLink: { fontSize: 12.5, fontWeight: '800', color: '#0056A2' },
  cameraWrapper: {
    height: 310,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#0f172a',
    position: 'relative',
  },
  cameraView: { flex: 1 },
  scannerOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.28)',
    gap: 14,
  },
  scannerFrame: {
    width: 210,
    height: 210,
    borderRadius: 16,
    borderWidth: 2.5,
    borderColor: '#00B4EB',
    backgroundColor: 'transparent',
  },
  scannerHint: {
    color: '#ffffff',
    fontSize: 12.5,
    fontWeight: '700',
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  permissionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 22,
    alignItems: 'center',
    gap: 10,
  },
  permissionIconBox: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  permissionTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  permissionText: {
    fontSize: 13,
    color: '#475569',
    textAlign: 'center',
    lineHeight: 19,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 15,
  },
  manualToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  manualToggleText: { fontSize: 13, fontWeight: '700', color: '#0056A2' },
  tokenInput: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 10,
    fontSize: 13,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
  },
  stateCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 28,
    alignItems: 'center',
    gap: 10,
  },
  stateTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  stateText: { fontSize: 13, color: '#64748b', textAlign: 'center' },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  verifiedBadgeText: { fontSize: 11.5, fontWeight: '700', color: '#15803d' },
  previewInvoiceNo: { fontSize: 13.5, fontWeight: '800', color: '#0f172a' },
  divider: { height: 1, backgroundColor: '#e2e8f0', marginVertical: 12 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 5,
  },
  rowLabel: { fontSize: 12.5, color: '#64748b' },
  rowValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
    flexShrink: 1,
    textAlign: 'right',
  },
  workBox: {
    marginTop: 10,
    backgroundColor: '#f8fafc',
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 11,
    gap: 4,
  },
  workLabel: { fontSize: 11.5, fontWeight: '700', color: '#475569' },
  workText: { fontSize: 13, color: '#0f172a', lineHeight: 19 },
  partsText: { fontSize: 12, color: '#0056A2', fontWeight: '600', marginTop: 2 },
  costBreakdownCard: {
    marginTop: 10,
    backgroundColor: '#f8fafc',
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 11,
    gap: 2,
  },
  recordLinkBanner: {
    marginTop: 10,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  recordLinkBannerExisting: {
    backgroundColor: '#ebf5ff',
    borderColor: '#bfdbfe',
  },
  recordLinkBannerNew: {
    backgroundColor: '#f0fdf4',
    borderColor: '#bbf7d0',
  },
  recordLinkBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  totalRow: {
    marginTop: 12,
    backgroundColor: '#eff6ff',
    borderRadius: 11,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: { fontSize: 13.5, fontWeight: '800', color: '#0f172a' },
  totalValue: { fontSize: 16.5, fontWeight: '800', color: '#0056A2' },
  confirmNotice: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 17,
    marginTop: 10,
    marginBottom: 12,
  },
  primaryBtn: {
    width: '100%',
    backgroundColor: '#0056A2',
    borderRadius: 12,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 14,
  },
  primaryBtnText: { color: '#ffffff', fontSize: 14, fontWeight: '700' },
  secondaryBtn: {
    width: '100%',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#0056A2',
    borderRadius: 12,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  secondaryBtnText: { color: '#0056A2', fontSize: 13.5, fontWeight: '700' },
  disabledBtn: { opacity: 0.6 },
  successCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#bbf7d0',
    padding: 22,
    alignItems: 'center',
    gap: 10,
  },
  successIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#f0fdf4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTitle: { fontSize: 18, fontWeight: '800', color: '#15803d' },
  successBody: {
    fontSize: 13.5,
    color: '#334155',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 4,
  },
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

export default OwnerQrImportScreen;
