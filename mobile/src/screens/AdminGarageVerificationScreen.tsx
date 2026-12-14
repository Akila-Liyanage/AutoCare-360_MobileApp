import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { adminService } from '../services/admin.service';
import { ApiError } from '../types/api.types';
import {
  AdminAccountStatus,
  AdminGarage,
  formatShortDate,
} from '../types/domain.types';

export interface AdminGarageVerificationScreenProps {
  onDashboardPress?: () => void;
  onUsersPress?: () => void;
  onAuditLogsPress?: () => void;
  onMenuPress?: () => void;
  onLogoutPress?: () => void;
}

const STATUS_TABS: Array<{ key: AdminAccountStatus | 'all'; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'active', label: 'Verified' },
  { key: 'suspended', label: 'Suspended' },
];

export const AdminGarageVerificationScreen: React.FC<
  AdminGarageVerificationScreenProps
> = ({
  onDashboardPress,
  onUsersPress,
  onAuditLogsPress,
  onMenuPress,
}) => {
  const [garages, setGarages] = useState<AdminGarage[]>([]);
  const [statusFilter, setStatusFilter] = useState<AdminAccountStatus | 'all'>('all');
  const [searchInput, setSearchInput] = useState<string>('');
  const [activeSearch, setActiveSearch] = useState<string>('');

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Suspension / rejection reason modal
  const [suspendTarget, setSuspendTarget] = useState<AdminGarage | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string>('');

  const loadGarages = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const list = await adminService.getGarages({
          status: statusFilter,
          search: activeSearch || undefined,
        });
        setGarages(list);
      } catch (err) {
        setErrorMsg(
          err instanceof ApiError
            ? err.message
            : 'Unable to load garage verification queue.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [statusFilter, activeSearch]
  );

  useEffect(() => {
    loadGarages(false);
  }, [loadGarages]);

  const sortedGarages = useMemo(() => {
    const rank = (s: AdminAccountStatus) =>
      s === 'pending' ? 0 : s === 'active' ? 1 : 2;
    return [...garages].sort((a, b) => rank(a.status) - rank(b.status));
  }, [garages]);

  const pendingCount = useMemo(
    () => garages.filter((g) => g.status === 'pending').length,
    [garages]
  );

  const handleVerifyGarage = (garage: AdminGarage) => {
    if (busyId) return;
    const label = garage.workshopName || garage.fullName;
    Alert.alert(
      'Verify & Activate Garage',
      `Approve "${label}" (${garage.businessRegNumber || garage.email}) as an active Verified Garage partner?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Verify & Activate',
          onPress: async () => {
            setBusyId(garage._id);
            setErrorMsg(null);
            setSuccessMsg(null);
            try {
              const updated = await adminService.verifyGarage(garage._id);
              setGarages((prev) =>
                prev.map((g) =>
                  g._id === garage._id
                    ? {
                        ...g,
                        status: updated.status || 'active',
                        rejectionReason: '',
                        verifiedAt: new Date().toISOString(),
                      }
                    : g
                )
              );
              setSuccessMsg(`"${label}" has been verified and activated.`);
            } catch (err) {
              setErrorMsg(
                err instanceof ApiError
                  ? err.message
                  : 'Unable to verify garage.'
              );
            } finally {
              setBusyId(null);
            }
          },
        },
      ]
    );
  };

  const handleConfirmSuspend = async () => {
    if (!suspendTarget || busyId) return;
    const target = suspendTarget;
    const label = target.workshopName || target.fullName;
    const trimmedReason = rejectionReason.trim();

    setBusyId(target._id);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const updated = await adminService.updateGarageStatus(
        target._id,
        'suspended',
        trimmedReason || undefined
      );
      setGarages((prev) =>
        prev.map((g) =>
          g._id === target._id
            ? {
                ...g,
                status: updated.status || 'suspended',
                rejectionReason: updated.rejectionReason ?? trimmedReason,
              }
            : g
        )
      );
      setSuspendTarget(null);
      setRejectionReason('');
      setSuccessMsg(`"${label}" status updated to suspended.`);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Unable to suspend/reject garage.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleReactivateGarage = (garage: AdminGarage) => {
    if (busyId) return;
    const label = garage.workshopName || garage.fullName;
    Alert.alert(
      'Reactivate Garage Partner',
      `Restore "${label}" to active verified status?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reactivate',
          onPress: async () => {
            setBusyId(garage._id);
            setErrorMsg(null);
            setSuccessMsg(null);
            try {
              const updated = await adminService.updateGarageStatus(
                garage._id,
                'active'
              );
              setGarages((prev) =>
                prev.map((g) =>
                  g._id === garage._id
                    ? {
                        ...g,
                        status: updated.status || 'active',
                        rejectionReason: '',
                        verifiedAt:
                          updated.verifiedAt || new Date().toISOString(),
                      }
                    : g
                )
              );
              setSuccessMsg(`"${label}" has been reactivated.`);
            } catch (err) {
              setErrorMsg(
                err instanceof ApiError
                  ? err.message
                  : 'Unable to reactivate garage.'
              );
            } finally {
              setBusyId(null);
            }
          },
        },
      ]
    );
  };

  const getBadgeMeta = (status: AdminAccountStatus) => {
    if (status === 'pending')
      return { bg: '#fffbeb', border: '#fde68a', text: '#b45309', label: 'Pending Verification' };
    if (status === 'active')
      return { bg: '#f0fdf4', border: '#bbf7d0', text: '#15803d', label: 'Verified Active' };
    return { bg: '#fef2f2', border: '#fecaca', text: '#dc2626', label: 'Suspended' };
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
        <TouchableOpacity
          style={styles.headerIconButton}
          onPress={() => onMenuPress?.()}
          activeOpacity={0.75}
          accessibilityLabel="Open admin menu"
        >
          <Ionicons name="menu-outline" size={23} color="#0f172a" />
        </TouchableOpacity>
      </View>

      <FlatList
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        data={loading ? [] : sortedGarages}
        keyExtractor={(g) => g._id}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadGarages(true)}
            tintColor="#0056A2"
          />
        }
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <View style={styles.pageIntro}>
              <Text style={styles.eyebrow}>GARAGE ACCREDITATION</Text>
              <Text style={styles.pageTitle}>Garage Verification</Text>
              <Text style={styles.pageSubtitle}>
                {pendingCount > 0
                  ? `${pendingCount} workshop${pendingCount === 1 ? '' : 's'} awaiting verification`
                  : 'Review registered workshop credentials and partner status'}
              </Text>
            </View>

            {/* SEARCH */}
            <View style={styles.searchRow}>
              <TextInput
                style={styles.searchInput}
                value={searchInput}
                onChangeText={setSearchInput}
                placeholder="Search workshop, BR number, city, or email"
                placeholderTextColor="#94a3b8"
                onSubmitEditing={() => setActiveSearch(searchInput.trim())}
                returnKeyType="search"
              />
              <TouchableOpacity
                style={styles.searchBtn}
                onPress={() => setActiveSearch(searchInput.trim())}
                accessibilityRole="button"
                accessibilityLabel="Search garages"
              >
                <Ionicons name="search" size={17} color="#ffffff" />
              </TouchableOpacity>
            </View>

            {/* STATUS FILTER TABS */}
            <View style={styles.tabsRow}>
              {STATUS_TABS.map((t) => {
                const active = statusFilter === t.key;
                return (
                  <TouchableOpacity
                    key={t.key}
                    style={[styles.tabChip, active && styles.tabChipActive]}
                    onPress={() => setStatusFilter(t.key)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <Text
                      style={[
                        styles.tabChipText,
                        active && styles.tabChipTextActive,
                      ]}
                    >
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {errorMsg ? (
              <View style={styles.errorBanner} accessibilityLiveRegion="polite">
                <Ionicons name="alert-circle-outline" size={17} color="#dc2626" />
                <Text style={styles.errorBannerText}>{errorMsg}</Text>
                <TouchableOpacity onPress={() => loadGarages(false)}>
                  <Text style={styles.retryLink}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {successMsg ? (
              <View style={styles.successBanner} accessibilityLiveRegion="polite">
                <Ionicons name="checkmark-circle" size={17} color="#15803d" />
                <Text style={styles.successBannerText}>{successMsg}</Text>
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.stateCard}>
              <ActivityIndicator size="large" color="#0056A2" />
              <Text style={styles.stateText}>Loading garage partners...</Text>
            </View>
          ) : (
            <View style={styles.stateCard}>
              <Ionicons name="shield-checkmark-outline" size={32} color="#94a3b8" />
              <Text style={styles.stateTitle}>No Garages Found</Text>
              <Text style={styles.stateText}>
                No workshop accounts match the selected filter.
              </Text>
            </View>
          )
        }
        renderItem={({ item: g }) => {
          const badge = getBadgeMeta(g.status);
          const isBusy = busyId === g._id;
          const isPending = g.status === 'pending';
          const displayName = g.workshopName || g.fullName;

          return (
            <View
              style={[
                styles.garageCard,
                isPending ? styles.garageCardPending : null,
              ]}
            >
              <View style={styles.cardTopRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.workshopName}>{displayName}</Text>
                  <Text style={styles.garageEmail}>{g.email}</Text>
                </View>
                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: badge.bg, borderColor: badge.border },
                  ]}
                >
                  <Text style={[styles.statusBadgeText, { color: badge.text }]}>
                    {badge.label}
                  </Text>
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.metaGrid}>
                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>Business Reg. No.</Text>
                  <Text style={styles.metaValue}>
                    {g.businessRegNumber || 'Not provided'}
                  </Text>
                </View>
                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>City</Text>
                  <Text style={styles.metaValue}>
                    {g.city || 'Not provided'}
                  </Text>
                </View>
                {g.accreditationNumber ? (
                  <View style={styles.metaRow}>
                    <Text style={styles.metaLabel}>Accreditation</Text>
                    <Text style={styles.metaValue}>{g.accreditationNumber}</Text>
                  </View>
                ) : null}
                {g.phone ? (
                  <View style={styles.metaRow}>
                    <Text style={styles.metaLabel}>Phone</Text>
                    <Text style={styles.metaValue}>{g.phone}</Text>
                  </View>
                ) : null}
                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>Submitted</Text>
                  <Text style={styles.metaValue}>
                    {formatShortDate(g.createdAt)}
                  </Text>
                </View>
                {g.verifiedAt ? (
                  <View style={styles.metaRow}>
                    <Text style={styles.metaLabel}>Verified</Text>
                    <Text style={styles.metaValue}>
                      {formatShortDate(g.verifiedAt)}
                    </Text>
                  </View>
                ) : null}
              </View>

              {g.rejectionReason ? (
                <View style={styles.reasonBox}>
                  <Text style={styles.reasonLabel}>Note / Rejection Reason:</Text>
                  <Text style={styles.reasonText}>{g.rejectionReason}</Text>
                </View>
              ) : null}

              <View style={styles.actionsRow}>
                {g.status === 'pending' ? (
                  <>
                    <TouchableOpacity
                      style={[styles.approveBtn, isBusy && styles.disabledBtn]}
                      disabled={isBusy}
                      onPress={() => handleVerifyGarage(g)}
                      activeOpacity={0.85}
                    >
                      {isBusy ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                      ) : (
                        <>
                          <Ionicons
                            name="checkmark-circle-outline"
                            size={16}
                            color="#ffffff"
                          />
                          <Text style={styles.approveBtnText}>
                            Approve &amp; Verify
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.rejectBtn, isBusy && styles.disabledBtn]}
                      disabled={isBusy}
                      onPress={() => {
                        setRejectionReason(g.rejectionReason || '');
                        setSuspendTarget(g);
                      }}
                      activeOpacity={0.8}
                    >
                      <Ionicons
                        name="close-circle-outline"
                        size={16}
                        color="#dc2626"
                      />
                      <Text style={styles.rejectBtnText}>Reject</Text>
                    </TouchableOpacity>
                  </>
                ) : g.status === 'active' ? (
                  <TouchableOpacity
                    style={[styles.rejectBtn, isBusy && styles.disabledBtn]}
                    disabled={isBusy}
                    onPress={() => {
                      setRejectionReason(g.rejectionReason || '');
                      setSuspendTarget(g);
                    }}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="ban-outline" size={16} color="#dc2626" />
                    <Text style={styles.rejectBtnText}>Suspend Partner</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={[styles.reactivateBtn, isBusy && styles.disabledBtn]}
                    disabled={isBusy}
                    onPress={() => handleReactivateGarage(g)}
                    activeOpacity={0.85}
                  >
                    {isBusy ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <>
                        <Ionicons
                          name="refresh-outline"
                          size={16}
                          color="#ffffff"
                        />
                        <Text style={styles.approveBtnText}>
                          Reactivate Garage
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                )}
              </View>
            </View>
          );
        }}
      />

      {/* REJECTION / SUSPENSION REASON MODAL */}
      <Modal
        visible={Boolean(suspendTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setSuspendTarget(null)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalPanel}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {suspendTarget?.status === 'pending'
                  ? 'Reject / Suspend Application'
                  : 'Suspend Garage Partner'}
              </Text>
              <TouchableOpacity onPress={() => setSuspendTarget(null)}>
                <Ionicons name="close" size={22} color="#0f172a" />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalBody}>
              Updating{' '}
              <Text style={{ fontWeight: '800' }}>
                {suspendTarget?.workshopName || suspendTarget?.fullName}
              </Text>{' '}
              to suspended will block workshop operations until reactivated.
            </Text>

            <Text style={styles.fieldLabel}>
              Rejection / suspension reason (optional)
            </Text>
            <TextInput
              style={styles.reasonInput}
              value={rejectionReason}
              onChangeText={setRejectionReason}
              multiline
              maxLength={500}
              textAlignVertical="top"
              placeholder="e.g. Business registration certificate could not be verified"
              placeholderTextColor="#94a3b8"
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelModalBtn}
                onPress={() => setSuspendTarget(null)}
              >
                <Text style={styles.cancelModalBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.confirmSuspendBtn,
                  Boolean(busyId) && styles.disabledBtn,
                ]}
                disabled={Boolean(busyId)}
                onPress={handleConfirmSuspend}
              >
                {busyId ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.confirmSuspendBtnText}>
                    Confirm Suspend
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* BOTTOM ADMIN NAVIGATION */}
      <View style={styles.bottomTabBar}>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onDashboardPress?.()}
        >
          <Ionicons name="grid-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Dashboard</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onUsersPress?.()}
        >
          <Ionicons name="people-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Users</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem}>
          <Ionicons name="shield-checkmark" size={20} color="#0056A2" />
          <Text style={[styles.tabLabel, styles.tabLabelActive]}>Garages</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onAuditLogsPress?.()}
        >
          <Ionicons name="document-text-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Audit Logs</Text>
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
  scrollContent: { padding: 16, paddingBottom: 28, gap: 12 },
  pageIntro: { gap: 3 },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0056A2',
    letterSpacing: 0.7,
  },
  pageTitle: { fontSize: 22, fontWeight: '800', color: '#0f172a' },
  pageSubtitle: { fontSize: 13, color: '#64748b' },
  searchRow: { flexDirection: 'row', gap: 8 },
  searchInput: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: '#0f172a',
  },
  searchBtn: {
    width: 44,
    borderRadius: 11,
    backgroundColor: '#0056A2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabsRow: { flexDirection: 'row', gap: 8 },
  tabChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    alignItems: 'center',
  },
  tabChipActive: { backgroundColor: '#0056A2', borderColor: '#0056A2' },
  tabChipText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  tabChipTextActive: { color: '#ffffff' },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 12,
    padding: 11,
  },
  errorBannerText: { flex: 1, fontSize: 12.5, color: '#b91c1c', fontWeight: '600' },
  retryLink: { fontSize: 12.5, fontWeight: '800', color: '#0056A2' },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 12,
    padding: 11,
  },
  successBannerText: { flex: 1, fontSize: 12.5, color: '#15803d', fontWeight: '600' },
  stateCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  stateTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  stateText: { fontSize: 13, color: '#64748b', textAlign: 'center' },
  garageCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 15,
  },
  garageCardPending: {
    borderColor: '#fcd34d',
    borderWidth: 1.5,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  workshopName: { fontSize: 15.5, fontWeight: '800', color: '#0f172a' },
  garageEmail: { fontSize: 12, color: '#64748b', marginTop: 2 },
  statusBadge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  statusBadgeText: { fontSize: 11, fontWeight: '700' },
  divider: { height: 1, backgroundColor: '#e2e8f0', marginVertical: 11 },
  metaGrid: { gap: 5 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  metaLabel: { fontSize: 12.5, color: '#64748b' },
  metaValue: { fontSize: 12.5, fontWeight: '700', color: '#0f172a' },
  reasonBox: {
    marginTop: 10,
    backgroundColor: '#fef2f2',
    borderRadius: 10,
    padding: 9,
    gap: 2,
  },
  reasonLabel: { fontSize: 11, fontWeight: '700', color: '#991b1b' },
  reasonText: { fontSize: 12, color: '#7f1d1d' },
  actionsRow: { flexDirection: 'row', gap: 8, marginTop: 13 },
  approveBtn: {
    flex: 1,
    backgroundColor: '#50B748',
    borderRadius: 11,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  reactivateBtn: {
    flex: 1,
    backgroundColor: '#0056A2',
    borderRadius: 11,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  approveBtnText: { color: '#ffffff', fontSize: 13, fontWeight: '700' },
  rejectBtn: {
    flex: 1,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 11,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  rejectBtnText: { color: '#dc2626', fontSize: 13, fontWeight: '700' },
  disabledBtn: { opacity: 0.55 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalPanel: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 18,
    gap: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  modalBody: { fontSize: 13, color: '#475569', lineHeight: 19 },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: '#334155' },
  reasonInput: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
    minHeight: 82,
    fontSize: 13,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
  },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  cancelModalBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelModalBtnText: { fontSize: 13, fontWeight: '700', color: '#475569' },
  confirmSuspendBtn: {
    flex: 1,
    backgroundColor: '#dc2626',
    borderRadius: 10,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmSuspendBtnText: { fontSize: 13, fontWeight: '700', color: '#ffffff' },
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

export default AdminGarageVerificationScreen;
