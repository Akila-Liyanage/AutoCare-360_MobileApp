import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { garageService } from '../services/garage.service';
import { ApiError } from '../types/api.types';
import {
  formatLkr,
  formatShortDate,
  GarageDashboardStats,
  GarageDocumentSummary,
  GarageRecentEntry,
} from '../types/domain.types';
import {
  DocumentPreviewData,
  DocumentPreviewModal,
} from '../components/DocumentPreviewModal';
import {
  getResponsiveColumns,
  InlineNotice,
  InlineRefreshBar,
  NotificationBellButton,
  SkeletonCardList,
} from '../components/ui';

export type GarageTab = 'garage' | 'vehicles' | 'jobs' | 'billing';

export interface GarageOverviewScreenProps {
  unreadNotificationsCount?: number;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onViewProfilePress?: () => void;
  onAddServiceEntryPress?: () => void;
  onReviewScanPress?: () => void;
  onViewServiceRecordPress?: (entryId: string, entry?: GarageRecentEntry) => void;
  onVehicleRecordsPress?: () => void;
  onQuotationPress?: () => void;
  onInvoicePress?: () => void;
  onInvoiceHistoryPress?: () => void;
  onExpensesPress?: () => void;
  onDocumentsPress?: () => void;
  onSharingPress?: () => void;
  onAuditLogsPress?: () => void;
  onGaragePress?: () => void;
  onVehiclesPress?: () => void;
  onJobsPress?: () => void;
  onBillingPress?: () => void;
}

