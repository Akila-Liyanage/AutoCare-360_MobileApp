import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import QRCode from 'react-native-qrcode-svg';
import { garageService } from '../services/garage.service';
import { ApiError } from '../types/api.types';
import {
  formatLkr,
  formatShortDate,
  formatVehicleRefLabel,
  GarageInvoice,
  GarageInvoicePaymentStatus,
  ServiceImportToken,
} from '../types/domain.types';
import { buildServiceImportQrPayload } from '../utils/qr';
import {
  InlineNotice,
  InlineRefreshBar,
  SkeletonCardList,
} from '../components/ui';

export interface GarageInvoiceHistoryScreenProps {
  onBackPress?: () => void;
  onNewInvoicePress?: () => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onGaragePress?: () => void;
  onVehiclesPress?: () => void;
  onJobsPress?: () => void;
  onBillingPress?: () => void;
  unreadNotificationsCount?: number;
}

export const formatInvoicePaymentStatus = (
  status?: GarageInvoicePaymentStatus | string
): { label: string; bg: string; border: string; text: string } => {
  switch (status) {
    case 'paid':
      return {
        label: 'Paid',
        bg: '#f0fdf4',
        border: '#bbf7d0',
        text: '#15803d',
      };
    case 'partially_paid':
      return {
        label: 'Partially Paid',
        bg: '#fffbeb',
        border: '#fde68a',
        text: '#b45309',
      };
    case 'cancelled':
      return {
        label: 'Cancelled',
        bg: '#fef2f2',
        border: '#fecaca',
        text: '#dc2626',
      };
    case 'unpaid':
    default:
      return {
        label: 'Unpaid',
        bg: '#f1f5f9',
        border: '#cbd5e1',
        text: '#475569',
      };
  }
};

export const GarageInvoiceHistoryScreen: React.FC<
  GarageInvoiceHistoryScreenProps
