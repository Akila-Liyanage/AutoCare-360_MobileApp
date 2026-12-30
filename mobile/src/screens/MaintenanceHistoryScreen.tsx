import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  RefreshControl,
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  Pressable,
  ScrollView,
  Image,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { servicesService } from '../services/services.service';
import { ApiError } from '../types/api.types';
import {
  formatLkr,
  formatShortDate,
  formatVehicleRefLabel,
  ServiceRecord,
} from '../types/domain.types';
import {
  InlineNotice,
  InlineRefreshBar,
  NotificationBellButton,
  SkeletonCardList,
} from '../components/ui';

type HistoryFilterTab = 'all' | 'verified' | 'self';

export type MaintenanceHistoryScreenProps = {
  vehicleId?: string;
  unreadNotificationsCount?: number;
  onBack: () => void;
  onAddManualServicePress?: () => void;
  onScanServiceQrPress?: () => void;
  onHomePress: () => void;
  onVehiclesPress: () => void;
  onRecordsPress: () => void;
  onProfilePress: () => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  backLabel?: string;
};

export const MaintenanceHistoryScreen: React.FC<MaintenanceHistoryScreenProps> = ({
  vehicleId,
  unreadNotificationsCount = 0,
  onBack,
  onAddManualServicePress,
  onScanServiceQrPress,
  onHomePress,
  onVehiclesPress,
  onRecordsPress,
  onProfilePress,
  onNotificationsPress,
  onMenuPress,
  backLabel = 'Back to Records',
}) => {
  const [records, setRecords] = useState<ServiceRecord[]>([]);
  const [hasLoadedOnce, setHasLoadedOnce] = useState<boolean>(false);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeTab, setActiveTab] = useState<HistoryFilterTab>('all');
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const hasLoadedOnceRef = useRef<boolean>(false);
  const inFlightRef = useRef<boolean>(false);

  const loadServices = useCallback(
    async (isRefresh = false) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      if (isRefresh || hasLoadedOnceRef.current) setIsRefreshing(true);
      else setIsInitialLoading(true);
      setErrorMsg(null);
      try {
        const list = vehicleId
          ? await servicesService.getVehicleServices(vehicleId)
          : await servicesService.getServices();
        setRecords(list);
        hasLoadedOnceRef.current = true;
        setHasLoadedOnce(true);
        if (list.length > 0) {
          setSelectedRecordId((prev) =>
            prev && list.some((r) => r._id === prev) ? prev : list[0]._id
          );
        } else {
          setSelectedRecordId(null);
        }
      } catch (err) {
        setErrorMsg(
          err instanceof ApiError
            ? err.message
            : 'Unable to load maintenance history right now.'
        );
      } finally {
        inFlightRef.current = false;
        setIsInitialLoading(false);
        setIsRefreshing(false);
      }
    },
    [vehicleId]
  );

  useEffect(() => {
    hasLoadedOnceRef.current = false;
    setHasLoadedOnce(false);
    loadServices(false);
  }, [loadServices]);

  const filterTabs = useMemo(() => {
    const verifiedCount = records.filter(
      (r) => r.recordSource === 'verified_garage'
    ).length;
    const selfCount = records.filter(
      (r) => r.recordSource !== 'verified_garage'
    ).length;
    return [
      { key: 'all' as HistoryFilterTab, label: `All Logs (${records.length})` },
      { key: 'verified' as HistoryFilterTab, label: `Verified Garages (${verifiedCount})` },
      { key: 'self' as HistoryFilterTab, label: `Self-Reported (${selfCount})` },
    ];
  }, [records]);

  const filteredRecords = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return records.filter((record) => {
      const isVerified = record.recordSource === 'verified_garage';
      if (activeTab === 'verified' && !isVerified) return false;
      if (activeTab === 'self' && isVerified) return false;

      if (!query) return true;

      const garageLabel = (
        record.garageName ||
        (record.garageId && typeof record.garageId === 'object'
          ? record.garageId.workshopName || record.garageId.fullName || ''
          : '')
      ).toLowerCase();
      const vehicleLabel = formatVehicleRefLabel(record.vehicleId).toLowerCase();

      return (
        record.serviceType.toLowerCase().includes(query) ||
        record.workPerformed.toLowerCase().includes(query) ||
        garageLabel.includes(query) ||
        (record.invoiceNumber || '').toLowerCase().includes(query) ||
        vehicleLabel.includes(query)
      );
    });
  }, [records, searchQuery, activeTab]);

  const activeRecord = useMemo(() => {
    if (filteredRecords.length === 0) return null;
    return (
      filteredRecords.find((item) => item._id === selectedRecordId) ??
      filteredRecords[0]
    );
  }, [filteredRecords, selectedRecordId]);

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* 1. WHITE HEADER */}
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

      {/* SCROLLABLE BODY */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => loadServices(true)}
            tintColor="#0056A2"
          />
        }
      >
        {/* 2. BACK + SECURITY CHIP + TITLE */}
        <View style={styles.pageHeaderSection}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={onBack}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="arrow-back" size={16} color="#0056A2" />
            <Text style={styles.backButtonText}>{backLabel}</Text>
          </TouchableOpacity>

          <View style={styles.blockchainChip}>
            <Ionicons name="shield-checkmark" size={12} color="#15803d" />
            <Text style={styles.blockchainChipText}>AutoCare Blockchain Secured</Text>
          </View>

          <Text style={styles.pageTitle}>
            Maintenance &amp; Service Records History
          </Text>

          {onAddManualServicePress || onScanServiceQrPress ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
              {onScanServiceQrPress ? (
                <TouchableOpacity
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    backgroundColor: '#ebf5ff',
                    borderWidth: 1,
                    borderColor: '#bfdbfe',
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderRadius: 10,
                  }}
                  onPress={onScanServiceQrPress}
                  activeOpacity={0.85}
                >
                  <Ionicons name="qr-code-outline" size={15} color="#0056A2" />
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#0056A2' }}>
                    Scan Service QR
                  </Text>
                </TouchableOpacity>
              ) : null}

              {onAddManualServicePress ? (
                <TouchableOpacity
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    backgroundColor: '#0056A2',
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderRadius: 10,
                  }}
                  onPress={onAddManualServicePress}
                  activeOpacity={0.85}
                >
                  <Ionicons name="add-circle-outline" size={15} color="#ffffff" />
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#ffffff' }}>
                    Add Manual Service
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}
        </View>

        {/* 3. TOP SEARCH */}
        <View style={styles.searchBar}>
          <Ionicons
            name="search-outline"
            size={17}
            color="#64748b"
            style={styles.searchIcon}
          />
          <TextInput
            style={styles.searchInput}
            placeholder="Search VINs, service records..."
            placeholderTextColor="#94a3b8"
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCorrect={false}
            returnKeyType="search"
            accessibilityLabel="Search VINs and service records"
          />
          {searchQuery.length > 0 ? (
            <TouchableOpacity
              onPress={() => setSearchQuery('')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityLabel="Clear search"
            >
              <Ionicons name="close-circle" size={18} color="#94a3b8" />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* 4. FILTER TABS */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterTabsRow}
          style={styles.filterTabsScroll}
        >
          {filterTabs.map((tab) => {
            const isSelected = activeTab === tab.key;
            return (
              <Pressable
                key={tab.key}
                style={[
                  styles.filterTab,
                  isSelected ? styles.filterTabActive : null,
                ]}
                onPress={() => setActiveTab(tab.key)}
              >
                <Text
                  style={[
                    styles.filterTabText,
                    isSelected ? styles.filterTabTextActive : null,
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {isRefreshing && hasLoadedOnce ? (
          <InlineRefreshBar label="Updating history..." />
        ) : null}

        {errorMsg && hasLoadedOnce ? (
          <View style={{ marginBottom: 12 }}>
            <InlineNotice
              tone="error"
              message={errorMsg}
              actionLabel="Retry"
              onAction={() => loadServices(true)}
            />
          </View>
        ) : null}

        {/* 5. LOADING / ERROR / SERVICE RECORD LIST + EXPANDED DETAIL */}
        {isInitialLoading && !hasLoadedOnce ? (
          <SkeletonCardList count={2} />
        ) : errorMsg && !hasLoadedOnce ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="alert-circle-outline" size={26} color="#dc2626" />
            </View>
            <Text style={styles.emptyTitle}>Could not load service history</Text>
            <Text style={styles.emptySubtitle}>{errorMsg}</Text>
            <TouchableOpacity
              style={styles.resetButton}
              onPress={() => loadServices(false)}
              activeOpacity={0.85}
            >
              <Text style={styles.resetButtonText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : filteredRecords.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="document-text-outline" size={26} color="#0056A2" />
            </View>
            <Text style={styles.emptyTitle}>
              {records.length === 0
                ? 'No service records yet.'
                : 'No matching service records.'}
            </Text>
            <Text style={styles.emptySubtitle}>
              {records.length === 0
                ? 'Log a manual maintenance entry or service your vehicle at a verified garage.'
                : 'Try another keyword or reset to All Logs.'}
            </Text>
            {records.length > 0 ? (
              <TouchableOpacity
                style={styles.resetButton}
                onPress={() => {
                  setSearchQuery('');
                  setActiveTab('all');
                }}
                activeOpacity={0.85}
              >
                <Text style={styles.resetButtonText}>Reset filters</Text>
              </TouchableOpacity>
            ) : onAddManualServicePress ? (
              <TouchableOpacity
                style={styles.resetButton}
                onPress={onAddManualServicePress}
                activeOpacity={0.85}
              >
                <Text style={styles.resetButtonText}>Add manual service</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : (
          <>
            {/* Summary List */}
            <View style={styles.summaryList}>
              {filteredRecords.map((record) => {
                const isSelected = activeRecord?._id === record._id;
                const isVerified = record.recordSource === 'verified_garage';

                return (
                  <Pressable
                    key={record._id}
                    style={[
                      styles.summaryCard,
                      isSelected ? styles.summaryCardSelected : null,
                    ]}
                    onPress={() => setSelectedRecordId(record._id)}
                  >
                    <View style={styles.summaryTopRow}>
                      <Text style={styles.summaryTitle}>{record.serviceType}</Text>
                      <View
                        style={[
                          styles.badgePill,
                          isVerified ? styles.badgePillGreen : styles.badgePillAmber,
                        ]}
                      >
                        <Ionicons
                          name={isVerified ? 'checkmark-circle' : 'person-outline'}
                          size={11}
                          color={isVerified ? '#15803d' : '#b45309'}
                        />
                        <Text
                          style={[
                            styles.badgePillText,
                            isVerified
                              ? styles.badgePillTextGreen
                              : styles.badgePillTextAmber,
                          ]}
                        >
                          {isVerified ? 'Verified' : 'Self-Reported'}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.summaryBottomRow}>
                      <Text style={styles.summaryMeta}>
                        {formatShortDate(record.serviceDate)} ·{' '}
                        {record.mileage.toLocaleString()} km
                      </Text>
                      <Text style={styles.summaryAmount}>
                        {formatLkr(record.totalCost)}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {/* 6. EXPANDED RECORD DETAIL CARD */}
            {activeRecord ? (() => {
              const isVerified = activeRecord.recordSource === 'verified_garage';
              const garageLabel =
                activeRecord.garageName ||
                (activeRecord.garageId && typeof activeRecord.garageId === 'object'
                  ? activeRecord.garageId.workshopName || activeRecord.garageId.fullName
                  : undefined) ||
                (isVerified ? 'Verified Garage Partner' : 'Owner Self-Reported Entry');
              return (
              <View style={styles.detailCard}>
                {/* Detail Header */}
                <View style={styles.detailHeaderBlock}>
                  <View style={styles.certifiedBadge}>
                    <Ionicons
                      name={isVerified ? 'shield-checkmark' : 'person-outline'}
                      size={12}
                      color="#15803d"
                    />
                    <Text style={styles.certifiedBadgeText}>
                      {isVerified ? 'Verified Garage Record' : 'Owner Self-Reported'}
                    </Text>
                  </View>

                  <Text style={styles.detailTitle}>{activeRecord.serviceType}</Text>

                  <View style={styles.ledgerRow}>
                    <Text style={styles.ledgerLabel}>Record ID: </Text>
                    <Text style={styles.ledgerHash} numberOfLines={1}>
                      {activeRecord._id}
                    </Text>
                  </View>
                </View>

                <View style={styles.divider} />

                {/* Garage Section */}
                <View style={styles.garageBox}>
                  <View style={styles.garageIconCircle}>
                    <Ionicons name="construct-outline" size={18} color="#0056A2" />
                  </View>
                  <View style={styles.garageTextCol}>
                    <Text style={styles.garageName}>{garageLabel}</Text>
                    <Text style={styles.garageSub}>
                      {formatVehicleRefLabel(activeRecord.vehicleId)}
                    </Text>
                    {activeRecord.technicianName ? (
                      <Text style={styles.garageTech}>
                        Technician: {activeRecord.technicianName}
                      </Text>
                    ) : null}
                  </View>
                </View>

                <View style={styles.divider} />

                {/* 7. WORK PERFORMED & PARTS SWAPPED */}
                <View style={styles.sectionBlock}>
                  <Text style={styles.sectionEyebrow}>
                    WORK PERFORMED &amp; PARTS SWAPPED
                  </Text>

                  <View style={styles.workRow}>
                    <View style={styles.workTaskRow}>
                      <Ionicons
                        name="checkmark-circle"
                        size={15}
                        color="#16a34a"
                        style={styles.workCheckIcon}
                      />
                      <Text style={styles.workTaskText}>
                        {activeRecord.workPerformed}
                      </Text>
                    </View>
                    <Text style={styles.workNoteText}>
                      Odometer: {activeRecord.mileage.toLocaleString()} km
                    </Text>
                  </View>

                  {(activeRecord.partsReplaced || []).map((part, idx) => (
                    <View
                      key={`${activeRecord._id}-part-${idx}`}
                      style={[styles.workRow, styles.workRowBorder]}
                    >
                      <View style={styles.workTaskRow}>
                        <Ionicons
                          name="cube-outline"
                          size={15}
                          color="#0056A2"
                          style={styles.workCheckIcon}
                        />
                        <Text style={styles.workTaskText}>{part}</Text>
                      </View>
                      <Text style={styles.workNoteText}>Replaced part</Text>
                    </View>
                  ))}
                </View>

                <View style={styles.divider} />

                {/* 8. BILLING & COST BREAKDOWN */}
                <View style={styles.sectionBlock}>
                  <Text style={styles.sectionEyebrow}>COST BREAKDOWN</Text>

                  <View style={styles.billingBox}>
                    <View style={styles.billingTopRow}>
                      <Text style={styles.billingAmount}>
                        {formatLkr(activeRecord.totalCost)} Total
                      </Text>
                      <View style={styles.paidBadge}>
                        <Text style={styles.paidBadgeText}>
                          {activeRecord.verificationStatus.toUpperCase()}
                        </Text>
                      </View>
                    </View>

                    {activeRecord.invoiceNumber ? (
                      <Text style={styles.billingInvoice}>
                        Invoice #: {activeRecord.invoiceNumber}
                      </Text>
                    ) : null}
                    <Text style={styles.billingInvoice}>
                      Labour: {formatLkr(activeRecord.labourCost)} · Parts:{' '}
                      {formatLkr(activeRecord.partsCost)} · Total:{' '}
                      {formatLkr(activeRecord.totalCost)}
                    </Text>
                    {activeRecord.notes ? (
                      <Text style={styles.billingPayment}>{activeRecord.notes}</Text>
                    ) : null}
                  </View>
                </View>
              </View>
              );
            })() : null}
          </>
        )}
      </ScrollView>

      {/* 10. BOTTOM NAVIGATION (RECORDS VISUALLY ACTIVE) */}
      <View style={styles.bottomTabBar}>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={onHomePress}
          activeOpacity={0.7}
        >
          <Ionicons name="home-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Home</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabItem}
          onPress={onVehiclesPress}
          activeOpacity={0.7}
        >
          <Ionicons name="car-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Vehicles</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabItem}
          onPress={onRecordsPress}
          activeOpacity={0.7}
        >
          <Ionicons name="document-text" size={20} color="#0056A2" />
          <Text style={[styles.tabLabel, styles.tabLabelActive]}>Records</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabItem}
          onPress={onProfilePress}
          activeOpacity={0.7}
        >
          <Ionicons name="person-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Profile</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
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
  headerLogo: {
    height: 36,
    width: 152,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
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
  scrollView: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 28,
  },
  pageHeaderSection: {
    marginBottom: 14,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    marginBottom: 10,
  },
  backButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0056A2',
  },
  blockchainChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 999,
    gap: 5,
    marginBottom: 8,
  },
  blockchainChipText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#15803d',
  },
  pageTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    fontSize: 13,
    color: '#0f172a',
    padding: 0,
  },
  filterTabsScroll: {
    marginBottom: 14,
  },
  filterTabsRow: {
    gap: 8,
    paddingRight: 8,
  },
  filterTab: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
  },
  filterTabActive: {
    backgroundColor: '#0056A2',
    borderColor: '#0056A2',
  },
  filterTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  filterTabTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },
  summaryList: {
    gap: 10,
    marginBottom: 16,
  },
  summaryCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  summaryCardSelected: {
    borderColor: '#0056A2',
    borderWidth: 1.5,
    backgroundColor: '#f8fcff',
    shadowColor: '#0056A2',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 2,
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 6,
  },
  summaryTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 999,
    gap: 3,
  },
  badgePillGreen: {
    backgroundColor: '#f0fdf4',
    borderColor: '#bbf7d0',
  },
  badgePillAmber: {
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
  },
  badgePillText: {
    fontSize: 10,
    fontWeight: '700',
  },
  badgePillTextGreen: {
    color: '#15803d',
  },
  badgePillTextAmber: {
    color: '#b45309',
  },
  summaryBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  summaryMeta: {
    fontSize: 11.5,
    color: '#64748b',
    fontWeight: '500',
  },
  summaryAmount: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0056A2',
  },
  detailCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    shadowColor: '#0056A2',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  detailHeaderBlock: {
    marginBottom: 14,
  },
  certifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 999,
    gap: 4,
    marginBottom: 8,
  },
  certifiedBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#15803d',
  },
  detailTitle: {
    fontSize: 17.5,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 6,
  },
  ledgerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  ledgerLabel: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
  },
  ledgerHash: {
    fontSize: 11,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    color: '#0056A2',
    fontWeight: '700',
    flexShrink: 1,
  },
  divider: {
    height: 1,
    backgroundColor: '#f1f5f9',
  },
  garageBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 14,
  },
  garageIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#ebf5ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  garageTextCol: {
    flex: 1,
  },
  garageName: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 2,
  },
  garageSub: {
    fontSize: 12,
    color: '#0056A2',
    fontWeight: '600',
    marginBottom: 2,
  },
  garageTech: {
    fontSize: 12,
    color: '#64748b',
  },
  sectionBlock: {
    paddingVertical: 14,
  },
  sectionEyebrow: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: '#64748b',
    marginBottom: 10,
  },
  workRow: {
    paddingVertical: 8,
  },
  workRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#f8fafc',
  },
  workTaskRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    marginBottom: 3,
  },
  workCheckIcon: {
    marginTop: 1,
  },
  workTaskText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
    lineHeight: 18,
  },
  workNoteText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#0056A2',
    paddingLeft: 22,
  },
  billingBox: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 13,
  },
  billingTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 5,
  },
  billingAmount: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  paidBadge: {
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  paidBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#15803d',
  },
  billingInvoice: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0056A2',
    marginBottom: 2,
  },
  billingPayment: {
    fontSize: 12,
    color: '#64748b',
  },
  invoiceFileCard: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#f8fcff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 12,
    padding: 12,
  },
  pdfIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pdfTextCol: {
    flex: 1,
  },
  pdfFileName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  pdfFileMeta: {
    fontSize: 11.5,
    color: '#64748b',
    marginTop: 1,
  },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 26,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
  },
  emptyIconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#ebf5ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 4,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 12,
    lineHeight: 17,
    color: '#64748b',
    textAlign: 'center',
    marginBottom: 14,
  },
  resetButton: {
    backgroundColor: '#ebf5ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingHorizontal: 14,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetButtonText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0056A2',
  },
  bottomTabBar: {
    height: 56,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingBottom: 4,
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    flex: 1,
  },
  tabLabel: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 2,
    fontWeight: '500',
  },
  tabLabelActive: {
    color: '#0056A2',
    fontWeight: '700',
  },
});

export default MaintenanceHistoryScreen;