export const GarageOverviewScreen: React.FC<GarageOverviewScreenProps> = ({
  unreadNotificationsCount = 0,
  onNotificationsPress,
  onMenuPress,
  onViewProfilePress,
  onAddServiceEntryPress,
  onReviewScanPress,
  onViewServiceRecordPress,
  onVehicleRecordsPress,
  onQuotationPress,
  onInvoicePress,
  onInvoiceHistoryPress,
  onExpensesPress,
  onDocumentsPress,
  onSharingPress,
  onAuditLogsPress,
  onGaragePress,
  onVehiclesPress,
  onJobsPress,
  onBillingPress,
}) => {
  const { width: windowWidth } = useWindowDimensions();
  const isCompactWidth = getResponsiveColumns(windowWidth, 2) === 1;
  const [stats, setStats] = useState<GarageDashboardStats | null>(null);
  const [documents, setDocuments] = useState<GarageDocumentSummary[]>([]);
  const [hasLoadedOnce, setHasLoadedOnce] = useState<boolean>(false);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<DocumentPreviewData | null>(null);
  const hasLoadedOnceRef = useRef<boolean>(false);
  const inFlightRef = useRef<boolean>(false);

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    if (isRefresh || hasLoadedOnceRef.current) setIsRefreshing(true);
    else setIsInitialLoading(true);
    setErrorMsg(null);
    try {
      const [dashRes, docsRes] = await Promise.allSettled([
        garageService.getDashboardStats(),
        garageService.getDocuments(),
      ]);

      if (dashRes.status === 'fulfilled') {
        setStats(dashRes.value);
        hasLoadedOnceRef.current = true;
        setHasLoadedOnce(true);
      } else {
        const err = dashRes.reason;
        setErrorMsg(
          err instanceof ApiError
            ? err.message
            : 'Unable to load garage dashboard right now.'
        );
      }

      if (docsRes.status === 'fulfilled') {
        setDocuments(docsRes.value.slice(0, 5));
      }
    } finally {
      inFlightRef.current = false;
      setIsInitialLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(false);
  }, [loadDashboard]);

  const workshopName =
    stats?.garageProfile?.workshopName ||
    stats?.garageProfile?.name ||
    'Verified Workshop';
  const workshopMeta = [
    stats?.garageProfile?.city,
    stats?.garageProfile?.accreditationNumber
      ? `Accreditation: ${stats.garageProfile.accreditationNumber}`
      : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const kpis = stats?.kpis ?? [];
  const recentEntries = stats?.recentEntries ?? [];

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
            onPress={onNotificationsPress}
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
            refreshing={isRefreshing}
            onRefresh={() => loadDashboard(true)}
            tintColor="#0056A2"
          />
        }
      >
        <LinearGradient
          colors={['#003566', '#0056A2', '#0891b2']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          <View style={styles.heroTopRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroEyebrow}>VERIFIED GARAGE WORKSTATION</Text>
              <Text style={styles.heroTitle}>{workshopName}</Text>
              {workshopMeta ? (
                <Text style={styles.heroSubtitle}>{workshopMeta}</Text>
              ) : null}
            </View>
            <TouchableOpacity
              style={styles.profileBtn}
              onPress={() => onViewProfilePress?.()}
              activeOpacity={0.85}
            >
              <Text style={styles.profileBtnText}>Profile</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.heroActionsRow}>
            <TouchableOpacity
              style={styles.heroPrimaryBtn}
              onPress={() => onAddServiceEntryPress?.()}
              activeOpacity={0.85}
            >
              <Ionicons name="add-circle-outline" size={16} color="#003566" />
              <Text style={styles.heroPrimaryBtnText}>Add Service Entry</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.heroSecondaryBtn}
              onPress={() => onVehicleRecordsPress?.()}
              activeOpacity={0.85}
            >
              <Ionicons name="search-outline" size={15} color="#ffffff" />
              <Text style={styles.heroSecondaryBtnText}>Lookup Vehicle</Text>
            </TouchableOpacity>
          </View>
        </LinearGradient>

        {isRefreshing && hasLoadedOnce ? (
          <InlineRefreshBar label="Updating dashboard..." />
        ) : null}

        {errorMsg && hasLoadedOnce ? (
          <View style={{ marginBottom: 12 }}>
            <InlineNotice
              tone="error"
              message={errorMsg}
              actionLabel="Retry"
              onAction={() => loadDashboard(true)}
            />
          </View>
        ) : null}

        {isInitialLoading && !hasLoadedOnce ? (
          <SkeletonCardList count={2} />
        ) : errorMsg && !hasLoadedOnce ? (
          <View style={styles.stateCard}>
            <Ionicons name="alert-circle-outline" size={28} color="#dc2626" />
            <Text style={styles.stateTitle}>Could not load dashboard</Text>
            <Text style={styles.stateText}>{errorMsg}</Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => loadDashboard(false)}
            >
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {kpis.length > 0 ? (
              <View style={styles.kpiGrid}>
                {kpis.map((kpi) => (
                  <View
                    key={kpi.id}
                    style={[
                      styles.kpiCard,
                      isCompactWidth ? { width: '100%' } : null,
                    ]}
                  >
                    <Text style={styles.kpiLabel}>{kpi.label}</Text>
                    <Text style={styles.kpiValue} numberOfLines={1} adjustsFontSizeToFit>
                      {kpi.value}
                    </Text>
                    {kpi.subtext ? (
                      <Text style={styles.kpiSubtext}>{kpi.subtext}</Text>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : null}

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Quick Operations</Text>
              <View style={styles.quickGrid}>
                {[
                  {
                    label: 'Quotations',
                    icon: 'document-text-outline' as const,
                    onPress: onQuotationPress,
                  },
                  {
                    label: 'Invoices & QR',
                    icon: 'receipt-outline' as const,
                    onPress: onInvoicePress,
                  },
                  ...(onInvoiceHistoryPress
                    ? [
                        {
                          label: 'Invoice History',
                          icon: 'albums-outline' as const,
                          onPress: onInvoiceHistoryPress,
                        },
                      ]
                    : []),
                  {
                    label: 'Expenses',
                    icon: 'wallet-outline' as const,
                    onPress: onExpensesPress,
                  },
                  ...(onDocumentsPress
                    ? [
                        {
                          label: 'Documents',
                          icon: 'folder-open-outline' as const,
                          onPress: onDocumentsPress,
                        },
                      ]
                    : []),
                  ...(onSharingPress
                    ? [
                        {
                          label: 'Share Links',
                          icon: 'share-social-outline' as const,
                          onPress: onSharingPress,
                        },
                      ]
                    : []),
                  ...(onAuditLogsPress
                    ? [
                        {
                          label: 'Audit Logs',
                          icon: 'shield-checkmark-outline' as const,
                          onPress: onAuditLogsPress,
                        },
                      ]
                    : []),
                  {
                    label: 'OCR Tool',
                    icon: 'scan-outline' as const,
                    onPress: onReviewScanPress,
                  },
                ].map((item) => (
                  <TouchableOpacity
                    key={item.label}
                    style={[
                      styles.quickTile,
                      isCompactWidth ? { width: '100%' } : null,
                    ]}
                    onPress={() => item.onPress?.()}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel={item.label}
                  >
                    <Ionicons name={item.icon} size={20} color="#0056A2" />
                    <Text style={styles.quickTileText} numberOfLines={1}>
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.card}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.cardTitle}>Recent Service Records</Text>
                <Text style={styles.countText}>{recentEntries.length}</Text>
              </View>
              {recentEntries.length === 0 ? (
                <Text style={styles.emptyText}>
                  No verified service records logged by your workshop yet. Tap &quot;Add Service Entry&quot; to log your first service.
                </Text>
              ) : (
                recentEntries.map((entry, idx) => (
                  <View key={entry.id}>
                    <TouchableOpacity
                      style={styles.recordRow}
                      onPress={() => onViewServiceRecordPress?.(entry.id, entry)}
                      activeOpacity={0.75}
                    >
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={styles.recordTitle}>{entry.serviceType}</Text>
                        <Text style={styles.recordSub}>
                          {entry.regNumber} · {entry.vehicleTitle} · {entry.mileage}
                        </Text>
                        <Text style={styles.recordMeta}>
                          {formatShortDate(entry.serviceDate)} · {formatLkr(entry.totalCost)}
                        </Text>
                      </View>
                      <View style={styles.statusPill}>
                        <Text style={styles.statusPillText}>{entry.status}</Text>
                      </View>
                      <Ionicons name="chevron-forward" size={16} color="#94a3b8" />
                    </TouchableOpacity>
                    {idx < recentEntries.length - 1 ? <View style={styles.divider} /> : null}
                  </View>
                ))
              )}
            </View>

            <View style={styles.card}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.cardTitle}>Garage Documents</Text>
                {onDocumentsPress ? (
                  <TouchableOpacity
                    onPress={onDocumentsPress}
                    activeOpacity={0.75}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  >
                    <Text style={styles.countText}>View all ({documents.length})</Text>
                  </TouchableOpacity>
                ) : (
                  <Text style={styles.countText}>{documents.length}</Text>
                )}
              </View>
              {documents.length === 0 ? (
                <Text style={styles.emptyText}>
                  No verified garage documents uploaded yet.
                </Text>
              ) : (
                documents.map((doc, idx) => (
                  <View key={doc._id}>
                    <TouchableOpacity
                      style={styles.recordRow}
                      activeOpacity={0.75}
                      onPress={() =>
                        setPreviewDoc({
                          documentId: doc._id,
                          fileUrl: doc.fileUrl,
                          mimeType: doc.mimeType,
                          title: doc.title,
                          fileName: doc.originalName || doc.fileName,
                          documentType: doc.documentType,
                          date: formatShortDate(doc.issueDate || doc.createdAt),
                          subtitle: doc.vehicle?.registrationNumber || doc.description,
                          sourceLabel: 'Verified garage upload',
                          statusLabel: doc.verificationStatus.toUpperCase(),
                          isBackendMetadata: true,
                        })
                      }
                    >
                      <Ionicons name="document-text-outline" size={18} color="#0056A2" />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.recordTitle}>{doc.title}</Text>
                        <Text style={styles.recordSub}>
                          {doc.documentType} · {doc.originalName || doc.fileName}
                        </Text>
                      </View>
                      <Ionicons name="eye-outline" size={17} color="#0056A2" />
                    </TouchableOpacity>
                    {idx < documents.length - 1 ? <View style={styles.divider} /> : null}
                  </View>
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>

      <DocumentPreviewModal
        visible={Boolean(previewDoc)}
        document={previewDoc}
        onClose={() => setPreviewDoc(null)}
      />

      <View style={styles.bottomTabBar} accessibilityRole="tablist">
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onGaragePress?.()}
          accessibilityRole="tab"
          accessibilityLabel="Garage"
          accessibilityState={{ selected: true }}
        >
          <Ionicons name="home" size={20} color="#0056A2" />
          <Text style={[styles.tabLabel, styles.tabLabelActive]}>Garage</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onVehiclesPress?.()}
          accessibilityRole="tab"
          accessibilityLabel="Vehicles"
          accessibilityState={{ selected: false }}
        >
          <Ionicons name="car-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Vehicles</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onJobsPress?.()}
          accessibilityRole="tab"
          accessibilityLabel="Jobs"
          accessibilityState={{ selected: false }}
        >
          <Ionicons name="construct-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Jobs</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onBillingPress?.()}
          accessibilityRole="tab"
          accessibilityLabel="Billing"
          accessibilityState={{ selected: false }}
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
  scrollContent: { padding: 16, paddingBottom: 28, gap: 12 },
  heroCard: { borderRadius: 18, padding: 18, gap: 14 },
  heroTopRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  heroEyebrow: { fontSize: 10.5, fontWeight: '700', color: '#bae6fd', letterSpacing: 0.7 },
  heroTitle: { fontSize: 21, fontWeight: '800', color: '#ffffff', marginTop: 3 },
  heroSubtitle: { fontSize: 12.5, color: '#e0f2fe', marginTop: 2 },
  profileBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  profileBtnText: { fontSize: 12, fontWeight: '700', color: '#ffffff' },
  heroActionsRow: { flexDirection: 'row', gap: 10 },
  heroPrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#ffffff',
    borderRadius: 10,
    paddingVertical: 11,
  },
  heroPrimaryBtnText: { fontSize: 13, fontWeight: '700', color: '#003566' },
  heroSecondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    borderRadius: 10,
    paddingVertical: 11,
  },
  heroSecondaryBtnText: { fontSize: 13, fontWeight: '700', color: '#ffffff' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: {
    width: '48%',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
    gap: 4,
  },
  kpiLabel: { fontSize: 10.5, fontWeight: '700', color: '#64748b' },
  kpiValue: { fontSize: 20, fontWeight: '800', color: '#0056A2' },
  kpiSubtext: { fontSize: 11.5, color: '#475569' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 16,
    gap: 10,
  },
  sectionHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  countText: { fontSize: 12, fontWeight: '700', color: '#0056A2' },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  quickTile: {
    width: '48%',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  quickTileText: { fontSize: 13, fontWeight: '700', color: '#0f172a' },
  recordRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  recordTitle: { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  recordSub: { fontSize: 12, color: '#64748b' },
  recordMeta: { fontSize: 12, fontWeight: '600', color: '#0056A2' },
  statusPill: {
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  statusPillText: { fontSize: 10, fontWeight: '700', color: '#15803d' },
  divider: { height: 1, backgroundColor: '#f1f5f9' },
  emptyText: { fontSize: 13, color: '#64748b', lineHeight: 19 },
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
  retryBtn: {
    backgroundColor: '#0056A2',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  retryBtnText: { fontSize: 13, fontWeight: '700', color: '#ffffff' },
  bottomTabBar: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingVertical: 8,
  },
  tabItem: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 3 },
  tabLabel: { fontSize: 11, fontWeight: '600', color: '#64748b' },
  tabLabelActive: { color: '#0056A2' },
});