> = ({
  onBackPress,
  onNewInvoicePress,
  onNotificationsPress,
  onMenuPress,
  onGaragePress,
  onVehiclesPress,
  onJobsPress,
  onBillingPress,
  unreadNotificationsCount = 0,
}) => {
  const [invoices, setInvoices] = useState<GarageInvoice[]>([]);
  const [hasLoadedOnce, setHasLoadedOnce] = useState<boolean>(false);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeQrInvoice, setActiveQrInvoice] = useState<GarageInvoice | null>(null);
  const [activeToken, setActiveToken] = useState<ServiceImportToken | null>(null);
  const [generatingForId, setGeneratingForId] = useState<string | null>(null);
  const [tokenError, setTokenError] = useState<string | null>(null);

  const hasLoadedOnceRef = useRef<boolean>(false);
  const inFlightRef = useRef<boolean>(false);

  const loadInvoices = useCallback(async (isRefresh = false) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    if (isRefresh || hasLoadedOnceRef.current) setIsRefreshing(true);
    else setIsInitialLoading(true);
    setErrorMsg(null);
    try {
      const list = await garageService.getInvoices();
      setInvoices(list);
      hasLoadedOnceRef.current = true;
      setHasLoadedOnce(true);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Unable to load garage invoices right now.'
      );
    } finally {
      inFlightRef.current = false;
      setIsInitialLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadInvoices(false);
  }, [loadInvoices]);

  const handleGenerateQr = async (invoice: GarageInvoice) => {
    if (generatingForId) return;
    setGeneratingForId(invoice._id);
    setTokenError(null);
    try {
      const token = await garageService.createServiceImportToken(invoice._id);
      setActiveQrInvoice(invoice);
      setActiveToken(token);
    } catch (err) {
      setTokenError(
        err instanceof ApiError
          ? err.message
          : 'Unable to generate Service Import QR right now.'
      );
    } finally {
      setGeneratingForId(null);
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
            accessibilityLabel="Notifications"
          >
            <Ionicons name="notifications-outline" size={21} color="#0f172a" />
            {unreadNotificationsCount > 0 ? (
              <View style={styles.unreadBadge}>
                <Text style={styles.unreadBadgeText}>
                  {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
                </Text>
              </View>
            ) : null}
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

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => loadInvoices(true)}
            tintColor="#0056A2"
          />
        }
      >
        <TouchableOpacity style={styles.backBtn} onPress={() => onBackPress?.()}>
          <Ionicons name="chevron-back" size={18} color="#0056A2" />
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>

        <View style={styles.titleRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>GARAGE BILLING</Text>
            <Text style={styles.title}>Invoice History</Text>
            <Text style={styles.subtitle}>
              Review issued service invoices, payment &amp; import status, and generate Service Import QRs.
            </Text>
          </View>
          {onNewInvoicePress ? (
            <TouchableOpacity
              style={styles.newBtn}
              onPress={onNewInvoicePress}
              activeOpacity={0.85}
            >
              <Ionicons name="add" size={16} color="#ffffff" />
              <Text style={styles.newBtnText}>New</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {tokenError ? (
          <InlineNotice
            tone="error"
            message={tokenError}
            onDismiss={() => setTokenError(null)}
          />
        ) : null}

        {activeQrInvoice && activeToken ? (
          <View style={styles.qrCard}>
            <View style={styles.qrHeaderRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                <Ionicons name="qr-code-outline" size={18} color="#0056A2" />
                <Text style={styles.qrTitle}>
                  Service QR · {activeQrInvoice.invoiceNumber}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setActiveQrInvoice(null);
                  setActiveToken(null);
                }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close" size={18} color="#64748b" />
              </TouchableOpacity>
            </View>

            <Text style={styles.qrSub}>
              {formatVehicleRefLabel(activeQrInvoice.vehicleId)} ·{' '}
              {formatLkr(activeQrInvoice.totalAmount)}
            </Text>

            <View style={styles.qrFrame}>
              <QRCode
                value={buildServiceImportQrPayload(activeToken.token)}
                size={180}
                color="#0f172a"
                backgroundColor="#ffffff"
              />
            </View>

            <Text style={styles.qrExpiry}>
              Owner can scan with &quot;Scan Service QR&quot; · Expires{' '}
              {formatShortDate(activeToken.expiresAt)}
            </Text>

            <TouchableOpacity
              style={styles.shareBtn}
              onPress={async () => {
                const payload = buildServiceImportQrPayload(activeToken.token);
                try {
                  await Share.share({
                    message: `AutoCare 360 verified service import link for ${activeQrInvoice.invoiceNumber} (expires ${formatShortDate(
                      activeToken.expiresAt
                    )}):\n${payload}`,
                  });
                } catch {
                  // Dismissed
                }
              }}
              activeOpacity={0.85}
            >
              <Ionicons name="share-outline" size={15} color="#0056A2" />
              <Text style={styles.shareBtnText}>Share Import Link</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {isRefreshing && hasLoadedOnce ? (
          <InlineRefreshBar label="Updating invoices..." />
        ) : null}

        {errorMsg && hasLoadedOnce ? (
          <InlineNotice
            tone="error"
            message={errorMsg}
            actionLabel="Retry"
            onAction={() => loadInvoices(true)}
          />
        ) : null}

        {isInitialLoading && !hasLoadedOnce ? (
          <SkeletonCardList count={3} />
        ) : errorMsg && !hasLoadedOnce ? (
          <View style={styles.stateCard}>
            <Ionicons name="alert-circle-outline" size={28} color="#dc2626" />
            <Text style={styles.stateTitle}>Could not load invoices</Text>
            <Text style={styles.stateText}>{errorMsg}</Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => loadInvoices(false)}
            >
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : invoices.length === 0 ? (
          <View style={styles.stateCard}>
            <Ionicons name="receipt-outline" size={30} color="#94a3b8" />
            <Text style={styles.stateTitle}>No invoices issued yet</Text>
            <Text style={styles.stateText}>
              Create your first verified service invoice to issue a Service Import QR for the vehicle owner.
            </Text>
            {onNewInvoicePress ? (
              <TouchableOpacity
                style={styles.retryBtn}
                onPress={onNewInvoicePress}
              >
                <Text style={styles.retryBtnText}>Create Invoice</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {invoices.map((inv) => {
              const paymentTheme = formatInvoicePaymentStatus(inv.paymentStatus);
              const isLinked = Boolean(inv.serviceRecordId);
              const isBusy = generatingForId === inv._id;
              return (
                <View key={inv._id} style={styles.invoiceCard}>
                  <View style={styles.invTopRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.invNumber}>{inv.invoiceNumber}</Text>
                      <Text style={styles.invVehicle}>
                        {formatVehicleRefLabel(inv.vehicleId)}
                      </Text>
                    </View>
                    <Text style={styles.invTotal}>
                      {formatLkr(inv.totalAmount)}
                    </Text>
                  </View>

                  <Text style={styles.invMeta}>
                    {inv.serviceType || 'Workshop Service'} ·{' '}
                    {formatShortDate(inv.serviceDate || inv.issueDate || inv.createdAt)}
                  </Text>

                  <View style={styles.badgesRow}>
                    <View
                      style={[
                        styles.pill,
                        {
                          backgroundColor: paymentTheme.bg,
                          borderColor: paymentTheme.border,
                        },
                      ]}
                    >
                      <Text style={[styles.pillText, { color: paymentTheme.text }]}>
                        {paymentTheme.label}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.pill,
                        isLinked ? styles.pillLinked : styles.pillPendingImport,
                      ]}
                    >
                      <Ionicons
                        name={isLinked ? 'checkmark-circle' : 'time-outline'}
                        size={11}
                        color={isLinked ? '#15803d' : '#0056A2'}
                      />
                      <Text
                        style={[
                          styles.pillText,
                          { color: isLinked ? '#15803d' : '#0056A2' },
                        ]}
                      >
                        {isLinked ? 'Linked / Imported' : 'Awaiting Import'}
                      </Text>
                    </View>
                  </View>

                  <TouchableOpacity
                    style={[styles.qrActionBtn, isBusy && { opacity: 0.65 }]}
                    onPress={() => handleGenerateQr(inv)}
                    disabled={Boolean(generatingForId)}
                    activeOpacity={0.85}
                  >
                    {isBusy ? (
                      <ActivityIndicator size="small" color="#0056A2" />
                    ) : (
                      <>
                        <Ionicons name="qr-code-outline" size={15} color="#0056A2" />
                        <Text style={styles.qrActionBtnText}>
                          Generate / Regenerate Service QR
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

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
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  unreadBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: '#dc2626',
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  unreadBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#ffffff',
  },
  scrollView: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 28, gap: 12 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  backBtnText: { fontSize: 13.5, fontWeight: '700', color: '#0056A2' },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  eyebrow: { fontSize: 11, fontWeight: '700', color: '#0056A2', letterSpacing: 0.7 },
  title: { fontSize: 22, fontWeight: '800', color: '#0f172a' },
  subtitle: { fontSize: 12.5, color: '#64748b', lineHeight: 18, marginTop: 2 },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#0056A2',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 36,
    marginTop: 4,
  },
  newBtnText: { fontSize: 12.5, fontWeight: '700', color: '#ffffff' },
  qrCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#0056A2',
    padding: 14,
    gap: 8,
    alignItems: 'center',
  },
  qrHeaderRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  qrTitle: { fontSize: 14.5, fontWeight: '800', color: '#0f172a' },
  qrSub: { fontSize: 12.5, color: '#475569', textAlign: 'center' },
  qrFrame: {
    backgroundColor: '#ffffff',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  qrExpiry: { fontSize: 11.5, color: '#64748b', textAlign: 'center' },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    width: '100%',
    backgroundColor: '#ebf5ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 10,
    paddingVertical: 9,
  },
  shareBtnText: { fontSize: 12.5, fontWeight: '700', color: '#0056A2' },
  invoiceCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
    gap: 8,
  },
  invTopRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  invNumber: { fontSize: 14.5, fontWeight: '800', color: '#0f172a' },
  invVehicle: { fontSize: 12.5, color: '#0056A2', fontWeight: '600', marginTop: 2 },
  invTotal: { fontSize: 14.5, fontWeight: '800', color: '#0f172a' },
  invMeta: { fontSize: 12, color: '#64748b' },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  pillLinked: {
    backgroundColor: '#f0fdf4',
    borderColor: '#bbf7d0',
  },
  pillPendingImport: {
    backgroundColor: '#ebf5ff',
    borderColor: '#bfdbfe',
  },
  pillText: { fontSize: 11, fontWeight: '700' },
  qrActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingVertical: 9,
    marginTop: 2,
  },
  qrActionBtnText: { fontSize: 12.5, fontWeight: '700', color: '#0056A2' },
  stateCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 26,
    alignItems: 'center',
    gap: 8,
  },
  stateTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  stateText: { fontSize: 12.5, color: '#64748b', textAlign: 'center', lineHeight: 18 },
  retryBtn: {
    backgroundColor: '#0056A2',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 9,
    marginTop: 4,
  },
  retryBtnText: { fontSize: 13, fontWeight: '700', color: '#ffffff' },
  bottomTabBar: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingVertical: 8,
  },
  tabItem: { flex: 1, alignItems: 'center', gap: 3 },
  tabLabel: { fontSize: 11, fontWeight: '600', color: '#64748b' },
  tabLabelActive: { color: '#0056A2', fontWeight: '700' },
});

export default GarageInvoiceHistoryScreen;
