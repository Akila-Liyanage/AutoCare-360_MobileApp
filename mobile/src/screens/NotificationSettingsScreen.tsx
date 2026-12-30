import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  notificationsService,
} from '../services/notifications.service';
import { ApiError } from '../types/api.types';
import { NotificationSettings } from '../types/domain.types';
import {
  InlineNotice,
  InlineRefreshBar,
  SkeletonCardList,
} from '../components/ui';

export interface NotificationSettingsScreenProps {
  role: 'owner' | 'garage';
  onBackPress: () => void;
  onMenuPress?: () => void;
  // Owner bottom nav
  onHomePress?: () => void;
  onVehiclesPress?: () => void;
  onRecordsPress?: () => void;
  onProfilePress?: () => void;
  // Garage bottom nav
  onGaragePress?: () => void;
  onGarageVehiclesPress?: () => void;
  onJobsPress?: () => void;
  onBillingPress?: () => void;
}

interface ToggleItem {
  key: keyof NotificationSettings;
  title: string;
  description: string;
}

const IN_APP_TOGGLES: ToggleItem[] = [
  {
    key: 'inAppNotifications',
    title: 'In-app notifications',
    description:
      'Master switch for optional in-app reminders and activity alerts inside AutoCare 360.',
  },
  {
    key: 'serviceReminders',
    title: 'Service, quotation & invoice alerts',
    description:
      'Receive in-app updates for verified service records, quotations, invoices, and QR imports.',
  },
  {
    key: 'documentExpiryAlerts',
    title: 'Document & compliance expiry alerts',
    description:
      'Receive in-app alerts when Insurance, Revenue Licence, or Emission Test dates approach expiry.',
  },
];

const EMAIL_TOGGLES: ToggleItem[] = [
  {
    key: 'emailNotifications',
    title: 'Email notifications',
    description:
      'Master switch for optional AutoCare 360 email notifications sent to your registered email.',
  },
  {
    key: 'serviceEmails',
    title: 'Service, invoice & QR import emails',
    description:
      'Receive email summaries when verified services, invoices, or QR imports are recorded.',
  },
  {
    key: 'quotationEmails',
    title: 'Quotation emails',
    description:
      'Receive email notifications for new service quotations and approval status updates.',
  },
  {
    key: 'transferEmails',
    title: 'Ownership transfer emails',
    description:
      'Receive email updates for vehicle ownership transfer requests and status changes.',
  },
  {
    key: 'documentExpiryEmails',
    title: 'Document expiry reminder emails',
    description:
      'Receive deduplicated email reminders when vehicle compliance documents approach expiry.',
  },
];

export const NotificationSettingsScreen: React.FC<
  NotificationSettingsScreenProps
