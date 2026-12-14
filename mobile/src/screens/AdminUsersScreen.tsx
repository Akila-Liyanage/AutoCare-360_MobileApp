import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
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
import { adminService } from '../services/admin.service';
import { ApiError } from '../types/api.types';
import {
  AdminAccountRole,
  AdminAccountStatus,
  AdminUser,
  formatShortDate,
} from '../types/domain.types';

export interface AdminUsersScreenProps {
  currentAdminId?: string;
  onDashboardPress?: () => void;
  onGaragesPress?: () => void;
  onAuditLogsPress?: () => void;
  onMenuPress?: () => void;
  onLogoutPress?: () => void;
}

const ROLE_FILTERS: Array<{ key: AdminAccountRole | 'all'; label: string }> = [
  { key: 'all', label: 'All Roles' },
  { key: 'owner', label: 'Owners' },
  { key: 'garage', label: 'Garages' },
  { key: 'admin', label: 'Admins' },
];

const STATUS_FILTERS: Array<{ key: AdminAccountStatus | 'all'; label: string }> = [
  { key: 'all', label: 'All Status' },
  { key: 'active', label: 'Active' },
  { key: 'pending', label: 'Pending' },
  { key: 'suspended', label: 'Suspended' },
];

export const AdminUsersScreen: React.FC<AdminUsersScreenProps> = ({
  currentAdminId,
  onDashboardPress,
  onGaragesPress,
  onAuditLogsPress,
  onMenuPress,
  onLogoutPress,
}) => {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [roleFilter, setRoleFilter] = useState<AdminAccountRole | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<AdminAccountStatus | 'all'>('all');
  const [searchInput, setSearchInput] = useState<string>('');
  const [activeSearch, setActiveSearch] = useState<string>('');

  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Create user modal state
  const [createVisible, setCreateVisible] = useState<boolean>(false);
  const [newFullName, setNewFullName] = useState<string>('');
  const [newEmail, setNewEmail] = useState<string>('');
  const [newPhone, setNewPhone] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [newRole, setNewRole] = useState<AdminAccountRole>('owner');
  const [newCity, setNewCity] = useState<string>('');
  const [creating, setCreating] = useState<boolean>(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const loadUsers = useCallback(
    async (targetPage = page, isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const res = await adminService.getUsers({
          role: roleFilter,
          status: statusFilter,
          search: activeSearch || undefined,
          page: targetPage,
          limit: 25,
          sort: 'newest',
        });
        setUsers(res.users);
        setTotal(res.total);
        setPage(res.page);
        setTotalPages(Math.max(1, res.totalPages));
      } catch (err) {
        setErrorMsg(
          err instanceof ApiError
            ? err.message
            : 'Unable to load users right now.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [roleFilter, statusFilter, activeSearch, page]
  );

  useEffect(() => {
    loadUsers(1, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roleFilter, statusFilter, activeSearch]);

  const handleApplySearch = () => {
    setPage(1);
    setActiveSearch(searchInput.trim());
  };

  const handleChangeStatus = (target: AdminUser, nextStatus: AdminAccountStatus) => {
    if (busyUserId) return;
    Alert.alert(
      'Update Account Status',
      `Change ${target.fullName} (${target.email}) status from "${target.status}" to "${nextStatus}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          style: nextStatus === 'suspended' ? 'destructive' : 'default',
          onPress: async () => {
            setBusyUserId(target._id);
            setErrorMsg(null);
            setSuccessMsg(null);
            try {
              const updated = await adminService.updateUserStatus(
                target._id,
                nextStatus
              );
              setUsers((prev) =>
                prev.map((u) =>
                  u._id === target._id ? { ...u, status: updated.status } : u
                )
              );
              setSuccessMsg(
                `${target.fullName} status updated to ${updated.status}.`
              );
            } catch (err) {
              setErrorMsg(
                err instanceof ApiError
                  ? err.message
                  : 'Unable to update user status.'
              );
            } finally {
              setBusyUserId(null);
            }
          },
        },
      ]
    );
  };

  const handleChangeRole = (target: AdminUser, nextRole: AdminAccountRole) => {
    if (busyUserId) return;
    Alert.alert(
      'Change Account Role',
      `Change ${target.fullName} role from "${target.role}" to "${nextRole}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: async () => {
            setBusyUserId(target._id);
            setErrorMsg(null);
            setSuccessMsg(null);
            try {
              const updated = await adminService.updateUserRole(
                target._id,
                nextRole
              );
              setUsers((prev) =>
                prev.map((u) =>
                  u._id === target._id ? { ...u, role: updated.role } : u
                )
              );
              setSuccessMsg(`${target.fullName} role updated to ${updated.role}.`);
            } catch (err) {
              setErrorMsg(
                err instanceof ApiError
                  ? err.message
                  : 'Unable to update user role.'
              );
            } finally {
              setBusyUserId(null);
            }
          },
        },
      ]
    );
  };

  const handleDeleteUser = (target: AdminUser) => {
    if (busyUserId) return;
    Alert.alert(
      'Delete User Permanently',
      `Are you sure you want to permanently remove "${target.fullName}" (${target.email})? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setBusyUserId(target._id);
            setErrorMsg(null);
            setSuccessMsg(null);
            try {
              const res = await adminService.deleteUser(target._id);
              setUsers((prev) => prev.filter((u) => u._id !== target._id));
              setTotal((prev) => Math.max(0, prev - 1));
              setExpandedUserId(null);
              setSuccessMsg(res.message);
            } catch (err) {
              setErrorMsg(
                err instanceof ApiError ? err.message : 'Unable to delete user.'
              );
            } finally {
              setBusyUserId(null);
            }
          },
        },
      ]
    );
  };

  const handleCreateUser = async () => {
    if (creating) return;
    setCreateError(null);
    if (!newFullName.trim() || !newEmail.trim() || !newPhone.trim() || !newPassword) {
      setCreateError('Full name, email, phone, and password are required.');
      return;
    }
    if (newPassword.length < 8) {
      setCreateError('Password must be at least 8 characters long.');
      return;
    }

    setCreating(true);
    try {
      const created = await adminService.createUser({
        fullName: newFullName.trim(),
        email: newEmail.trim().toLowerCase(),
        phone: newPhone.trim(),
        password: newPassword,
        role: newRole,
        city: newCity.trim() || undefined,
      });
      setUsers((prev) => [created, ...prev]);
      setTotal((prev) => prev + 1);
      setCreateVisible(false);
      setNewFullName('');
      setNewEmail('');
      setNewPhone('');
      setNewPassword('');
      setNewRole('owner');
      setNewCity('');
      setSuccessMsg(`Account created for ${created.fullName}.`);
    } catch (err) {
      setCreateError(
        err instanceof ApiError ? err.message : 'Unable to create user account.'
      );
    } finally {
      setCreating(false);
    }
  };

  const getStatusBadge = (status: AdminAccountStatus) => {
    if (status === 'active') return { bg: '#f0fdf4', text: '#15803d', label: 'Active' };
    if (status === 'pending') return { bg: '#fffbeb', text: '#b45309', label: 'Pending' };
    return { bg: '#fef2f2', text: '#dc2626', label: 'Suspended' };
  };

  const getRoleBadge = (role: AdminAccountRole) => {
    if (role === 'admin') return { bg: '#e0f2fe', text: '#0056A2', label: 'Admin' };
    if (role === 'garage') return { bg: '#f0fdf4', text: '#15803d', label: 'Garage' };
    return { bg: '#eff6ff', text: '#0056A2', label: 'Owner' };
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
            style={styles.addHeaderBtn}
            onPress={() => {
              setCreateError(null);
              setCreateVisible(true);
            }}
            activeOpacity={0.8}
          >
            <Ionicons name="person-add-outline" size={16} color="#ffffff" />
            <Text style={styles.addHeaderBtnText}>New</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.headerIconButton}
            onPress={() => onMenuPress?.()}
            activeOpacity={0.75}
            accessibilityLabel="Open admin menu"
          >
            <Ionicons name="menu-outline" size={23} color="#0f172a" />
          </TouchableOpacity>
        </View>
      </View>

      <FlatList
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        data={loading ? [] : users}
        keyExtractor={(u) => u._id}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadUsers(page, true)}
            tintColor="#0056A2"
          />
        }
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <View style={styles.pageIntro}>
              <Text style={styles.eyebrow}>SYSTEM ADMINISTRATION</Text>
              <Text style={styles.pageTitle}>User Management</Text>
              <Text style={styles.pageSubtitle}>
                {total.toLocaleString()} account{total === 1 ? '' : 's'} matched
              </Text>
            </View>

            {/* SEARCH BAR */}
            <View style={styles.searchRow}>
              <TextInput
                style={styles.searchInput}
                value={searchInput}
                onChangeText={setSearchInput}
                placeholder="Search name, email, phone, or city"
                placeholderTextColor="#94a3b8"
                onSubmitEditing={handleApplySearch}
                returnKeyType="search"
              />
              <TouchableOpacity
                style={styles.searchBtn}
                onPress={handleApplySearch}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="Search users"
              >
                <Ionicons name="search" size={17} color="#ffffff" />
              </TouchableOpacity>
            </View>

            {/* ROLE FILTER CHIPS */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
            >
              {ROLE_FILTERS.map((f) => {
                const active = roleFilter === f.key;
                return (
                  <TouchableOpacity
                    key={f.key}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                    onPress={() => {
                      setPage(1);
                      setRoleFilter(f.key);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        active && styles.filterChipTextActive,
                      ]}
                    >
                      {f.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* STATUS FILTER CHIPS */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
            >
              {STATUS_FILTERS.map((f) => {
                const active = statusFilter === f.key;
                return (
                  <TouchableOpacity
                    key={f.key}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                    onPress={() => {
                      setPage(1);
                      setStatusFilter(f.key);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        active && styles.filterChipTextActive,
                      ]}
                    >
                      {f.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {errorMsg ? (
              <View style={styles.errorBanner} accessibilityLiveRegion="polite">
                <Ionicons name="alert-circle-outline" size={17} color="#dc2626" />
                <Text style={styles.errorBannerText}>{errorMsg}</Text>
                <TouchableOpacity onPress={() => loadUsers(page, false)}>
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
              <Text style={styles.stateText}>Loading user accounts...</Text>
            </View>
          ) : (
            <View style={styles.stateCard}>
              <Ionicons name="people-outline" size={32} color="#94a3b8" />
              <Text style={styles.stateTitle}>No Users Found</Text>
              <Text style={styles.stateText}>
                Try adjusting your search query or role/status filters.
              </Text>
            </View>
          )
        }
        renderItem={({ item: u }) => {
          const isSelf = Boolean(currentAdminId && u._id === currentAdminId);
          const isExpanded = expandedUserId === u._id;
          const isBusy = busyUserId === u._id;
          const statusMeta = getStatusBadge(u.status);
          const roleMeta = getRoleBadge(u.role);

          return (
            <View style={styles.userCard}>
              <TouchableOpacity
                style={styles.userTopRow}
                onPress={() =>
                  setExpandedUserId((prev) => (prev === u._id ? null : u._id))
                }
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityState={{ expanded: isExpanded }}
              >
                <View style={{ flex: 1 }}>
                  <View style={styles.nameLine}>
                    <Text style={styles.userName} numberOfLines={1}>
                      {u.fullName}
                    </Text>
                    {isSelf ? (
                      <View style={styles.selfPill}>
                        <Text style={styles.selfPillText}>You</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.userEmail} numberOfLines={1}>
                    {u.email}
                  </Text>
                  <View style={styles.badgesRow}>
                    <View
                      style={[styles.badge, { backgroundColor: roleMeta.bg }]}
                    >
                      <Text style={[styles.badgeText, { color: roleMeta.text }]}>
                        {roleMeta.label}
                      </Text>
                    </View>
                    <View
                      style={[styles.badge, { backgroundColor: statusMeta.bg }]}
                    >
                      <Text
                        style={[styles.badgeText, { color: statusMeta.text }]}
                      >
                        {statusMeta.label}
                      </Text>
                    </View>
                    {u.role === 'owner' && typeof u.vehicleCount === 'number' ? (
                      <Text style={styles.metaSmall}>
                        {u.vehicleCount} vehicle{u.vehicleCount === 1 ? '' : 's'}
                      </Text>
                    ) : null}
                  </View>
                </View>

                <Ionicons
                  name={isExpanded ? 'chevron-up' : 'chevron-down'}
                  size={19}
                  color="#64748b"
                />
              </TouchableOpacity>

              {isExpanded ? (
                <View style={styles.expandedSection}>
                  <View style={styles.divider} />
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Phone</Text>
                    <Text style={styles.detailValue}>
                      {u.phone || 'Not provided'}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>City</Text>
                    <Text style={styles.detailValue}>
                      {u.city || 'Not provided'}
                    </Text>
                  </View>
                  {u.workshopName ? (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Workshop</Text>
                      <Text style={styles.detailValue}>{u.workshopName}</Text>
                    </View>
                  ) : null}
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Joined</Text>
                    <Text style={styles.detailValue}>
                      {formatShortDate(u.createdAt)}
                    </Text>
                  </View>

                  {isSelf ? (
                    <View style={styles.selfNoticeBox}>
                      <Ionicons
                        name="shield-checkmark-outline"
                        size={15}
                        color="#0056A2"
                      />
                      <Text style={styles.selfNoticeText}>
                        Self-protection active: you cannot suspend, demote, or
                        delete your own administrator account.
                      </Text>
                    </View>
                  ) : null}

                  <Text style={styles.controlHeading}>Set Status</Text>
                  <View style={styles.controlRow}>
                    {(['active', 'pending', 'suspended'] as AdminAccountStatus[]).map(
                      (st) => {
                        const current = u.status === st;
                        const blockedSelf = isSelf && st !== 'active';
                        return (
                          <TouchableOpacity
                            key={st}
                            style={[
                              styles.controlChip,
                              current && styles.controlChipSelected,
                              (isBusy || blockedSelf) && styles.disabledControl,
                            ]}
                            disabled={current || isBusy || blockedSelf}
                            onPress={() => handleChangeStatus(u, st)}
                          >
                            <Text
                              style={[
                                styles.controlChipText,
                                current && styles.controlChipTextSelected,
                              ]}
                            >
                              {st}
                            </Text>
                          </TouchableOpacity>
                        );
                      }
                    )}
                  </View>

                  <Text style={styles.controlHeading}>Set Role</Text>
                  <View style={styles.controlRow}>
                    {(['owner', 'garage', 'admin'] as AdminAccountRole[]).map(
                      (rl) => {
                        const current = u.role === rl;
                        const blockedSelf = isSelf && rl !== 'admin';
                        return (
                          <TouchableOpacity
                            key={rl}
                            style={[
                              styles.controlChip,
                              current && styles.controlChipSelected,
                              (isBusy || blockedSelf) && styles.disabledControl,
                            ]}
                            disabled={current || isBusy || blockedSelf}
                            onPress={() => handleChangeRole(u, rl)}
                          >
                            <Text
                              style={[
                                styles.controlChipText,
                                current && styles.controlChipTextSelected,
                              ]}
                            >
                              {rl}
                            </Text>
                          </TouchableOpacity>
                        );
                      }
                    )}
                  </View>

                  {!isSelf ? (
                    <TouchableOpacity
                      style={[styles.deleteBtn, isBusy && styles.disabledControl]}
                      disabled={isBusy}
                      onPress={() => handleDeleteUser(u)}
                      activeOpacity={0.8}
                    >
                      {isBusy ? (
                        <ActivityIndicator size="small" color="#dc2626" />
                      ) : (
                        <>
                          <Ionicons
                            name="trash-outline"
                            size={16}
                            color="#dc2626"
                          />
                          <Text style={styles.deleteBtnText}>Delete User</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  ) : null}
                </View>
              ) : null}
            </View>
          );
        }}
        ListFooterComponent={
          totalPages > 1 ? (
            <View style={styles.paginationRow}>
              <TouchableOpacity
                style={[styles.pageBtn, page <= 1 && styles.disabledControl]}
                disabled={page <= 1 || loading}
                onPress={() => loadUsers(page - 1, false)}
              >
                <Text style={styles.pageBtnText}>Previous</Text>
              </TouchableOpacity>
              <Text style={styles.pageIndicator}>
                Page {page} of {totalPages}
              </Text>
              <TouchableOpacity
                style={[
                  styles.pageBtn,
                  page >= totalPages && styles.disabledControl,
                ]}
                disabled={page >= totalPages || loading}
                onPress={() => loadUsers(page + 1, false)}
              >
                <Text style={styles.pageBtnText}>Next</Text>
              </TouchableOpacity>
            </View>
          ) : undefined
        }
      />

      {/* CREATE USER MODAL */}
      <Modal
        visible={createVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCreateVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalPanel}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create User Account</Text>
              <TouchableOpacity
                onPress={() => setCreateVisible(false)}
                accessibilityLabel="Close create user dialog"
              >
                <Ionicons name="close" size={22} color="#0f172a" />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {createError ? (
                <View style={[styles.errorBanner, { marginBottom: 10 }]}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={16}
                    color="#dc2626"
                  />
                  <Text style={styles.errorBannerText}>{createError}</Text>
                </View>
              ) : null}

              <Text style={styles.fieldLabel}>Full Name *</Text>
              <TextInput
                style={styles.modalInput}
                value={newFullName}
                onChangeText={setNewFullName}
                placeholder="e.g. Nimal Perera"
                placeholderTextColor="#94a3b8"
              />

              <Text style={styles.fieldLabel}>Email Address *</Text>
              <TextInput
                style={styles.modalInput}
                value={newEmail}
                onChangeText={setNewEmail}
                placeholder="user@example.com"
                placeholderTextColor="#94a3b8"
                keyboardType="email-address"
                autoCapitalize="none"
              />

              <Text style={styles.fieldLabel}>Phone *</Text>
              <TextInput
                style={styles.modalInput}
                value={newPhone}
                onChangeText={setNewPhone}
                placeholder="0771234567"
                placeholderTextColor="#94a3b8"
                keyboardType="phone-pad"
              />

              <Text style={styles.fieldLabel}>Password (min 8 characters) *</Text>
              <TextInput
                style={styles.modalInput}
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="Enter secure password"
                placeholderTextColor="#94a3b8"
                secureTextEntry
              />

              <Text style={styles.fieldLabel}>City (optional)</Text>
              <TextInput
                style={styles.modalInput}
                value={newCity}
                onChangeText={setNewCity}
                placeholder="e.g. Colombo"
                placeholderTextColor="#94a3b8"
              />

              <Text style={styles.fieldLabel}>Role</Text>
              <View style={[styles.controlRow, { marginBottom: 14 }]}>
                {(['owner', 'garage', 'admin'] as AdminAccountRole[]).map((rl) => (
                  <TouchableOpacity
                    key={rl}
                    style={[
                      styles.controlChip,
                      newRole === rl && styles.controlChipSelected,
                    ]}
                    onPress={() => setNewRole(rl)}
                  >
                    <Text
                      style={[
                        styles.controlChipText,
                        newRole === rl && styles.controlChipTextSelected,
                      ]}
                    >
                      {rl}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity
                style={[styles.primaryBtn, creating && styles.disabledControl]}
                onPress={handleCreateUser}
                disabled={creating}
              >
                {creating ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.primaryBtnText}>Create Account</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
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
        <TouchableOpacity style={styles.tabItem}>
          <Ionicons name="people" size={20} color="#0056A2" />
          <Text style={[styles.tabLabel, styles.tabLabelActive]}>Users</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onGaragesPress?.()}
        >
          <Ionicons name="shield-checkmark-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Garages</Text>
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
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  addHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0056A2',
    borderRadius: 11,
    paddingHorizontal: 14,
    height: 44,
  },
  addHeaderBtnText: { color: '#ffffff', fontSize: 12.5, fontWeight: '700' },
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
  filterChipText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  filterChipTextActive: { color: '#ffffff' },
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
  userCard: {
    backgroundColor: '#ffffff',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
  },
  userTopRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  userName: { fontSize: 15, fontWeight: '800', color: '#0f172a', flexShrink: 1 },
  selfPill: {
    backgroundColor: '#e0f2fe',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  selfPillText: { fontSize: 10.5, fontWeight: '800', color: '#0056A2' },
  userEmail: { fontSize: 12.5, color: '#64748b', marginTop: 2 },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 7,
    flexWrap: 'wrap',
  },
  badge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  metaSmall: { fontSize: 11.5, color: '#64748b', fontWeight: '600' },
  expandedSection: { marginTop: 4 },
  divider: { height: 1, backgroundColor: '#e2e8f0', marginVertical: 11 },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
    gap: 10,
  },
  detailLabel: { fontSize: 12.5, color: '#64748b' },
  detailValue: { fontSize: 12.5, fontWeight: '700', color: '#0f172a' },
  selfNoticeBox: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#eff6ff',
    borderRadius: 10,
    padding: 9,
  },
  selfNoticeText: { flex: 1, fontSize: 11.5, color: '#1e3a8a', lineHeight: 16 },
  controlHeading: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginTop: 11,
    marginBottom: 6,
  },
  controlRow: { flexDirection: 'row', gap: 8 },
  controlChip: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 9,
    paddingVertical: 8,
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },
  controlChipSelected: { backgroundColor: '#0056A2', borderColor: '#0056A2' },
  controlChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    textTransform: 'capitalize',
  },
  controlChipTextSelected: { color: '#ffffff' },
  disabledControl: { opacity: 0.45 },
  deleteBtn: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#fecaca',
    backgroundColor: '#fef2f2',
    borderRadius: 10,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  deleteBtnText: { color: '#dc2626', fontSize: 13, fontWeight: '700' },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  pageBtn: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 9,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  pageBtnText: { fontSize: 12.5, fontWeight: '700', color: '#0056A2' },
  pageIndicator: { fontSize: 12.5, fontWeight: '600', color: '#475569' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  modalPanel: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 18,
    maxHeight: '88%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#0f172a' },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 5,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
    marginBottom: 11,
  },
  primaryBtn: {
    backgroundColor: '#0056A2',
    borderRadius: 12,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#ffffff', fontSize: 14, fontWeight: '700' },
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

export default AdminUsersScreen;
