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
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { AuthUser } from '../types/auth.types';
import { garageService } from '../services/garage.service';
import { ApiError } from '../types/api.types';
import { GarageProfile } from '../types/domain.types';
import { NotificationBellButton } from '../components/ui';

export type GarageProfileData = {
  garageId?: string;
  garageName: string;
  businessRegNumber?: string;
  accreditationNumber?: string;
  phone: string;
  mobile: string;
  email: string;
  address: string;
  city?: string;
  location?: string;
  openingHours: string;
  status?: 'active' | 'pending' | 'suspended';
  verifiedAt?: string;
  rejectionReason?: string;
};

export const DEFAULT_GARAGE_PROFILE: GarageProfileData = {
  garageId: 'Not provided',
  garageName: 'Not provided',
  businessRegNumber: 'Not provided',
  accreditationNumber: 'Not provided',
  phone: 'Not provided',
  mobile: 'Not provided',
  email: 'Not provided',
  address: 'Not provided',
  city: 'Not provided',
  location: 'Not provided',
  openingHours: 'Not provided',
  status: undefined,
  verifiedAt: 'Not provided',
  rejectionReason: undefined,
};

const formatGarageDate = (isoDate?: string | null): string => {
  if (!isoDate) return 'Not provided';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return 'Not provided';
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export const buildGarageProfileFromUser = (
  user: AuthUser | null | undefined
): GarageProfileData => {
  if (!user) return DEFAULT_GARAGE_PROFILE;

  const trimmedCity = (user.city || '').trim();
  const locationParts = [trimmedCity, (user.country || '').trim()].filter(Boolean);
  const trimmedReason = (user.rejectionReason || '').trim();

  return {
    garageId: user.id || user._id || 'Not provided',
    garageName:
      (user.workshopName || user.fullName || user.name || '').trim() ||
      'Not provided',
    businessRegNumber: (user.businessRegNumber || '').trim() || 'Not provided',
    accreditationNumber:
      (user.accreditationNumber || '').trim() || 'Not provided',
    phone: (user.phone || '').trim() || 'Not provided',
    mobile: 'Not provided',
    email: (user.email || '').trim() || 'Not provided',
    address: 'Not provided',
    city: trimmedCity || 'Not provided',
    location: locationParts.length > 0 ? locationParts.join(', ') : 'Not provided',
    openingHours: 'Not provided',
    status: user.status,
    verifiedAt: formatGarageDate(user.verifiedAt),
    rejectionReason: trimmedReason || undefined,
  };
};

const mergeBackendProfile = (
  fallback: GarageProfileData,
  remote: GarageProfile
): GarageProfileData => ({
  ...fallback,
  garageId: remote.id || fallback.garageId,
  garageName:
    (remote.workshopName || remote.displayName || remote.fullName || '').trim() ||
    fallback.garageName,
  businessRegNumber:
    (remote.businessRegNumber || '').trim() || fallback.businessRegNumber,
  accreditationNumber:
    (remote.accreditationNumber || '').trim() || fallback.accreditationNumber,
  phone: (remote.phone || '').trim() || fallback.phone,
  email: (remote.email || '').trim() || fallback.email,
  city: (remote.city || '').trim() || fallback.city,
  location: (remote.city || '').trim() || fallback.location,
  status: remote.status || fallback.status,
  verifiedAt: remote.verifiedAt
    ? formatGarageDate(remote.verifiedAt)
    : fallback.verifiedAt,
  rejectionReason: remote.rejectionReason || fallback.rejectionReason,
});

export interface GarageProfileScreenProps {
  profile?: GarageProfileData;
  unreadNotificationsCount?: number;
  onSaveProfile?: (updated: GarageProfileData) => void;
  onBackPress?: () => void;
  onNotificationsPress?: () => void;
  onNotificationSettingsPress?: () => void;
  onMenuPress?: () => void;
  onViewVehicleRecordsPress?: () => void;
  onAddServiceEntryPress?: () => void;
  onLogoutPress?: () => void;
  onGaragePress?: () => void;
  onVehiclesPress?: () => void;
  onJobsPress?: () => void;
  onBillingPress?: () => void;
}

export const GarageProfileScreen: React.FC<GarageProfileScreenProps> = ({
  profile: initialProfile = DEFAULT_GARAGE_PROFILE,
  unreadNotificationsCount = 0,
  onSaveProfile,
  onBackPress,
  onNotificationsPress,
  onNotificationSettingsPress,
  onMenuPress,
  onViewVehicleRecordsPress,
  onAddServiceEntryPress,
  onLogoutPress,
  onGaragePress,
  onVehiclesPress,
  onJobsPress,
  onBillingPress,
}) => {
  const [profile, setProfile] = useState<GarageProfileData>(initialProfile);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [workshopNameInput, setWorkshopNameInput] = useState<string>('');
  const [brnInput, setBrnInput] = useState<string>('');
  const [phoneInput, setPhoneInput] = useState<string>('');
  const [cityInput, setCityInput] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);

  const syncEditInputs = (p: GarageProfileData) => {
    setWorkshopNameInput(p.garageName === 'Not provided' ? '' : p.garageName);
    setBrnInput(
      !p.businessRegNumber || p.businessRegNumber === 'Not provided'
        ? ''
        : p.businessRegNumber
    );
    setPhoneInput(p.phone === 'Not provided' ? '' : p.phone);
    setCityInput(!p.city || p.city === 'Not provided' ? '' : p.city);
  };

  const loadProfile = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const remote = await garageService.getProfile();
        const merged = mergeBackendProfile(initialProfile, remote);
        setProfile(merged);
        syncEditInputs(merged);
        onSaveProfile?.(merged);
      } catch (err) {
        setProfile(initialProfile);
        syncEditInputs(initialProfile);
        setErrorMsg(
          err instanceof ApiError
            ? err.message
            : 'Showing cached account details — unable to reach server.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [initialProfile, onSaveProfile]
  );

  useEffect(() => {
    loadProfile(false);
  }, []);

  const handleSave = async () => {
    if (saving) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!workshopNameInput.trim()) {
      setErrorMsg('Workshop name is required.');
      return;
    }
    setSaving(true);
    try {
      const updatedRemote = await garageService.updateProfile({
        workshopName: workshopNameInput.trim(),
        businessRegNumber: brnInput.trim(),
        phone: phoneInput.trim() || undefined,
        city: cityInput.trim(),
      });
      const merged = mergeBackendProfile(profile, updatedRemote);
      setProfile(merged);
      syncEditInputs(merged);
      onSaveProfile?.(merged);
      setIsEditing(false);
      setSuccessMsg('Workshop profile updated successfully.');
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Unable to update garage profile right now.'
      );
    } finally {
      setSaving(false);
    }
  };

  const statusLabel = (profile.status || 'pending').toUpperCase();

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
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadProfile(true)}
              tintColor="#0056A2"
            />
          }
        >
          <TouchableOpacity style={styles.backBtn} onPress={() => onBackPress?.()}>
            <Ionicons name="chevron-back" size={18} color="#0056A2" />
            <Text style={styles.backBtnText}>Back to Garage</Text>
          </TouchableOpacity>

          <LinearGradient
            colors={['#003566', '#0056A2']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroCard}
          >
            <View style={styles.heroRow}>
              <View style={styles.avatarCircle}>
                <Ionicons name="business" size={26} color="#ffffff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.heroName}>{profile.garageName}</Text>
                <Text style={styles.heroEmail}>{profile.email}</Text>
                <View style={styles.statusChip}>
                  <Ionicons name="shield-checkmark" size={12} color="#15803d" />
                  <Text style={styles.statusChipText}>{statusLabel}</Text>
                </View>
              </View>
            </View>
          </LinearGradient>

          {loading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color="#0056A2" />
              <Text style={styles.loadingText}>Syncing garage profile...</Text>
            </View>
          ) : null}

          {successMsg ? (
            <View style={styles.successBanner}>
              <Ionicons name="checkmark-circle" size={16} color="#15803d" />
              <Text style={styles.successBannerText}>{successMsg}</Text>
            </View>
          ) : null}

          {errorMsg ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>{errorMsg}</Text>
              <TouchableOpacity onPress={() => loadProfile(false)}>
                <Text style={styles.retryLink}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {profile.rejectionReason ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>
                Verification note: {profile.rejectionReason}
              </Text>
            </View>
          ) : null}

          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>Workshop Details</Text>
              <TouchableOpacity
                onPress={() => {
                  setIsEditing((prev) => !prev);
                  setErrorMsg(null);
                  setSuccessMsg(null);
                }}
              >
                <Text style={styles.editLink}>
                  {isEditing ? 'Cancel' : 'Edit Profile'}
                </Text>
              </TouchableOpacity>
            </View>

            {isEditing ? (
              <View style={{ gap: 10 }}>
                <Text style={styles.label}>Workshop Name *</Text>
                <TextInput
                  style={styles.input}
                  value={workshopNameInput}
                  onChangeText={setWorkshopNameInput}
                  placeholder="Enter workshop name"
                  placeholderTextColor="#94a3b8"
                />

                <Text style={styles.label}>Business Registration Number</Text>
                <TextInput
                  style={styles.input}
                  value={brnInput}
                  onChangeText={setBrnInput}
                  placeholder="e.g. BR-2026-1001"
                  placeholderTextColor="#94a3b8"
                />

                <Text style={styles.label}>Phone Number</Text>
                <TextInput
                  style={styles.input}
                  value={phoneInput}
                  onChangeText={setPhoneInput}
                  placeholder="Enter contact phone"
                  placeholderTextColor="#94a3b8"
                  keyboardType="phone-pad"
                />

                <Text style={styles.label}>City</Text>
                <TextInput
                  style={styles.input}
                  value={cityInput}
                  onChangeText={setCityInput}
                  placeholder="e.g. Colombo"
                  placeholderTextColor="#94a3b8"
                />

                <TouchableOpacity
                  style={[styles.saveBtn, saving ? { opacity: 0.65 } : null]}
                  onPress={handleSave}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Text style={styles.saveBtnText}>Save Workshop Profile</Text>
                  )}
                </TouchableOpacity>
              </View>
            ) : (
              [
                { label: 'Workshop Name', value: profile.garageName },
                {
                  label: 'Business Reg. Number',
                  value: profile.businessRegNumber || 'Not provided',
                },
                {
                  label: 'Accreditation Number',
                  value: profile.accreditationNumber || 'Not provided',
                },
                { label: 'City', value: profile.city || 'Not provided' },
                { label: 'Phone', value: profile.phone || 'Not provided' },
                { label: 'Email', value: profile.email || 'Not provided' },
                { label: 'Account Status', value: statusLabel },
                {
                  label: 'Verified Date',
                  value: profile.verifiedAt || 'Not provided',
                },
              ].map((row) => (
                <View key={row.label} style={styles.kvRow}>
                  <Text style={styles.kvLabel}>{row.label}</Text>
                  <Text style={styles.kvVal}>{row.value}</Text>
                </View>
              ))
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Quick Actions</Text>
            <TouchableOpacity
              style={styles.outlineBtn}
              onPress={() => onViewVehicleRecordsPress?.()}
            >
              <Ionicons name="car-outline" size={16} color="#0056A2" />
              <Text style={styles.outlineBtnText}>View Customer Vehicles</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.outlineBtn}
              onPress={() => onAddServiceEntryPress?.()}
            >
              <Ionicons name="construct-outline" size={16} color="#0056A2" />
              <Text style={styles.outlineBtnText}>Add Service Entry</Text>
            </TouchableOpacity>
            {onNotificationSettingsPress ? (
              <TouchableOpacity
                style={styles.outlineBtn}
                onPress={onNotificationSettingsPress}
              >
                <Ionicons name="notifications-outline" size={16} color="#0056A2" />
                <Text style={styles.outlineBtnText}>
                  Notification &amp; Email Settings
                </Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              style={styles.logoutBtn}
              onPress={() => onLogoutPress?.()}
            >
              <Ionicons name="log-out-outline" size={16} color="#dc2626" />
              <Text style={styles.logoutBtnText}>Log Out</Text>
            </TouchableOpacity>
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
          <Ionicons name="construct-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Jobs</Text>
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
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  backBtnText: { fontSize: 13, fontWeight: '600', color: '#0056A2' },
  heroCard: { borderRadius: 16, padding: 18 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatarCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroName: { fontSize: 19, fontWeight: '800', color: '#ffffff' },
  heroEmail: { fontSize: 12.5, color: '#e0f2fe', marginTop: 2 },
  statusChip: {
    marginTop: 6,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f0fdf4',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusChipText: { fontSize: 10.5, fontWeight: '700', color: '#15803d' },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  loadingText: { fontSize: 12.5, color: '#64748b' },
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
  errorBanner: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 10,
    padding: 12,
    gap: 6,
  },
  errorBannerText: { fontSize: 13, color: '#b91c1c' },
  retryLink: { fontSize: 12.5, fontWeight: '700', color: '#dc2626' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 16,
    gap: 10,
  },
  cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  editLink: { fontSize: 13, fontWeight: '700', color: '#0056A2' },
  kvRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 10,
    gap: 12,
  },
  kvLabel: { fontSize: 12.5, color: '#64748b' },
  kvVal: { fontSize: 13, fontWeight: '700', color: '#0f172a', textAlign: 'right', flex: 1 },
  label: { fontSize: 12, fontWeight: '600', color: '#334155' },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0f172a',
  },
  saveBtn: {
    backgroundColor: '#0056A2',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  saveBtnText: { fontSize: 14, fontWeight: '700', color: '#ffffff' },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    backgroundColor: '#ebf5ff',
    borderRadius: 10,
    paddingVertical: 11,
  },
  outlineBtnText: { fontSize: 13.5, fontWeight: '700', color: '#0056A2' },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#fecaca',
    backgroundColor: '#fef2f2',
    borderRadius: 10,
    paddingVertical: 11,
  },
  logoutBtnText: { fontSize: 13.5, fontWeight: '700', color: '#dc2626' },
  bottomTabBar: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingVertical: 8,
  },
  tabItem: { flex: 1, alignItems: 'center', gap: 3 },
  tabLabel: { fontSize: 11, fontWeight: '600', color: '#64748b' },
});