> = ({
  role,
  onBackPress,
  onMenuPress,
  onHomePress,
  onVehiclesPress,
  onRecordsPress,
  onProfilePress,
  onGaragePress,
  onGarageVehiclesPress,
  onJobsPress,
  onBillingPress,
}) => {
  const [settings, setSettings] = useState<NotificationSettings>(
    DEFAULT_NOTIFICATION_SETTINGS
  );
  const [hasLoadedOnce, setHasLoadedOnce] = useState<boolean>(false);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const hasLoadedOnceRef = useRef<boolean>(false);
  const inFlightRef = useRef<boolean>(false);

  const loadSettings = useCallback(async (isRefresh = false) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    if (isRefresh || hasLoadedOnceRef.current) setIsRefreshing(true);
    else setIsInitialLoading(true);
    setErrorMsg(null);
    try {
      const fetched = await notificationsService.getNotificationSettings();
      setSettings(fetched);
      hasLoadedOnceRef.current = true;
      setHasLoadedOnce(true);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Unable to load notification settings right now.'
      );
    } finally {
      inFlightRef.current = false;
      setIsInitialLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadSettings(false);
  }, [loadSettings]);

  const handleToggle = (key: keyof NotificationSettings, nextValue: boolean) => {
    setSuccessMsg(null);
    setErrorMsg(null);
    setSettings((prev) => ({
      ...prev,
      [key]: nextValue,
    }));
  };

  const handleSave = async () => {
    if (isSaving || isInitialLoading) return;
    setIsSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const saved = await notificationsService.updateNotificationSettings({
        inAppNotifications: settings.inAppNotifications,
        serviceReminders: settings.serviceReminders,
        documentExpiryAlerts: settings.documentExpiryAlerts,
        emailNotifications: settings.emailNotifications,
        serviceEmails: settings.serviceEmails,
        documentExpiryEmails: settings.documentExpiryEmails,
        quotationEmails: settings.quotationEmails,
        transferEmails: settings.transferEmails,
      });
      setSettings(saved);
      setSuccessMsg('Notification and email preferences saved.');
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Unable to save notification settings right now.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const renderToggleList = (
    items: ToggleItem[],
    masterKey: 'inAppNotifications' | 'emailNotifications'
  ) =>
    items.map((item, idx) => {
      const isChildOfDisabledMaster =
        item.key !== masterKey && !settings[masterKey];
      return (
        <View key={item.key}>
          <View
            style={[
              styles.toggleRow,
              isChildOfDisabledMaster ? styles.toggleRowDimmed : null,
            ]}
          >
            <View style={{ flex: 1, gap: 2, paddingRight: 12 }}>
              <Text style={styles.toggleTitle}>{item.title}</Text>
              <Text style={styles.toggleDesc}>{item.description}</Text>
            </View>
            <Switch
              value={settings[item.key]}
              onValueChange={(val) => handleToggle(item.key, val)}
              disabled={isSaving}
              trackColor={{ false: '#cbd5e1', true: '#93c5fd' }}
              thumbColor={settings[item.key] ? '#0056A2' : '#f8fafc'}
              accessibilityLabel={item.title}
            />
          </View>
          {idx < items.length - 1 ? <View style={styles.divider} /> : null}
        </View>
      );
    });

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
            onRefresh={() => loadSettings(true)}
            tintColor="#0056A2"
          />
        }
      >
        <TouchableOpacity style={styles.backBtn} onPress={onBackPress}>
          <Ionicons name="chevron-back" size={18} color="#0056A2" />
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>

        <View style={styles.pageIntro}>
          <Text style={styles.eyebrow}>
            {role === 'garage' ? 'GARAGE PREFERENCES' : 'OWNER PREFERENCES'}
          </Text>
          <Text style={styles.title}>Notification &amp; Email Settings</Text>
          <Text style={styles.subtitle}>
            Control which optional in-app alerts and email updates AutoCare 360 sends for your account.
          </Text>
        </View>

        {isRefreshing && hasLoadedOnce ? (
          <InlineRefreshBar label="Syncing preferences..." />
        ) : null}

        {successMsg ? (
          <InlineNotice
            tone="success"
            message={successMsg}
            onDismiss={() => setSuccessMsg(null)}
          />
        ) : null}

        {errorMsg && hasLoadedOnce ? (
          <InlineNotice
            tone="error"
            message={errorMsg}
            actionLabel="Retry"
            onAction={() => loadSettings(true)}
          />
        ) : null}

        {isInitialLoading && !hasLoadedOnce ? (
          <SkeletonCardList count={2} />
        ) : errorMsg && !hasLoadedOnce ? (
          <View style={styles.stateCard}>
            <Ionicons name="alert-circle-outline" size={28} color="#dc2626" />
            <Text style={styles.stateTitle}>Could not load settings</Text>
            <Text style={styles.stateText}>{errorMsg}</Text>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => loadSettings(false)}
            >
              <Text style={styles.primaryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <View style={styles.sectionHeader}>
                <Ionicons name="notifications-outline" size={17} color="#0056A2" />
                <Text style={styles.sectionTitle}>In-App Notifications</Text>
              </View>
              <View style={styles.divider} />
              {renderToggleList(IN_APP_TOGGLES, 'inAppNotifications')}
            </View>

            <View style={styles.card}>
              <View style={styles.sectionHeader}>
                <Ionicons name="mail-outline" size={17} color="#0056A2" />
                <Text style={styles.sectionTitle}>Email Notifications</Text>
              </View>
              <View style={styles.divider} />
              {renderToggleList(EMAIL_TOGGLES, 'emailNotifications')}
            </View>

            <View style={styles.criticalNoteBox}>
              <Ionicons name="shield-checkmark-outline" size={17} color="#0056A2" />
              <Text style={styles.criticalNoteText}>
                Critical account and security notifications may still be sent even when optional alerts are disabled.
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.primaryBtn, isSaving && { opacity: 0.7 }]}
              onPress={handleSave}
              disabled={isSaving}
              activeOpacity={0.85}
            >
              {isSaving ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle-outline" size={17} color="#ffffff" />
                  <Text style={styles.primaryBtnText}>Save Preferences</Text>
                </>
              )}
            </TouchableOpacity>
          </>
        )}
      </ScrollView>

      {role === 'garage' ? (
        <View style={styles.bottomTabBar}>
          <TouchableOpacity style={styles.tabItem} onPress={() => onGaragePress?.()}>
            <Ionicons name="home-outline" size={20} color="#64748b" />
            <Text style={styles.tabLabel}>Garage</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.tabItem}
            onPress={() => onGarageVehiclesPress?.()}
          >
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
      ) : (
        <View style={styles.bottomTabBar}>
          <TouchableOpacity style={styles.tabItem} onPress={() => onHomePress?.()}>
            <Ionicons name="home-outline" size={20} color="#64748b" />
            <Text style={styles.tabLabel}>Home</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.tabItem} onPress={() => onVehiclesPress?.()}>
            <Ionicons name="car-outline" size={20} color="#64748b" />
            <Text style={styles.tabLabel}>Vehicles</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.tabItem} onPress={() => onRecordsPress?.()}>
            <Ionicons name="document-text-outline" size={20} color="#64748b" />
            <Text style={styles.tabLabel}>Records</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.tabItem} onPress={() => onProfilePress?.()}>
            <Ionicons name="person-outline" size={20} color="#64748b" />
            <Text style={styles.tabLabel}>Profile</Text>
          </TouchableOpacity>
        </View>
      )}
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
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  backBtnText: { fontSize: 13.5, fontWeight: '700', color: '#0056A2' },
  pageIntro: { gap: 3 },
  eyebrow: { fontSize: 11, fontWeight: '700', color: '#0056A2', letterSpacing: 0.7 },
  title: { fontSize: 22, fontWeight: '800', color: '#0f172a' },
  subtitle: { fontSize: 12.5, color: '#64748b', lineHeight: 18 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingBottom: 10,
  },
  sectionTitle: { fontSize: 14.5, fontWeight: '800', color: '#0f172a' },
  divider: { height: 1, backgroundColor: '#f1f5f9' },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
  },
  toggleRowDimmed: { opacity: 0.6 },
  toggleTitle: { fontSize: 13.5, fontWeight: '700', color: '#0f172a' },
  toggleDesc: { fontSize: 12, color: '#64748b', lineHeight: 17 },
  criticalNoteBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#ebf5ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 12,
    padding: 12,
  },
  criticalNoteText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: '#004684',
    fontWeight: '600',
  },
  primaryBtn: {
    width: '100%',
    minHeight: 46,
    backgroundColor: '#0056A2',
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  primaryBtnText: { fontSize: 14, fontWeight: '700', color: '#ffffff' },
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

export default NotificationSettingsScreen;
