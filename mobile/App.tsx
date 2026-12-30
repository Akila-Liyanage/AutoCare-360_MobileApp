import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  StyleSheet,
  View,
  ActivityIndicator,
  Text,
  Image,
  TouchableOpacity,
  BackHandler,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { AuthStack } from './src/navigation/AuthStack';
import { OwnerHomeScreen } from './src/screens/OwnerHomeScreen';
import { VehicleItem, VehiclesScreen } from './src/screens/VehiclesScreen';
import { AddVehicleScreen } from './src/screens/AddVehicleScreen';
import { VehicleDetailScreen } from './src/screens/VehicleDetailScreen';
import { RecordsScreen } from './src/screens/RecordsScreen';
import { MaintenanceHistoryScreen } from './src/screens/MaintenanceHistoryScreen';
import { OwnerAddManualServiceScreen } from './src/screens/OwnerAddManualServiceScreen';
import { OwnerQrImportScreen } from './src/screens/OwnerQrImportScreen';
import { TransferVehicleRecordsScreen } from './src/screens/TransferVehicleRecordsScreen';
import { ExpenseTrackingScreen } from './src/screens/ExpenseTrackingScreen';
import { ItemizedExpenseLedgerScreen } from './src/screens/ItemizedExpenseLedgerScreen';
import { AddExpenseScreen } from './src/screens/AddExpenseScreen';
import { VehicleDocumentsScreen } from './src/screens/VehicleDocumentsScreen';
import { OwnerQuotationsScreen } from './src/screens/OwnerQuotationsScreen';
import {
  Expense,
  ShareLink,
  ShareLinkCreateResult,
  vehicleToVehicleItem,
} from './src/types/domain.types';
import { vehiclesService } from './src/services/vehicles.service';
import { notificationsService } from './src/services/notifications.service';
import { SecureSharingHubScreen } from './src/screens/SecureSharingHubScreen';
import {
  SecureLinkRecipientScreen,
  SecureLinkStep1Data,
} from './src/screens/SecureLinkRecipientScreen';
import {
  SecureLinkProtectionScreen,
  SecureLinkStep2Data,
} from './src/screens/SecureLinkProtectionScreen';
import { SecureLinkReadyScreen } from './src/screens/SecureLinkReadyScreen';
import {
  QrConfigData,
  QrConfigureScreen,
} from './src/screens/QrConfigureScreen';
import { QrReadyScreen } from './src/screens/QrReadyScreen';
import {
  AccessLevelScreen,
  AccessLevelStep1Data,
} from './src/screens/AccessLevelScreen';
import {
  SelectedRecordsScreen,
  SelectedRecordsStep2Data,
} from './src/screens/SelectedRecordsScreen';
import { ReviewPermissionScreen } from './src/screens/ReviewPermissionScreen';
import { AccessGrantedScreen } from './src/screens/AccessGrantedScreen';
import { ProtectedSharingOverviewScreen } from './src/screens/ProtectedSharingOverviewScreen';
import {
  ProtectedViewingSetupScreen,
  ProtectedViewingStep1Data,
} from './src/screens/ProtectedViewingSetupScreen';
import {
  DataVisibilityScreen,
  ProtectedViewingStep2Data,
} from './src/screens/DataVisibilityScreen';
import { ProtectedPassportViewerScreen } from './src/screens/ProtectedPassportViewerScreen';
import { ProtectedAccessReadyScreen } from './src/screens/ProtectedAccessReadyScreen';
import { AIHealthPassportScreen } from './src/screens/AIHealthPassportScreen';
import { HealthMetricsScreen } from './src/screens/HealthMetricsScreen';
import { MaintenanceForecastScreen } from './src/screens/MaintenanceForecastScreen';
import { TrustScoreTrendScreen } from './src/screens/TrustScoreTrendScreen';
import { WhyThisScoreScreen } from './src/screens/WhyThisScoreScreen';
import { SourcesUpdatesScreen } from './src/screens/SourcesUpdatesScreen';
import { UpcomingMaintenanceScreen } from './src/screens/UpcomingMaintenanceScreen';
import { RecommendationsScreen } from './src/screens/RecommendationsScreen';
import { NotificationsScreen } from './src/screens/NotificationsScreen';
import { NotificationSettingsScreen } from './src/screens/NotificationSettingsScreen';
import {
  CreateNotificationScreen,
  NotificationDraftData,
} from './src/screens/CreateNotificationScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import {
  buildOwnerProfileFromUser,
  DEFAULT_OWNER_PROFILE,
  EditProfileScreen,
  OwnerProfileData,
} from './src/screens/EditProfileScreen';
import { AdminDashboardScreen } from './src/screens/AdminDashboardScreen';
import { AdminUsersScreen } from './src/screens/AdminUsersScreen';
import { AdminGarageVerificationScreen } from './src/screens/AdminGarageVerificationScreen';
import { AdminNotificationsScreen } from './src/screens/AdminNotificationsScreen';
import { AdminAuditLogsScreen } from './src/screens/AdminAuditLogsScreen';
import { GarageOverviewScreen } from './src/screens/GarageOverviewScreen';
import { GarageDocumentsScreen } from './src/screens/GarageDocumentsScreen';
import { GarageSharingScreen } from './src/screens/GarageSharingScreen';
import { GarageAuditLogsScreen } from './src/screens/GarageAuditLogsScreen';
import {
  buildGarageProfileFromUser,
  DEFAULT_GARAGE_PROFILE,
  GarageProfileData,
  GarageProfileScreen,
} from './src/screens/GarageProfileScreen';
import {
  GarageVehicleRecord,
  GarageVehicleRecordsScreen,
} from './src/screens/GarageVehicleRecordsScreen';
import { GarageVehiclePassportScreen } from './src/screens/GarageVehiclePassportScreen';
import { GarageVehicleServiceHistoryScreen } from './src/screens/GarageVehicleServiceHistoryScreen';
import { GarageOwnershipInfoScreen } from './src/screens/GarageOwnershipInfoScreen';
import { GarageExpensesScreen } from './src/screens/GarageExpensesScreen';
import {
  GarageServiceRecord,
  GarageServiceRecordDetailScreen,
  serviceRecordToGarageDetail,
} from './src/screens/GarageServiceRecordDetailScreen';
import {
  GarageOcrReviewScreen,
  OcrReviewDraftData,
} from './src/screens/GarageOcrReviewScreen';
import {
  AddMaintenanceStep1Screen,
  MaintenanceStep1Data,
} from './src/screens/AddMaintenanceStep1Screen';
import {
  AddMaintenanceStep2Screen,
  MaintenanceStep2Data,
} from './src/screens/AddMaintenanceStep2Screen';
import {
  AddMaintenanceStep3Screen,
  MaintenanceStep3Data,
  PreparedMaintenanceRecord,
} from './src/screens/AddMaintenanceStep3Screen';
import {
  GenerateQuotationScreen,
  PreparedQuotation,
  QuotationFormData,
} from './src/screens/GenerateQuotationScreen';
import {
  GenerateInvoiceStep1Screen,
  InvoiceStep1Data,
} from './src/screens/GenerateInvoiceStep1Screen';
import {
  GenerateInvoiceStep2Screen,
  InvoiceStep2Data,
  PreparedInvoice,
} from './src/screens/GenerateInvoiceStep2Screen';
import { GarageInvoiceHistoryScreen } from './src/screens/GarageInvoiceHistoryScreen';
import { GarageNotificationsScreen } from './src/screens/GarageNotificationsScreen';
import { LogoutConfirmation } from './src/components/LogoutConfirmation';
import { AppErrorBoundary } from './src/components/AppErrorBoundary';
import { OwnerMenuDrawer } from './src/components/OwnerMenuDrawer';
import { GarageMenuDrawer } from './src/components/GarageMenuDrawer';
import {
  AdminMenuDestination,
  AdminMenuDrawer,
} from './src/components/AdminMenuDrawer';

type OwnerScreen =
  | 'home'
  | 'vehicles'
  | 'addVehicle'
  | 'editVehicle'
  | 'viewVehicle'
  | 'ownerQuotations'
  | 'sharingHub'
  | 'secureLinkRecipient'
  | 'secureLinkProtection'
  | 'secureLinkReady'
  | 'qrConfigure'
  | 'qrReady'
  | 'accessLevel'
  | 'selectedRecords'
  | 'reviewPermission'
  | 'accessGranted'
  | 'protectedSharingOverview'
  | 'protectedViewingSetup'
  | 'dataVisibility'
  | 'protectedPassportViewer'
  | 'protectedAccessReady'
  | 'healthPassport'
  | 'healthMetrics'
  | 'maintenanceForecast'
  | 'trustScoreTrend'
  | 'whyThisScore'
  | 'sourcesUpdates'
  | 'upcomingMaintenance'
  | 'recommendations'
  | 'records'
  | 'ownerQrImport'
  | 'maintenanceHistory'
  | 'addManualService'
  | 'transferVehicleRecords'
  | 'expenseTracking'
  | 'itemizedExpenseLedger'
  | 'addExpense'
  | 'editExpense'
  | 'vehicleDocuments'
  | 'notifications'
  | 'notificationSettings'
  | 'createNotification'
  | 'profile'
  | 'editProfile';
type GarageScreen =
  | 'overview'
  | 'garageProfile'
  | 'garageNotifications'
  | 'garageNotificationSettings'
  | 'vehicleRecords'
  | 'vehiclePassport'
  | 'vehicleServiceHistory'
  | 'ownershipInfo'
  | 'garageExpenses'
  | 'garageDocuments'
  | 'garageSharing'
  | 'garageAuditLogs'
  | 'serviceRecordDetail'
  | 'ocrReview'
  | 'maintenanceStep1'
  | 'maintenanceStep2'
  | 'maintenanceStep3'
  | 'quotation'
  | 'invoiceStep1'
  | 'invoiceStep2'
  | 'invoiceHistory';

type GarageNotificationsOrigin = Exclude<GarageScreen, 'garageNotifications'>;
type AdminScreen = AdminMenuDestination;

function AuthenticatedRoleNavigator() {
  const { user, logout, updateProfile } = useAuth();
  const [ownerScreen, setOwnerScreen] = useState<OwnerScreen>('home');
  const [garageScreen, setGarageScreen] = useState<GarageScreen>('overview');
  const [garageProfile, setGarageProfile] = useState<GarageProfileData>(
    DEFAULT_GARAGE_PROFILE
  );
  const [garageVehicles, setGarageVehicles] = useState<GarageVehicleRecord[]>([]);
  const [selectedGarageVehicle, setSelectedGarageVehicle] =
    useState<GarageVehicleRecord | null>(null);
  const [selectedGarageServiceRecordId, setSelectedGarageServiceRecordId] =
    useState<string | null>(null);
  const [selectedGarageServiceRecord, setSelectedGarageServiceRecord] =
    useState<GarageServiceRecord | null>(null);
  const [garageServiceRecordOrigin, setGarageServiceRecordOrigin] = useState<
    'overview' | 'vehicleServiceHistory'
  >('overview');
  const [ocrReviewDraft, setOcrReviewDraft] =
    useState<OcrReviewDraftData | null>(null);
  const [maintenanceStep1Draft, setMaintenanceStep1Draft] =
    useState<MaintenanceStep1Data | null>(null);
  const [maintenanceStep2Draft, setMaintenanceStep2Draft] =
    useState<MaintenanceStep2Data | null>(null);
  const [maintenanceStep3Draft, setMaintenanceStep3Draft] =
    useState<MaintenanceStep3Data | null>(null);
  const [, setPreparedMaintenanceRecord] =
    useState<PreparedMaintenanceRecord | null>(null);
  const [quotationDraft, setQuotationDraft] =
    useState<QuotationFormData | null>(null);
  const [preparedQuotation, setPreparedQuotation] =
    useState<PreparedQuotation | null>(null);
  const [invoiceStep1Draft, setInvoiceStep1Draft] =
    useState<InvoiceStep1Data | null>(null);
  const [invoiceStep2Draft, setInvoiceStep2Draft] =
    useState<InvoiceStep2Data | null>(null);
  const [, setPreparedInvoice] = useState<PreparedInvoice | null>(null);
  const [ownerProfile, setOwnerProfile] = useState<OwnerProfileData>(DEFAULT_OWNER_PROFILE);
  const [vehicles, setVehicles] = useState<VehicleItem[]>([]);
  const [selectedVehicle, setSelectedVehicle] = useState<VehicleItem | null>(null);
  const [selectedShareLink, setSelectedShareLink] = useState<ShareLink | null>(null);
  const [editVehicleOrigin, setEditVehicleOrigin] = useState<'viewVehicle' | 'transferVehicleRecords'>('viewVehicle');
  const [manualServiceOrigin, setManualServiceOrigin] = useState<'records' | 'maintenanceHistory' | 'viewVehicle'>('records');
  const [qrImportOrigin, setQrImportOrigin] = useState<'records' | 'maintenanceHistory' | 'viewVehicle'>('records');
  const [notificationSettingsOrigin, setNotificationSettingsOrigin] = useState<'notifications' | 'profile'>('notifications');
  const [garageNotificationSettingsOrigin, setGarageNotificationSettingsOrigin] = useState<'garageNotifications' | 'garageProfile'>('garageNotifications');
  const [addExpenseOrigin, setAddExpenseOrigin] = useState<'expenseTracking' | 'itemizedExpenseLedger'>('expenseTracking');
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [vehicleDocumentsOrigin, setVehicleDocumentsOrigin] = useState<'viewVehicle' | 'records' | 'home'>('records');
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState<number>(0);
  const unreadInFlightRef = useRef<boolean>(false);
  const [notificationDraft, setNotificationDraft] = useState<NotificationDraftData | null>(null);
  const [secureLinkStep1Draft, setSecureLinkStep1Draft] =
    useState<SecureLinkStep1Data | null>(null);
  const [secureLinkStep2Draft, setSecureLinkStep2Draft] =
    useState<SecureLinkStep2Data | null>(null);
  const [createdSecureLink, setCreatedSecureLink] =
    useState<ShareLinkCreateResult | null>(null);
  const [qrConfigDraft, setQrConfigDraft] = useState<QrConfigData | null>(null);
  const [createdQrShare, setCreatedQrShare] =
    useState<ShareLinkCreateResult | null>(null);
  const [accessLevelStep1Draft, setAccessLevelStep1Draft] =
    useState<AccessLevelStep1Data | null>(null);
  const [selectedRecordsStep2Draft, setSelectedRecordsStep2Draft] =
    useState<SelectedRecordsStep2Data | null>(null);
  const [createdAccessShare, setCreatedAccessShare] =
    useState<ShareLinkCreateResult | null>(null);
  const [protectedViewingStep1Draft, setProtectedViewingStep1Draft] =
    useState<ProtectedViewingStep1Data | null>(null);
  const [protectedViewingStep2Draft, setProtectedViewingStep2Draft] =
    useState<ProtectedViewingStep2Data | null>(null);
  const [createdProtectedShare, setCreatedProtectedShare] =
    useState<ShareLinkCreateResult | null>(null);
  const [protectedViewerLiveToken, setProtectedViewerLiveToken] =
    useState<string | null>(null);
  const [maintenanceForecastOrigin, setMaintenanceForecastOrigin] =
    useState<'healthPassport' | 'healthMetrics'>('healthPassport');
  const [whyThisScoreOrigin, setWhyThisScoreOrigin] =
    useState<'healthPassport' | 'trustScoreTrend'>('trustScoreTrend');
  const [sourcesUpdatesOrigin, setSourcesUpdatesOrigin] =
    useState<'whyThisScore' | 'healthPassport'>('whyThisScore');
  const [maintenanceHistoryOrigin, setMaintenanceHistoryOrigin] =
    useState<'records' | 'viewVehicle'>('records');
  const [expenseTrackingOrigin, setExpenseTrackingOrigin] =
    useState<'viewVehicle' | 'records'>('records');
  const [ownerMenuVisible, setOwnerMenuVisible] = useState<boolean>(false);
  const [garageMenuVisible, setGarageMenuVisible] = useState<boolean>(false);
  const [adminScreen, setAdminScreen] = useState<AdminScreen>('adminDashboard');
  const [adminMenuVisible, setAdminMenuVisible] = useState<boolean>(false);
  const [garageNotificationsOrigin, setGarageNotificationsOrigin] =
    useState<GarageNotificationsOrigin>('overview');
  const [showLogout, setShowLogout] = useState<boolean>(false);
  const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  const handleVehiclesLoaded = useCallback((loaded: VehicleItem[]) => {
    setVehicles(loaded);
    setSelectedVehicle((prev) =>
      prev ? loaded.find((v) => v.id === prev.id) ?? loaded[0] ?? null : loaded[0] ?? null
    );
  }, []);

  const handleVehicleUpdated = useCallback((updated: VehicleItem) => {
    setSelectedVehicle(updated);
    setVehicles((prev) =>
      prev.map((v) => (v.id === updated.id ? updated : v))
    );
  }, []);

  const handleGarageVehiclesLoaded = useCallback((list: GarageVehicleRecord[]) => {
    setGarageVehicles(list);
  }, []);

  // Hydrate Owner & Garage profiles when authenticated user changes (no network fetch here)
  useEffect(() => {
    if (!user) {
      setOwnerProfile(DEFAULT_OWNER_PROFILE);
      setGarageProfile(DEFAULT_GARAGE_PROFILE);
      setVehicles([]);
      setSelectedVehicle(null);
      setSelectedShareLink(null);
      setEditingExpense(null);
      setCreatedSecureLink(null);
      setCreatedQrShare(null);
      setCreatedAccessShare(null);
      setCreatedProtectedShare(null);
      setProtectedViewerLiveToken(null);
      return;
    }

    if (user.role === 'owner') {
      setOwnerProfile(buildOwnerProfileFromUser(user));
    } else if (user.role === 'garage') {
      setGarageProfile(buildGarageProfileFromUser(user));
    }
  }, [user]);

  // Pre-warm Owner vehicles ONCE per authenticated owner session (not on profile edits/rerenders)
  useEffect(() => {
    if (!user?.id || user.role !== 'owner') {
      return;
    }
    let active = true;
    vehiclesService
      .getVehicles()
      .then((list) => {
        if (!active) return;
        handleVehiclesLoaded(list.map(vehicleToVehicleItem));
      })
      .catch(() => {
        // Individual screens handle loading/error/retry states
      });
    return () => {
      active = false;
    };
  }, [user?.id, user?.role, handleVehiclesLoaded]);

  // Lightweight live unread notification count fetch (session start + foreground resume; no polling)
  const refreshUnreadCount = useCallback(async () => {
    if (
      !user?.id ||
      (user.role !== 'owner' && user.role !== 'garage' && user.role !== 'admin')
    ) {
      setUnreadNotificationsCount(0);
      return;
    }
    if (unreadInFlightRef.current) return;
    unreadInFlightRef.current = true;
    try {
      const count = await notificationsService.getUnreadCount();
      setUnreadNotificationsCount(count);
    } catch {
      // Non-blocking: notification screens will refresh count on entry
    } finally {
      unreadInFlightRef.current = false;
    }
  }, [user?.id, user?.role]);

  useEffect(() => {
    refreshUnreadCount();
  }, [refreshUnreadCount]);

  useEffect(() => {
    if (
      !user?.id ||
      (user.role !== 'owner' && user.role !== 'garage' && user.role !== 'admin')
    ) {
      return;
    }
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        refreshUnreadCount();
      }
    });
    return () => sub.remove();
  }, [user?.id, user?.role, refreshUnreadCount]);

  const handleConfirmLogout = async () => {
    setIsLoggingOut(true);
    setLogoutError(null);
    try {
      await logout();
      setShowLogout(false);
      setOwnerScreen('home');
      setSecureLinkStep1Draft(null);
      setSecureLinkStep2Draft(null);
      setCreatedSecureLink(null);
      setQrConfigDraft(null);
      setCreatedQrShare(null);
      setAccessLevelStep1Draft(null);
      setSelectedRecordsStep2Draft(null);
      setCreatedAccessShare(null);
      setProtectedViewingStep1Draft(null);
      setProtectedViewingStep2Draft(null);
      setCreatedProtectedShare(null);
      setProtectedViewerLiveToken(null);
      setMaintenanceForecastOrigin('healthPassport');
      setWhyThisScoreOrigin('trustScoreTrend');
      setSourcesUpdatesOrigin('whyThisScore');
      setMaintenanceHistoryOrigin('records');
      setExpenseTrackingOrigin('records');
      setOwnerMenuVisible(false);
      setGarageMenuVisible(false);
      setAdminMenuVisible(false);
      setAdminScreen('adminDashboard');
      setGarageNotificationsOrigin('overview');
      setGarageScreen('overview');
      setUnreadNotificationsCount(0);
      setQrImportOrigin('records');
      setNotificationSettingsOrigin('notifications');
      setGarageNotificationSettingsOrigin('garageNotifications');
      setOwnerProfile(DEFAULT_OWNER_PROFILE);
      setGarageProfile(DEFAULT_GARAGE_PROFILE);
      setVehicles([]);
      setSelectedVehicle(null);
      setSelectedShareLink(null);
      setEditingExpense(null);
      setVehicleDocumentsOrigin('records');
      setNotificationDraft(null);
      setGarageVehicles([]);
      setSelectedGarageVehicle(null);
      setSelectedGarageServiceRecordId(null);
      setSelectedGarageServiceRecord(null);
      setGarageServiceRecordOrigin('overview');
      setOcrReviewDraft(null);
      setMaintenanceStep1Draft(null);
      setMaintenanceStep2Draft(null);
      setMaintenanceStep3Draft(null);
      setPreparedMaintenanceRecord(null);
      setQuotationDraft(null);
      setPreparedQuotation(null);
      setInvoiceStep1Draft(null);
      setInvoiceStep2Draft(null);
      setPreparedInvoice(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to log out. Please try again.';
      setLogoutError(msg);
    } finally {
      setIsLoggingOut(false);
    }
  };

  // Android hardware Back button handling:
  // 1) close LogoutConfirmation modal
  // 2) close open role menu drawer
  // 3) navigate logically up the active role's screen hierarchy
  // 4) allow normal OS exit on root role screens ('home', 'overview', 'adminDashboard', 'login')
  useEffect(() => {
    const onBackPress = (): boolean => {
      if (showLogout) {
        if (!isLoggingOut) {
          setLogoutError(null);
          setShowLogout(false);
        }
        return true;
      }
      if (ownerMenuVisible) {
        setOwnerMenuVisible(false);
        return true;
      }
      if (garageMenuVisible) {
        setGarageMenuVisible(false);
        return true;
      }
      if (adminMenuVisible) {
        setAdminMenuVisible(false);
        return true;
      }

      const activeRole = user?.role;

      if (activeRole === 'owner') {
        if (ownerScreen === 'home') return false;
        switch (ownerScreen) {
          case 'editProfile':
            setOwnerScreen('profile');
            return true;
          case 'addVehicle':
          case 'viewVehicle':
            setOwnerScreen('vehicles');
            return true;
          case 'editVehicle':
            setOwnerScreen(editVehicleOrigin);
            return true;
          case 'ownerQuotations':
            setOwnerScreen('viewVehicle');
            return true;
          case 'addManualService':
            setOwnerScreen(manualServiceOrigin);
            return true;
          case 'addExpense':
            setOwnerScreen(addExpenseOrigin);
            return true;
          case 'editExpense':
            setEditingExpense(null);
            setOwnerScreen('itemizedExpenseLedger');
            return true;
          case 'vehicleDocuments':
            setOwnerScreen(vehicleDocumentsOrigin);
            return true;
          case 'maintenanceHistory':
            setOwnerScreen(
              maintenanceHistoryOrigin === 'viewVehicle' ? 'viewVehicle' : 'records'
            );
            return true;
          case 'expenseTracking':
            setOwnerScreen(
              expenseTrackingOrigin === 'viewVehicle' ? 'viewVehicle' : 'records'
            );
            return true;
          case 'itemizedExpenseLedger':
            setOwnerScreen('expenseTracking');
            return true;
          case 'transferVehicleRecords':
            setOwnerScreen(selectedVehicle ? 'viewVehicle' : 'records');
            return true;
          case 'createNotification':
            setOwnerScreen('notifications');
            return true;
          case 'notificationSettings':
            setOwnerScreen(notificationSettingsOrigin);
            return true;
          case 'ownerQrImport':
            setOwnerScreen(qrImportOrigin);
            return true;
          case 'secureLinkRecipient':
          case 'qrConfigure':
          case 'accessLevel':
          case 'protectedSharingOverview':
            setOwnerScreen('sharingHub');
            return true;
          case 'secureLinkProtection':
            setOwnerScreen('secureLinkRecipient');
            return true;
          case 'secureLinkReady':
            setOwnerScreen('sharingHub');
            return true;
          case 'qrReady':
            setOwnerScreen('sharingHub');
            return true;
          case 'selectedRecords':
            setOwnerScreen('accessLevel');
            return true;
          case 'reviewPermission':
            setOwnerScreen('selectedRecords');
            return true;
          case 'accessGranted':
            setOwnerScreen('sharingHub');
            return true;
          case 'protectedViewingSetup':
            setOwnerScreen('protectedSharingOverview');
            return true;
          case 'dataVisibility':
            setOwnerScreen('protectedViewingSetup');
            return true;
          case 'protectedPassportViewer':
            if (protectedViewerLiveToken) {
              setProtectedViewerLiveToken(null);
              setOwnerScreen('protectedAccessReady');
            } else {
              setOwnerScreen('dataVisibility');
            }
            return true;
          case 'protectedAccessReady':
            setOwnerScreen('protectedSharingOverview');
            return true;
          case 'sharingHub':
            setOwnerScreen(selectedVehicle ? 'viewVehicle' : 'vehicles');
            return true;
          case 'healthMetrics':
          case 'trustScoreTrend':
            setOwnerScreen('healthPassport');
            return true;
          case 'maintenanceForecast':
            setOwnerScreen(maintenanceForecastOrigin);
            return true;
          case 'whyThisScore':
            setOwnerScreen(whyThisScoreOrigin);
            return true;
          case 'sourcesUpdates':
            setOwnerScreen(sourcesUpdatesOrigin);
            return true;
          case 'upcomingMaintenance':
            setOwnerScreen('maintenanceForecast');
            return true;
          case 'recommendations':
            setOwnerScreen('upcomingMaintenance');
            return true;
          default:
            setOwnerScreen('home');
            return true;
        }
      }

      if (activeRole === 'garage') {
        if (garageScreen === 'overview') return false;
        switch (garageScreen) {
          case 'garageNotifications':
            setGarageScreen(garageNotificationsOrigin);
            return true;
          case 'garageNotificationSettings':
            setGarageScreen(garageNotificationSettingsOrigin);
            return true;
          case 'invoiceHistory':
            setGarageScreen('overview');
            return true;
          case 'invoiceStep2':
            setGarageScreen('invoiceStep1');
            return true;
          case 'maintenanceStep3':
            setGarageScreen('maintenanceStep2');
            return true;
          case 'maintenanceStep2':
            setGarageScreen('maintenanceStep1');
            return true;
          case 'maintenanceStep1':
            setGarageScreen('vehicleRecords');
            return true;
          case 'vehicleServiceHistory':
          case 'ownershipInfo':
            setGarageScreen('vehiclePassport');
            return true;
          case 'vehiclePassport':
            setGarageScreen('vehicleRecords');
            return true;
          case 'serviceRecordDetail':
            setGarageScreen(garageServiceRecordOrigin);
            return true;
          default:
            setGarageScreen('overview');
            return true;
        }
      }

      if (activeRole === 'admin') {
        if (adminScreen === 'adminDashboard') return false;
        setAdminScreen('adminDashboard');
        return true;
      }

      return false;
    };

    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      onBackPress
    );
    return () => subscription.remove();
  }, [
    showLogout,
    isLoggingOut,
    ownerMenuVisible,
    garageMenuVisible,
    adminMenuVisible,
    user?.role,
    ownerScreen,
    garageScreen,
    adminScreen,
    editVehicleOrigin,
    manualServiceOrigin,
    addExpenseOrigin,
    vehicleDocumentsOrigin,
    maintenanceHistoryOrigin,
    expenseTrackingOrigin,
    selectedVehicle,
    selectedShareLink,
    protectedViewerLiveToken,
    maintenanceForecastOrigin,
    whyThisScoreOrigin,
    sourcesUpdatesOrigin,
    garageNotificationsOrigin,
    garageServiceRecordOrigin,
    qrImportOrigin,
    notificationSettingsOrigin,
    garageNotificationSettingsOrigin,
  ]);

  const role = user?.role;
  if (role === 'owner') {
      const renderOwnerScreen = (): React.ReactNode => {
      if (ownerScreen === 'editProfile') {
        return (
          <EditProfileScreen
            initialProfile={ownerProfile}
            unreadNotificationsCount={unreadNotificationsCount}
            onBack={() => setOwnerScreen('profile')}
            onCancel={() => setOwnerScreen('profile')}
            onSave={async (updatedProfile) => {
              const regionParts = updatedProfile.primaryRegion
                .split(',')
                .map((part) => part.trim())
                .filter((part) => Boolean(part) && part !== 'Not provided');
              const updatedUser = await updateProfile({
                fullName: updatedProfile.fullName,
                phone: updatedProfile.phone,
                preferredLanguage:
                  updatedProfile.preferredLanguage !== 'Not provided'
                    ? updatedProfile.preferredLanguage
                    : undefined,
                city: regionParts[0],
                country: regionParts[1],
              });
              setOwnerProfile(buildOwnerProfileFromUser(updatedUser));
              setOwnerScreen('profile');
            }}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onRecordsPress={() => setOwnerScreen('records')}
            onProfilePress={() => setOwnerScreen('profile')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'editVehicle') {
        return (
          <AddVehicleScreen
            mode="edit"
            initialVehicle={selectedVehicle}
            ownerProfile={ownerProfile}
            unreadNotificationsCount={unreadNotificationsCount}
            onBack={() => setOwnerScreen(editVehicleOrigin)}
            onCancel={() => setOwnerScreen(editVehicleOrigin)}
            onSave={(updatedVehicle) => {
              setVehicles((prev) =>
                prev.map((v) => (v.id === updatedVehicle.id ? updatedVehicle : v))
              );
              setSelectedVehicle(updatedVehicle);
              setOwnerScreen(editVehicleOrigin);
            }}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onRecordsPress={() => setOwnerScreen('records')}
            onProfilePress={() => setOwnerScreen('profile')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'addVehicle') {
        return (
          <AddVehicleScreen
            mode="create"
            ownerProfile={ownerProfile}
            unreadNotificationsCount={unreadNotificationsCount}
            onBack={() => setOwnerScreen('vehicles')}
            onCancel={() => setOwnerScreen('vehicles')}
            onSave={(newVehicle) => {
              setVehicles((prev) => [newVehicle, ...prev]);
              setSelectedVehicle(newVehicle);
              setOwnerScreen('vehicles');
            }}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onRecordsPress={() => setOwnerScreen('records')}
            onProfilePress={() => setOwnerScreen('profile')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'ownerQuotations') {
        return (
          <OwnerQuotationsScreen
            vehicle={selectedVehicle ?? vehicles[0] ?? null}
            onBack={() => setOwnerScreen('viewVehicle')}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onRecordsPress={() => setOwnerScreen('records')}
            onProfilePress={() => setOwnerScreen('profile')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'addManualService') {
        return (
          <OwnerAddManualServiceScreen
            selectedVehicle={selectedVehicle}
            vehicles={vehicles}
            onBack={() => setOwnerScreen(manualServiceOrigin)}
            onSuccess={() => setOwnerScreen(manualServiceOrigin)}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onRecordsPress={() => setOwnerScreen('records')}
            onProfilePress={() => setOwnerScreen('profile')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'editExpense') {
        return (
          <AddExpenseScreen
            mode="edit"
            initialExpense={editingExpense}
            selectedVehicle={selectedVehicle}
            vehicles={vehicles}
            unreadNotificationsCount={unreadNotificationsCount}
            onBack={() => {
              setEditingExpense(null);
              setOwnerScreen('itemizedExpenseLedger');
            }}
            onSuccess={() => {
              setEditingExpense(null);
              setOwnerScreen('itemizedExpenseLedger');
            }}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onRecordsPress={() => setOwnerScreen('records')}
            onProfilePress={() => setOwnerScreen('profile')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'addExpense') {
        return (
          <AddExpenseScreen
            mode="create"
            selectedVehicle={selectedVehicle}
            vehicles={vehicles}
            unreadNotificationsCount={unreadNotificationsCount}
            onBack={() => setOwnerScreen(addExpenseOrigin)}
            onSuccess={() => setOwnerScreen(addExpenseOrigin)}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onRecordsPress={() => setOwnerScreen('records')}
            onProfilePress={() => setOwnerScreen('profile')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'vehicleDocuments') {
        return (
          <VehicleDocumentsScreen
            vehicle={selectedVehicle}
            vehicles={vehicles}
            unreadNotificationsCount={unreadNotificationsCount}
            onBack={() => setOwnerScreen(vehicleDocumentsOrigin)}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onRecordsPress={() => setOwnerScreen('records')}
            onProfilePress={() => setOwnerScreen('profile')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'recommendations') {
        return (
          <RecommendationsScreen
            selectedVehicle={selectedVehicle}
            onBackPress={() => setOwnerScreen('upcomingMaintenance')}
            onMaintenanceForecastPress={() =>
              setOwnerScreen('maintenanceForecast')
            }
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onSharingPress={() => setOwnerScreen('sharingHub')}
            onHealthPress={() => setOwnerScreen('healthPassport')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'upcomingMaintenance') {
        return (
          <UpcomingMaintenanceScreen
            selectedVehicle={selectedVehicle}
            onBackPress={() => setOwnerScreen('maintenanceForecast')}
            onRecommendationsPress={() => setOwnerScreen('recommendations')}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onSharingPress={() => setOwnerScreen('sharingHub')}
            onHealthPress={() => setOwnerScreen('healthPassport')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'sourcesUpdates') {
        return (
          <SourcesUpdatesScreen
            selectedVehicle={selectedVehicle}
            onBackPress={() => setOwnerScreen(sourcesUpdatesOrigin)}
            onHealthPassportPress={() => setOwnerScreen('healthPassport')}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onSharingPress={() => setOwnerScreen('sharingHub')}
            onHealthPress={() => setOwnerScreen('healthPassport')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'whyThisScore') {
        return (
          <WhyThisScoreScreen
            selectedVehicle={selectedVehicle}
            onBackPress={() => setOwnerScreen(whyThisScoreOrigin)}
            onSourcesUpdatesPress={() => {
              setSourcesUpdatesOrigin('whyThisScore');
              setOwnerScreen('sourcesUpdates');
            }}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onSharingPress={() => setOwnerScreen('sharingHub')}
            onHealthPress={() => setOwnerScreen('healthPassport')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'trustScoreTrend') {
        return (
          <TrustScoreTrendScreen
            selectedVehicle={selectedVehicle}
            onBackPress={() => setOwnerScreen('healthPassport')}
            onScoreFactorsPress={() => {
              setWhyThisScoreOrigin('trustScoreTrend');
              setOwnerScreen('whyThisScore');
            }}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onSharingPress={() => setOwnerScreen('sharingHub')}
            onHealthPress={() => setOwnerScreen('healthPassport')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'maintenanceForecast') {
        return (
          <MaintenanceForecastScreen
            selectedVehicle={selectedVehicle}
            onBackPress={() => setOwnerScreen(maintenanceForecastOrigin)}
            onHealthPassportPress={() => setOwnerScreen('healthPassport')}
            onHealthMetricsPress={() => setOwnerScreen('healthMetrics')}
            onUpcomingMaintenancePress={() =>
              setOwnerScreen('upcomingMaintenance')
            }
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onSharingPress={() => setOwnerScreen('sharingHub')}
            onHealthPress={() => setOwnerScreen('healthPassport')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'healthMetrics') {
        return (
          <HealthMetricsScreen
            selectedVehicle={selectedVehicle}
            onBackPress={() => setOwnerScreen('healthPassport')}
            onMaintenanceForecastPress={() => {
              setMaintenanceForecastOrigin('healthMetrics');
              setOwnerScreen('maintenanceForecast');
            }}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onSharingPress={() => setOwnerScreen('sharingHub')}
            onHealthPress={() => setOwnerScreen('healthPassport')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'healthPassport') {
        return (
          <AIHealthPassportScreen
            selectedVehicle={selectedVehicle}
            vehicles={vehicles}
            onSelectVehicle={(v) => setSelectedVehicle(v)}
            onHealthMetricsPress={() => setOwnerScreen('healthMetrics')}
            onMaintenanceForecastPress={() => {
              setMaintenanceForecastOrigin('healthPassport');
              setOwnerScreen('maintenanceForecast');
            }}
            onTrustScoreTrendPress={() => setOwnerScreen('trustScoreTrend')}
            onWhyThisScorePress={() => {
              setWhyThisScoreOrigin('healthPassport');
              setOwnerScreen('whyThisScore');
            }}
            onSourcesUpdatesPress={() => {
              setSourcesUpdatesOrigin('healthPassport');
              setOwnerScreen('sourcesUpdates');
            }}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onSharingPress={() => setOwnerScreen('sharingHub')}
            onHealthPress={() => setOwnerScreen('healthPassport')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'protectedAccessReady') {
        return (
          <ProtectedAccessReadyScreen
            shareLink={createdProtectedShare?.shareLink}
            rawToken={createdProtectedShare?.rawToken}
            vehicleLabelFallback={protectedViewingStep1Draft?.vehicle}
            unreadNotificationsCount={unreadNotificationsCount}
            onLinkUpdated={(updated) =>
              setCreatedProtectedShare((prev) =>
                prev ? { ...prev, shareLink: updated } : { shareLink: updated, rawToken: '' }
              )
            }
            onBackPress={() => {
              setProtectedViewerLiveToken(null);
              setOwnerScreen('protectedSharingOverview');
            }}
            onDonePress={() => {
              setProtectedViewerLiveToken(null);
              setOwnerScreen('protectedSharingOverview');
            }}
            onViewPassportPress={() => {
              if (createdProtectedShare?.rawToken) {
                setProtectedViewerLiveToken(createdProtectedShare.rawToken);
                setOwnerScreen('protectedPassportViewer');
              }
            }}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onSharingPress={() => setOwnerScreen('sharingHub')}
            onHealthPress={() => setOwnerScreen('healthPassport')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'protectedPassportViewer') {
        return (
          <ProtectedPassportViewerScreen
            step1Data={protectedViewingStep1Draft}
            step2Data={protectedViewingStep2Draft}
            liveRawToken={protectedViewerLiveToken}
            unreadNotificationsCount={unreadNotificationsCount}
            onBackPress={() => {
              if (protectedViewerLiveToken) {
                setProtectedViewerLiveToken(null);
                setOwnerScreen('protectedAccessReady');
              } else {
                setOwnerScreen('dataVisibility');
              }
            }}
            onEditVisibilityPress={() => setOwnerScreen('dataVisibility')}
            onContinuePress={(created) => {
              setCreatedProtectedShare(created);
              setProtectedViewerLiveToken(null);
              setOwnerScreen('protectedAccessReady');
            }}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onSharingPress={() => setOwnerScreen('sharingHub')}
            onHealthPress={() => setOwnerScreen('healthPassport')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'dataVisibility') {
        return (
          <DataVisibilityScreen
            step1Data={protectedViewingStep1Draft}
            unreadNotificationsCount={unreadNotificationsCount}
            initialDraft={protectedViewingStep2Draft}
            onBackPress={(draft) => {
              setProtectedViewingStep2Draft(draft);
              setOwnerScreen('protectedViewingSetup');
            }}
            onSaveDraftPress={(draft) => setProtectedViewingStep2Draft(draft)}
            onContinuePress={(data) => {
              setProtectedViewingStep2Draft(data);
              setProtectedViewerLiveToken(null);
              setOwnerScreen('protectedPassportViewer');
            }}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onSharingPress={() => setOwnerScreen('sharingHub')}
            onHealthPress={() => setOwnerScreen('healthPassport')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'protectedViewingSetup') {
        return (
          <ProtectedViewingSetupScreen
            selectedVehicle={selectedVehicle}
            vehicles={vehicles}
            unreadNotificationsCount={unreadNotificationsCount}
            initialDraft={protectedViewingStep1Draft}
            onVehiclesLoaded={handleVehiclesLoaded}
            onBackPress={(draft) => {
              setProtectedViewingStep1Draft(draft);
              setOwnerScreen('protectedSharingOverview');
            }}
            onSaveDraftPress={(draft) => setProtectedViewingStep1Draft(draft)}
            onContinuePress={(data) => {
              setProtectedViewingStep1Draft(data);
              setOwnerScreen('dataVisibility');
            }}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onSharingPress={() => setOwnerScreen('sharingHub')}
            onHealthPress={() => setOwnerScreen('healthPassport')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'protectedSharingOverview') {
        return (
          <ProtectedSharingOverviewScreen
            unreadNotificationsCount={unreadNotificationsCount}
            onBackPress={() => setOwnerScreen('sharingHub')}
            onViewSharingHubPress={() => setOwnerScreen('sharingHub')}
            onSetupProtectedViewingPress={() => {
              setProtectedViewerLiveToken(null);
              setOwnerScreen('protectedViewingSetup');
            }}
            onActiveProtectedAccessPress={(link) => {
              setCreatedProtectedShare({ shareLink: link, rawToken: '' });
              setProtectedViewerLiveToken(null);
              setOwnerScreen('protectedAccessReady');
            }}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onSharingPress={() => setOwnerScreen('sharingHub')}
            onHealthPress={() => setOwnerScreen('healthPassport')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'accessGranted') {
        return (
          <AccessGrantedScreen
            shareLink={createdAccessShare?.shareLink}
            rawToken={createdAccessShare?.rawToken}
            vehicleLabelFallback={accessLevelStep1Draft?.vehicle}
            unreadNotificationsCount={unreadNotificationsCount}
            onLinkUpdated={(updated) =>
              setCreatedAccessShare((prev) =>
                prev ? { ...prev, shareLink: updated } : { shareLink: updated, rawToken: '' }
              )
            }
            onBackPress={() => setOwnerScreen('sharingHub')}
            onDonePress={() => setOwnerScreen('sharingHub')}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onSharingPress={() => setOwnerScreen('sharingHub')}
            onHealthPress={() => setOwnerScreen('healthPassport')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'reviewPermission') {
        return (
          <ReviewPermissionScreen
            step1Data={accessLevelStep1Draft}
            step2Data={selectedRecordsStep2Draft}
            unreadNotificationsCount={unreadNotificationsCount}
            onBackPress={() => setOwnerScreen('selectedRecords')}
            onEditAccessLevelPress={() => setOwnerScreen('accessLevel')}
            onEditSelectedRecordsPress={() => setOwnerScreen('selectedRecords')}
            onGrantAccessPress={(created) => {
              setCreatedAccessShare(created);
              setOwnerScreen('accessGranted');
            }}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onSharingPress={() => setOwnerScreen('sharingHub')}
            onHealthPress={() => setOwnerScreen('healthPassport')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'selectedRecords') {
        return (
          <SelectedRecordsScreen
            step1Data={accessLevelStep1Draft}
            unreadNotificationsCount={unreadNotificationsCount}
            initialDraft={selectedRecordsStep2Draft}
            onBackPress={(draft) => {
              setSelectedRecordsStep2Draft(draft);
              setOwnerScreen('accessLevel');
            }}
            onSaveDraftPress={(draft) => setSelectedRecordsStep2Draft(draft)}
            onContinuePress={(data) => {
              setSelectedRecordsStep2Draft(data);
              setOwnerScreen('reviewPermission');
            }}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onSharingPress={() => setOwnerScreen('sharingHub')}
            onHealthPress={() => setOwnerScreen('healthPassport')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'accessLevel') {
        return (
          <AccessLevelScreen
            selectedVehicle={selectedVehicle}
            vehicles={vehicles}
            unreadNotificationsCount={unreadNotificationsCount}
            initialDraft={accessLevelStep1Draft}
            onVehiclesLoaded={handleVehiclesLoaded}
            onBackPress={(draft) => {
              setAccessLevelStep1Draft(draft);
              setOwnerScreen('sharingHub');
            }}
            onSaveDraftPress={(draft) => setAccessLevelStep1Draft(draft)}
            onContinuePress={(data) => {
              setAccessLevelStep1Draft(data);
              setOwnerScreen('selectedRecords');
            }}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onSharingPress={() => setOwnerScreen('sharingHub')}
            onHealthPress={() => setOwnerScreen('healthPassport')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'qrReady') {
        return (
          <QrReadyScreen
            selectedVehicle={selectedVehicle}
            qrConfig={qrConfigDraft}
            createdResult={createdQrShare}
            existingLink={selectedShareLink}
            unreadNotificationsCount={unreadNotificationsCount}
            onLinkUpdated={(updated) => {
              if (selectedShareLink?._id === updated._id) {
                setSelectedShareLink(updated);
              }
              setCreatedQrShare((prev) =>
                prev && prev.shareLink._id === updated._id
                  ? { ...prev, shareLink: updated }
                  : prev
              );
            }}
            onBackPress={() => setOwnerScreen('sharingHub')}
            onDonePress={() => {
              setSelectedShareLink(null);
              setOwnerScreen('sharingHub');
            }}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onSharingPress={() => setOwnerScreen('sharingHub')}
            onHealthPress={() => setOwnerScreen('healthPassport')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'qrConfigure') {
        return (
          <QrConfigureScreen
            selectedVehicle={selectedVehicle}
            vehicles={vehicles}
            unreadNotificationsCount={unreadNotificationsCount}
            initialDraft={qrConfigDraft}
            onVehiclesLoaded={handleVehiclesLoaded}
            onBackPress={(draft) => {
              setQrConfigDraft(draft);
              setOwnerScreen('sharingHub');
            }}
            onSaveDraftPress={(draft) => setQrConfigDraft(draft)}
            onContinuePress={(data, created) => {
              setQrConfigDraft(data);
              setSelectedShareLink(null);
              setCreatedQrShare(created);
              setOwnerScreen('qrReady');
            }}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onSharingPress={() => setOwnerScreen('sharingHub')}
            onHealthPress={() => setOwnerScreen('healthPassport')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'secureLinkReady') {
        return (
          <SecureLinkReadyScreen
            selectedVehicle={selectedVehicle}
            step1Data={secureLinkStep1Draft}
            step2Data={secureLinkStep2Draft}
            createdResult={createdSecureLink}
            existingLink={selectedShareLink}
            unreadNotificationsCount={unreadNotificationsCount}
            onLinkUpdated={(updated) => {
              if (selectedShareLink?._id === updated._id) {
                setSelectedShareLink(updated);
              }
              setCreatedSecureLink((prev) =>
                prev && prev.shareLink._id === updated._id
                  ? { ...prev, shareLink: updated }
                  : prev
              );
            }}
            onBackPress={() => setOwnerScreen('sharingHub')}
            onDonePress={() => {
              setSelectedShareLink(null);
              setOwnerScreen('sharingHub');
            }}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onSharingPress={() => setOwnerScreen('sharingHub')}
            onHealthPress={() => setOwnerScreen('healthPassport')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'secureLinkProtection') {
        return (
          <SecureLinkProtectionScreen
            step1Data={secureLinkStep1Draft}
            selectedVehicle={selectedVehicle}
            vehicles={vehicles}
            unreadNotificationsCount={unreadNotificationsCount}
            initialDraft={secureLinkStep2Draft}
            onBackPress={(draft) => {
              setSecureLinkStep2Draft(draft);
              setOwnerScreen('secureLinkRecipient');
            }}
            onSaveDraftPress={(draft) => setSecureLinkStep2Draft(draft)}
            onContinuePress={(data, created) => {
              setSecureLinkStep2Draft(data);
              setSelectedShareLink(null);
              setCreatedSecureLink(created);
              setOwnerScreen('secureLinkReady');
            }}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onSharingPress={() => setOwnerScreen('sharingHub')}
            onHealthPress={() => setOwnerScreen('healthPassport')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'secureLinkRecipient') {
        return (
          <SecureLinkRecipientScreen
            selectedVehicle={selectedVehicle}
            vehicles={vehicles}
            unreadNotificationsCount={unreadNotificationsCount}
            initialDraft={secureLinkStep1Draft}
            onVehiclesLoaded={handleVehiclesLoaded}
            onBackPress={(draft) => {
              setSecureLinkStep1Draft(draft);
              setOwnerScreen('sharingHub');
            }}
            onSaveDraftPress={(draft) => setSecureLinkStep1Draft(draft)}
            onContinuePress={(data) => {
              setSecureLinkStep1Draft(data);
              setOwnerScreen('secureLinkProtection');
            }}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onSharingPress={() => setOwnerScreen('sharingHub')}
            onHealthPress={() => setOwnerScreen('healthPassport')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'sharingHub') {
        return (
          <SecureSharingHubScreen
            unreadNotificationsCount={unreadNotificationsCount}
            onBackPress={() => setOwnerScreen(selectedVehicle ? 'viewVehicle' : 'vehicles')}
            onActiveLinkPress={(link) => {
              setSelectedShareLink(link);
              setOwnerScreen('secureLinkReady');
            }}
            onQrActivityPress={(link) => {
              setSelectedShareLink(link ?? null);
              setOwnerScreen(link ? 'qrReady' : 'qrConfigure');
            }}
            onCreateLinkPress={() => {
              setSelectedShareLink(null);
              setOwnerScreen('secureLinkRecipient');
            }}
            onCreateQrPress={() => {
              setSelectedShareLink(null);
              setOwnerScreen('qrConfigure');
            }}
            onManageAccessPress={() => setOwnerScreen('accessLevel')}
            onProtectedSharingPress={() => setOwnerScreen('protectedSharingOverview')}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onSharingPress={() => setOwnerScreen('sharingHub')}
            onHealthPress={() => setOwnerScreen('healthPassport')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'viewVehicle') {
        const activeVehicle = selectedVehicle ?? vehicles[0] ?? null;
        return (
          <VehicleDetailScreen
            vehicle={activeVehicle}
            ownerProfile={ownerProfile}
            unreadNotificationsCount={unreadNotificationsCount}
            onVehicleUpdated={handleVehicleUpdated}
            onBack={() => setOwnerScreen('vehicles')}
            onHomePress={() => setOwnerScreen('home')}
            onRecordsPress={() => setOwnerScreen('records')}
            onProfilePress={() => setOwnerScreen('profile')}
            onEditVehiclePress={(veh) => {
              setSelectedVehicle(veh);
              setEditVehicleOrigin('viewVehicle');
              setOwnerScreen('editVehicle');
            }}
            onDocumentsPress={(veh) => {
              setSelectedVehicle(veh);
              setVehicleDocumentsOrigin('viewVehicle');
              setOwnerScreen('vehicleDocuments');
            }}
            onQuotationsPress={(veh) => {
              setSelectedVehicle(veh);
              setOwnerScreen('ownerQuotations');
            }}
            onAddManualServicePress={(veh) => {
              setSelectedVehicle(veh);
              setManualServiceOrigin('viewVehicle');
              setOwnerScreen('addManualService');
            }}
            onScanServiceQrPress={() => {
              setQrImportOrigin('viewVehicle');
              setOwnerScreen('ownerQrImport');
            }}
            onViewCompleteHistoryPress={() => {
              setMaintenanceHistoryOrigin('viewVehicle');
              setOwnerScreen('maintenanceHistory');
            }}
            onTransferRecordsPress={() => setOwnerScreen('transferVehicleRecords')}
            onExpenseTrackingPress={() => {
              setExpenseTrackingOrigin('viewVehicle');
              setOwnerScreen('expenseTracking');
            }}
            onSecureSharingPress={() => setOwnerScreen('sharingHub')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'itemizedExpenseLedger') {
        return (
          <ItemizedExpenseLedgerScreen
            vehicleId={
              expenseTrackingOrigin === 'viewVehicle' ? selectedVehicle?.id : undefined
            }
            unreadNotificationsCount={unreadNotificationsCount}
            onBack={() => setOwnerScreen('expenseTracking')}
            onAddExpensePress={() => {
              setAddExpenseOrigin('itemizedExpenseLedger');
              setOwnerScreen('addExpense');
            }}
            onEditExpensePress={(expense) => {
              setEditingExpense(expense);
              setOwnerScreen('editExpense');
            }}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onRecordsPress={() => setOwnerScreen('records')}
            onProfilePress={() => setOwnerScreen('profile')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'expenseTracking') {
        return (
          <ExpenseTrackingScreen
            vehicle={expenseTrackingOrigin === 'viewVehicle' ? selectedVehicle : null}
            unreadNotificationsCount={unreadNotificationsCount}
            backLabel={
              expenseTrackingOrigin === 'viewVehicle'
                ? 'Back to Vehicle'
                : 'Back to Records'
            }
            onBack={() =>
              setOwnerScreen(
                expenseTrackingOrigin === 'viewVehicle'
                  ? 'viewVehicle'
                  : 'records'
              )
            }
            onAddExpensePress={() => {
              setAddExpenseOrigin('expenseTracking');
              setOwnerScreen('addExpense');
            }}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onRecordsPress={() => setOwnerScreen('records')}
            onProfilePress={() => setOwnerScreen('profile')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
            onViewLedgerPress={() => setOwnerScreen('itemizedExpenseLedger')}
          />
        );
      }
      if (ownerScreen === 'transferVehicleRecords') {
        const transferVehicle = selectedVehicle ?? vehicles[0] ?? null;
        return (
          <TransferVehicleRecordsScreen
            vehicle={transferVehicle}
            ownerProfile={ownerProfile}
            unreadNotificationsCount={unreadNotificationsCount}
            backLabel={selectedVehicle ? 'Back to Vehicle' : 'Back to Records'}
            onBack={() =>
              setOwnerScreen(selectedVehicle ? 'viewVehicle' : 'records')
            }
            onEditDetailsPress={(veh) => {
              setSelectedVehicle(veh);
              setEditVehicleOrigin('transferVehicleRecords');
              setOwnerScreen('editVehicle');
            }}
            onTransferCompleted={() => {
              vehiclesService
                .getVehicles()
                .then((list) => setVehicles(list.map(vehicleToVehicleItem)))
                .catch(() => {});
              refreshUnreadCount();
            }}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onRecordsPress={() => setOwnerScreen('records')}
            onProfilePress={() => setOwnerScreen('profile')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'maintenanceHistory') {
        return (
          <MaintenanceHistoryScreen
            vehicleId={
              maintenanceHistoryOrigin === 'viewVehicle'
                ? selectedVehicle?.id
                : undefined
            }
            unreadNotificationsCount={unreadNotificationsCount}
            backLabel={
              maintenanceHistoryOrigin === 'viewVehicle'
                ? 'Back to Vehicle'
                : 'Back to Records'
            }
            onBack={() =>
              setOwnerScreen(
                maintenanceHistoryOrigin === 'viewVehicle'
                  ? 'viewVehicle'
                  : 'records'
              )
            }
            onAddManualServicePress={() => {
              setManualServiceOrigin('maintenanceHistory');
              setOwnerScreen('addManualService');
            }}
            onScanServiceQrPress={() => {
              setQrImportOrigin('maintenanceHistory');
              setOwnerScreen('ownerQrImport');
            }}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onRecordsPress={() => setOwnerScreen('records')}
            onProfilePress={() => setOwnerScreen('profile')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'createNotification') {
        return (
          <CreateNotificationScreen
            vehicles={vehicles}
            unreadNotificationsCount={unreadNotificationsCount}
            initialDraft={notificationDraft}
            onBack={() => setOwnerScreen('notifications')}
            onCancel={() => setOwnerScreen('notifications')}
            onSaveDraft={(draft) => {
              setNotificationDraft(draft);
            }}
            onSave={() => {
              setNotificationDraft(null);
              refreshUnreadCount();
              setOwnerScreen('notifications');
            }}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onRecordsPress={() => setOwnerScreen('records')}
            onProfilePress={() => setOwnerScreen('profile')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'notificationSettings') {
        return (
          <NotificationSettingsScreen
            role="owner"
            onBackPress={() => setOwnerScreen(notificationSettingsOrigin)}
            onMenuPress={() => setOwnerMenuVisible(true)}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onRecordsPress={() => setOwnerScreen('records')}
            onProfilePress={() => setOwnerScreen('profile')}
          />
        );
      }
      if (ownerScreen === 'notifications') {
        return (
          <NotificationsScreen
            unreadNotificationsCount={unreadNotificationsCount}
            onUnreadCountChange={setUnreadNotificationsCount}
            onSettingsPress={() => {
              setNotificationSettingsOrigin('notifications');
              setOwnerScreen('notificationSettings');
            }}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onRecordsPress={() => setOwnerScreen('records')}
            onProfilePress={() => setOwnerScreen('profile')}
            onSchedulePress={() => setOwnerScreen('createNotification')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'ownerQrImport') {
        return (
          <OwnerQrImportScreen
            onBackPress={() => setOwnerScreen(qrImportOrigin)}
            onImportSuccess={() => {
              vehiclesService
                .getVehicles()
                .then((list) => handleVehiclesLoaded(list.map(vehicleToVehicleItem)))
                .catch(() => {});
              refreshUnreadCount();
            }}
            onViewHistoryPress={() => {
              setMaintenanceHistoryOrigin('records');
              setOwnerScreen('maintenanceHistory');
            }}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onRecordsPress={() => setOwnerScreen('records')}
            onProfilePress={() => setOwnerScreen('profile')}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'records') {
        return (
          <RecordsScreen
            unreadNotificationsCount={unreadNotificationsCount}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onProfilePress={() => setOwnerScreen('profile')}
            onMaintenanceHistoryPress={() => {
              setMaintenanceHistoryOrigin('records');
              setOwnerScreen('maintenanceHistory');
            }}
            onAddManualServicePress={() => {
              setManualServiceOrigin('records');
              setOwnerScreen('addManualService');
            }}
            onScanServiceQrPress={() => {
              setQrImportOrigin('records');
              setOwnerScreen('ownerQrImport');
            }}
            onTransferRecordsPress={() => setOwnerScreen('transferVehicleRecords')}
            onExpenseTrackingPress={() => {
              setExpenseTrackingOrigin('records');
              setOwnerScreen('expenseTracking');
            }}
            onDocumentsPress={() => {
              setVehicleDocumentsOrigin('records');
              setOwnerScreen('vehicleDocuments');
            }}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'vehicles') {
        return (
          <VehiclesScreen
            vehicles={vehicles}
            unreadNotificationsCount={unreadNotificationsCount}
            onVehiclesLoaded={handleVehiclesLoaded}
            onHomePress={() => setOwnerScreen('home')}
            onRecordsPress={() => setOwnerScreen('records')}
            onProfilePress={() => setOwnerScreen('profile')}
            onAddVehiclePress={() => setOwnerScreen('addVehicle')}
            onViewVehiclePress={(vehicle) => {
              setSelectedVehicle(vehicle);
              setOwnerScreen('viewVehicle');
            }}
            onViewPassportPress={(vehicle) => {
              setSelectedVehicle(vehicle);
              setOwnerScreen('viewVehicle');
            }}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      if (ownerScreen === 'profile') {
        return (
          <ProfileScreen
            profile={ownerProfile}
            unreadNotificationsCount={unreadNotificationsCount}
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onRecordsPress={() => setOwnerScreen('records')}
            onEditProfilePress={() => setOwnerScreen('editProfile')}
            onNotificationSettingsPress={() => {
              setNotificationSettingsOrigin('profile');
              setOwnerScreen('notificationSettings');
            }}
            onLogoutPress={() => {
              setLogoutError(null);
              setShowLogout(true);
            }}
            onNotificationsPress={() => setOwnerScreen('notifications')}
            onMenuPress={() => setOwnerMenuVisible(true)}
          />
        );
      }
      return (
        <OwnerHomeScreen
          vehicles={vehicles}
          unreadNotificationsCount={unreadNotificationsCount}
          onSelectVehiclePress={(vehicle) => {
            setSelectedVehicle(vehicle);
            setOwnerScreen('viewVehicle');
          }}
          onScanServiceQrPress={() => {
            setQrImportOrigin('records');
            setOwnerScreen('ownerQrImport');
          }}
          onDocumentsPress={() => {
            setVehicleDocumentsOrigin('home');
            setOwnerScreen('vehicleDocuments');
          }}
          onHealthPress={() => setOwnerScreen('healthPassport')}
          onExpensesPress={() => {
            setExpenseTrackingOrigin('records');
            setOwnerScreen('expenseTracking');
          }}
          onVehiclesPress={() => setOwnerScreen('vehicles')}
          onRecordsPress={() => setOwnerScreen('records')}
          onProfilePress={() => setOwnerScreen('profile')}
          onPressCreatePassport={() => setOwnerScreen('addVehicle')}
          onPressNotifications={() => setOwnerScreen('notifications')}
          onPressMenu={() => setOwnerMenuVisible(true)}
        />
      );
      };

      return (
        <>
          {renderOwnerScreen()}
          <OwnerMenuDrawer
            visible={ownerMenuVisible}
            activeScreen={ownerScreen}
            ownerName={ownerProfile.fullName}
            ownerEmail={ownerProfile.email}
            onClose={() => setOwnerMenuVisible(false)}
            onNavigate={(destination) => {
              setOwnerMenuVisible(false);
              if (destination === 'vehicleDocuments') {
                setVehicleDocumentsOrigin('records');
              }
              setOwnerScreen(destination);
            }}
            onLogout={() => {
              setOwnerMenuVisible(false);
              setLogoutError(null);
              setShowLogout(true);
            }}
          />
          <LogoutConfirmation
            visible={showLogout}
            isLoggingOut={isLoggingOut}
            error={logoutError}
            onCancel={() => {
              setLogoutError(null);
              setShowLogout(false);
            }}
            onConfirm={handleConfirmLogout}
          />
        </>
      );
    }
    if (role === 'garage' && user) {
      if (user.status !== 'active') {
        return (
          <SafeAreaView style={styles.pendingContainer}>
            <Image
              source={require('./assets/autocare-logo.png')}
              style={styles.loadingLogo}
              resizeMode="contain"
              accessible
              accessibilityLabel="AutoCare 360 Logo"
            />
            <Text style={styles.pendingTitle} accessibilityRole="header">
              Garage Verification Pending
            </Text>
            <Text style={styles.pendingMessage}>
              Your garage account ({user.email}) is pending administrator verification.
              Workstation access will be enabled once your account is approved.
              {user.rejectionReason ? `\n\nNote: ${user.rejectionReason}` : ''}
            </Text>
            <TouchableOpacity
              style={styles.pendingLogoutBtn}
              onPress={handleConfirmLogout}
              disabled={isLoggingOut}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Sign Out"
              accessibilityState={{ disabled: isLoggingOut, busy: isLoggingOut }}
            >
              <Text style={styles.pendingLogoutText}>
                {isLoggingOut ? 'Signing out...' : 'Sign Out'}
              </Text>
            </TouchableOpacity>
          </SafeAreaView>
        );
      }

      const currentMaintenanceRoute: GarageScreen = maintenanceStep3Draft
        ? 'maintenanceStep3'
        : maintenanceStep2Draft
        ? 'maintenanceStep2'
        : 'maintenanceStep1';

      const openGarageNotifications = (origin: GarageNotificationsOrigin) => {
        setGarageNotificationsOrigin(origin);
        setGarageScreen('garageNotifications');
      };

      const renderGarageScreen = (): React.ReactNode => {
        if (garageScreen === 'garageNotificationSettings') {
          return (
            <NotificationSettingsScreen
              role="garage"
              onBackPress={() => setGarageScreen(garageNotificationSettingsOrigin)}
              onMenuPress={() => setGarageMenuVisible(true)}
              onGaragePress={() => setGarageScreen('overview')}
              onGarageVehiclesPress={() => setGarageScreen('vehicleRecords')}
              onJobsPress={() => setGarageScreen(currentMaintenanceRoute)}
              onBillingPress={() => setGarageScreen('invoiceHistory')}
            />
          );
        }
        if (garageScreen === 'garageNotifications') {
          return (
            <GarageNotificationsScreen
              unreadNotificationsCount={unreadNotificationsCount}
              onUnreadCountChange={setUnreadNotificationsCount}
              onSettingsPress={() => {
                setGarageNotificationSettingsOrigin('garageNotifications');
                setGarageScreen('garageNotificationSettings');
              }}
              onBackPress={() => setGarageScreen(garageNotificationsOrigin)}
              onMenuPress={() => setGarageMenuVisible(true)}
              onGaragePress={() => setGarageScreen('overview')}
              onVehiclesPress={() => setGarageScreen('vehicleRecords')}
              onJobsPress={() => setGarageScreen(currentMaintenanceRoute)}
              onBillingPress={() => setGarageScreen('quotation')}
            />
          );
        }
        if (garageScreen === 'invoiceHistory') {
          return (
            <GarageInvoiceHistoryScreen
              unreadNotificationsCount={unreadNotificationsCount}
              onBackPress={() => setGarageScreen('overview')}
              onNewInvoicePress={() => setGarageScreen('invoiceStep1')}
              onNotificationsPress={() => openGarageNotifications('invoiceHistory')}
              onMenuPress={() => setGarageMenuVisible(true)}
              onGaragePress={() => setGarageScreen('overview')}
              onVehiclesPress={() => setGarageScreen('vehicleRecords')}
              onJobsPress={() => setGarageScreen(currentMaintenanceRoute)}
              onBillingPress={() => setGarageScreen('invoiceHistory')}
            />
          );
        }
        if (garageScreen === 'garageDocuments') {
          return (
            <GarageDocumentsScreen
              unreadNotificationsCount={unreadNotificationsCount}
              onBackPress={() => setGarageScreen('overview')}
              onNotificationsPress={() => openGarageNotifications('garageDocuments')}
              onMenuPress={() => setGarageMenuVisible(true)}
              onGaragePress={() => setGarageScreen('overview')}
              onVehiclesPress={() => setGarageScreen('vehicleRecords')}
              onJobsPress={() => setGarageScreen(currentMaintenanceRoute)}
              onBillingPress={() => setGarageScreen('quotation')}
            />
          );
        }
        if (garageScreen === 'garageSharing') {
          return (
            <GarageSharingScreen
              unreadNotificationsCount={unreadNotificationsCount}
              onBackPress={() => setGarageScreen('overview')}
              onNotificationsPress={() => openGarageNotifications('garageSharing')}
              onMenuPress={() => setGarageMenuVisible(true)}
              onGaragePress={() => setGarageScreen('overview')}
              onVehiclesPress={() => setGarageScreen('vehicleRecords')}
              onJobsPress={() => setGarageScreen(currentMaintenanceRoute)}
              onBillingPress={() => setGarageScreen('quotation')}
            />
          );
        }
        if (garageScreen === 'garageAuditLogs') {
          return (
            <GarageAuditLogsScreen
              unreadNotificationsCount={unreadNotificationsCount}
              onBackPress={() => setGarageScreen('overview')}
              onNotificationsPress={() => openGarageNotifications('garageAuditLogs')}
              onMenuPress={() => setGarageMenuVisible(true)}
              onGaragePress={() => setGarageScreen('overview')}
              onVehiclesPress={() => setGarageScreen('vehicleRecords')}
              onJobsPress={() => setGarageScreen(currentMaintenanceRoute)}
              onBillingPress={() => setGarageScreen('quotation')}
            />
          );
        }
        if (garageScreen === 'garageExpenses') {
          return (
            <GarageExpensesScreen
              onBackPress={() => setGarageScreen('overview')}
              onGaragePress={() => setGarageScreen('overview')}
              onVehiclesPress={() => setGarageScreen('vehicleRecords')}
              onJobsPress={() => setGarageScreen(currentMaintenanceRoute)}
              onBillingPress={() => setGarageScreen('quotation')}
              onNotificationsPress={() => openGarageNotifications('garageExpenses')}
              onMenuPress={() => setGarageMenuVisible(true)}
            />
          );
        }
        if (garageScreen === 'ownershipInfo') {
          return (
            <GarageOwnershipInfoScreen
              vehicle={selectedGarageVehicle}
              onBackPress={() => setGarageScreen('vehiclePassport')}
              onGaragePress={() => setGarageScreen('overview')}
              onVehiclesPress={() => setGarageScreen('vehicleRecords')}
              onJobsPress={() => setGarageScreen(currentMaintenanceRoute)}
              onBillingPress={() => setGarageScreen('quotation')}
              onNotificationsPress={() => openGarageNotifications('ownershipInfo')}
              onMenuPress={() => setGarageMenuVisible(true)}
            />
          );
        }
        if (garageScreen === 'vehicleServiceHistory') {
          return (
            <GarageVehicleServiceHistoryScreen
              vehicle={selectedGarageVehicle}
              onBackPress={() => setGarageScreen('vehiclePassport')}
              onSelectServiceRecord={(srv) => {
                setSelectedGarageServiceRecordId(srv._id);
                setSelectedGarageServiceRecord(serviceRecordToGarageDetail(srv));
                setGarageServiceRecordOrigin('vehicleServiceHistory');
                setGarageScreen('serviceRecordDetail');
              }}
              onAddServiceRecordPress={() => setGarageScreen('maintenanceStep1')}
              onGaragePress={() => setGarageScreen('overview')}
              onVehiclesPress={() => setGarageScreen('vehicleRecords')}
              onJobsPress={() => setGarageScreen(currentMaintenanceRoute)}
              onBillingPress={() => setGarageScreen('quotation')}
              onNotificationsPress={() =>
                openGarageNotifications('vehicleServiceHistory')
              }
              onMenuPress={() => setGarageMenuVisible(true)}
            />
          );
        }
        if (garageScreen === 'invoiceStep2') {
          const activeQuotationCode =
            preparedQuotation?.quotationNumber ||
            quotationDraft?.quotationNumber ||
            null;
          return (
            <GenerateInvoiceStep2Screen
              step1Data={invoiceStep1Draft}
              initialDraft={invoiceStep2Draft}
              linkedQuotationCode={activeQuotationCode}
              onBackPress={(draft) => {
                setInvoiceStep2Draft(draft);
                setGarageScreen('invoiceStep1');
              }}
              onSaveDraftPress={(draft) => setInvoiceStep2Draft(draft)}
              onPrepareInvoicePress={(invoice) => {
                setInvoiceStep2Draft(invoice.step2);
                setPreparedInvoice(invoice);
              }}
              onViewInvoiceHistoryPress={() => setGarageScreen('invoiceHistory')}
              onGaragePress={() => setGarageScreen('overview')}
              onVehiclesPress={() => setGarageScreen('vehicleRecords')}
              onJobsPress={() => setGarageScreen(currentMaintenanceRoute)}
              onBillingPress={() => setGarageScreen('invoiceStep2')}
              onNotificationsPress={() => openGarageNotifications('invoiceStep2')}
              onMenuPress={() => setGarageMenuVisible(true)}
            />
          );
        }
        if (garageScreen === 'invoiceStep1') {
          return (
            <GenerateInvoiceStep1Screen
              selectedVehicle={selectedGarageVehicle}
              initialDraft={invoiceStep1Draft}
              linkedQuotation={preparedQuotation ?? quotationDraft}
              onBackPress={(draft) => {
                setInvoiceStep1Draft(draft);
                setGarageScreen('overview');
              }}
              onSaveDraftPress={(draft) => setInvoiceStep1Draft(draft)}
              onContinuePress={(data) => {
                setInvoiceStep1Draft(data);
                setGarageScreen('invoiceStep2');
              }}
              onGaragePress={() => setGarageScreen('overview')}
              onVehiclesPress={() => setGarageScreen('vehicleRecords')}
              onJobsPress={() => setGarageScreen(currentMaintenanceRoute)}
              onBillingPress={() => setGarageScreen('invoiceStep1')}
              onNotificationsPress={() => openGarageNotifications('invoiceStep1')}
              onMenuPress={() => setGarageMenuVisible(true)}
            />
          );
        }
        if (garageScreen === 'quotation') {
          return (
            <GenerateQuotationScreen
              selectedVehicle={selectedGarageVehicle}
              initialDraft={quotationDraft}
              onBackPress={(draft) => {
                setQuotationDraft(draft);
                setGarageScreen('overview');
              }}
              onSaveDraftPress={(draft) => setQuotationDraft(draft)}
              onGenerateQuotationPress={(prepared) => {
                setQuotationDraft(prepared);
                setPreparedQuotation(prepared);
              }}
              onGaragePress={() => setGarageScreen('overview')}
              onVehiclesPress={() => setGarageScreen('vehicleRecords')}
              onJobsPress={() => setGarageScreen(currentMaintenanceRoute)}
              onBillingPress={() => setGarageScreen('quotation')}
              onNotificationsPress={() => openGarageNotifications('quotation')}
              onMenuPress={() => setGarageMenuVisible(true)}
            />
          );
        }
        if (garageScreen === 'maintenanceStep3') {
          const step3VehicleLabel =
            maintenanceStep1Draft?.vehicleLabel ||
            (selectedGarageVehicle
              ? `${selectedGarageVehicle.registration} · ${selectedGarageVehicle.model}`
              : '');
          return (
            <AddMaintenanceStep3Screen
              step1Data={maintenanceStep1Draft}
              step2Data={maintenanceStep2Draft}
              initialDraft={maintenanceStep3Draft}
              vehicleLabel={step3VehicleLabel}
              onBackPress={(currentDraft) => {
                setMaintenanceStep3Draft(currentDraft);
                setGarageScreen('maintenanceStep2');
              }}
              onSaveDraftPress={(draft) => setMaintenanceStep3Draft(draft)}
              onPrepareRecordPress={(record) => {
                setMaintenanceStep3Draft(record.step3);
                setPreparedMaintenanceRecord(record);
              }}
              onRecordCreated={(created) => {
                setSelectedGarageServiceRecordId(created._id);
                setSelectedGarageServiceRecord(serviceRecordToGarageDetail(created));
                setMaintenanceStep1Draft(null);
                setMaintenanceStep2Draft(null);
                setMaintenanceStep3Draft(null);
              }}
              onGaragePress={() => setGarageScreen('overview')}
              onVehiclesPress={() => setGarageScreen('vehicleRecords')}
              onJobsPress={() => setGarageScreen('maintenanceStep3')}
              onBillingPress={() => setGarageScreen('quotation')}
              onNotificationsPress={() => openGarageNotifications('maintenanceStep3')}
              onMenuPress={() => setGarageMenuVisible(true)}
            />
          );
        }
        if (garageScreen === 'maintenanceStep2') {
          const step2VehicleLabel =
            maintenanceStep1Draft?.vehicleLabel ||
            (selectedGarageVehicle
              ? `${selectedGarageVehicle.registration} · ${selectedGarageVehicle.model}`
              : '');
          return (
            <AddMaintenanceStep2Screen
              vehicleLabel={step2VehicleLabel}
              initialDraft={maintenanceStep2Draft}
              onBackPress={(currentDraft) => {
                setMaintenanceStep2Draft(currentDraft);
                setGarageScreen('maintenanceStep1');
              }}
              onSaveDraftPress={(draft) => setMaintenanceStep2Draft(draft)}
              onContinuePress={(data) => {
                setMaintenanceStep2Draft(data);
                setGarageScreen('maintenanceStep3');
              }}
              onGaragePress={() => setGarageScreen('overview')}
              onVehiclesPress={() => setGarageScreen('vehicleRecords')}
              onJobsPress={() => setGarageScreen('maintenanceStep2')}
              onBillingPress={() => setGarageScreen('quotation')}
              onNotificationsPress={() => openGarageNotifications('maintenanceStep2')}
              onMenuPress={() => setGarageMenuVisible(true)}
            />
          );
        }
        if (garageScreen === 'maintenanceStep1') {
          const syncSelectedVehicle = (
            data: MaintenanceStep1Data,
            picked?: GarageVehicleRecord
          ) => {
            if (picked) {
              setSelectedGarageVehicle(picked);
              return;
            }
            const matched = garageVehicles.find((v) => v.id === data.vehicleId);
            if (matched) {
              setSelectedGarageVehicle(matched);
            }
          };
          return (
            <AddMaintenanceStep1Screen
              garageName={garageProfile.garageName}
              selectedVehicle={selectedGarageVehicle}
              initialDraft={maintenanceStep1Draft}
              onBackPress={() => setGarageScreen('vehicleRecords')}
              onSaveDraftPress={(draft) => {
                syncSelectedVehicle(draft);
                setMaintenanceStep1Draft(draft);
              }}
              onContinuePress={(data, veh) => {
                syncSelectedVehicle(data, veh);
                setMaintenanceStep1Draft(data);
                setGarageScreen('maintenanceStep2');
              }}
              onGaragePress={() => setGarageScreen('overview')}
              onVehiclesPress={() => setGarageScreen('vehicleRecords')}
              onJobsPress={() => setGarageScreen('maintenanceStep1')}
              onBillingPress={() => setGarageScreen('quotation')}
              onNotificationsPress={() => openGarageNotifications('maintenanceStep1')}
              onMenuPress={() => setGarageMenuVisible(true)}
            />
          );
        }
        if (garageScreen === 'garageProfile') {
          return (
            <GarageProfileScreen
              profile={garageProfile}
              unreadNotificationsCount={unreadNotificationsCount}
              onSaveProfile={(updated) => setGarageProfile(updated)}
              onBackPress={() => setGarageScreen('overview')}
              onViewVehicleRecordsPress={() => setGarageScreen('vehicleRecords')}
              onAddServiceEntryPress={() => setGarageScreen('maintenanceStep1')}
              onNotificationSettingsPress={() => {
                setGarageNotificationSettingsOrigin('garageProfile');
                setGarageScreen('garageNotificationSettings');
              }}
              onLogoutPress={() => {
                setLogoutError(null);
                setShowLogout(true);
              }}
              onGaragePress={() => setGarageScreen('overview')}
              onVehiclesPress={() => setGarageScreen('vehicleRecords')}
              onJobsPress={() => setGarageScreen(currentMaintenanceRoute)}
              onBillingPress={() => setGarageScreen('quotation')}
              onNotificationsPress={() => openGarageNotifications('garageProfile')}
              onMenuPress={() => setGarageMenuVisible(true)}
            />
          );
        }
        if (garageScreen === 'ocrReview') {
          return (
            <GarageOcrReviewScreen
              garageName={garageProfile.garageName}
              initialDraft={ocrReviewDraft}
              onBackPress={(draft) => {
                setOcrReviewDraft(draft);
                setGarageScreen('overview');
              }}
              onApprovePress={(draft) => setOcrReviewDraft(draft)}
              onRejectPress={(draft) => setOcrReviewDraft(draft)}
              onContinueToServiceRecordPress={(draft) => {
                setOcrReviewDraft(draft);
                const matchedVehicle =
                  garageVehicles.find(
                    (v) =>
                      v.registration.toLowerCase() ===
                      draft.registration.trim().toLowerCase()
                  ) ?? null;
                if (matchedVehicle) {
                  setSelectedGarageVehicle(matchedVehicle);
                }
                setGarageScreen('maintenanceStep1');
              }}
              onGaragePress={() => setGarageScreen('overview')}
              onVehiclesPress={() => setGarageScreen('vehicleRecords')}
              onJobsPress={() => setGarageScreen('ocrReview')}
              onBillingPress={() => setGarageScreen('quotation')}
              onNotificationsPress={() => openGarageNotifications('ocrReview')}
              onMenuPress={() => setGarageMenuVisible(true)}
            />
          );
        }
        if (garageScreen === 'serviceRecordDetail') {
          const resolveVehicleFromRecord = (
            record: GarageServiceRecord
          ): GarageVehicleRecord | null => {
            if (record.vehicleId) {
              const byId = garageVehicles.find((v) => v.id === record.vehicleId);
              if (byId) return byId;
              return {
                id: record.vehicleId,
                registration: record.registration,
                model: record.vehicleModel,
                owner: 'Registered Owner',
                lastService: record.serviceDate,
                status: 'verified',
              };
            }
            return (
              garageVehicles.find(
                (v) =>
                  v.registration.toLowerCase() ===
                  record.registration.toLowerCase()
              ) ?? selectedGarageVehicle
            );
          };

          return (
            <GarageServiceRecordDetailScreen
              recordId={selectedGarageServiceRecordId}
              record={selectedGarageServiceRecord}
              onBackPress={() => setGarageScreen(garageServiceRecordOrigin)}
              onViewVehiclePassportPress={(record) => {
                const matched = resolveVehicleFromRecord(record);
                if (matched) setSelectedGarageVehicle(matched);
                setGarageScreen('vehiclePassport');
              }}
              onAddAnotherRecordPress={(record) => {
                const matchedVehicle = resolveVehicleFromRecord(record);
                if (
                  matchedVehicle &&
                  selectedGarageVehicle &&
                  matchedVehicle.id !== selectedGarageVehicle.id
                ) {
                  setMaintenanceStep2Draft(null);
                  setMaintenanceStep3Draft(null);
                  setPreparedMaintenanceRecord(null);
                }
                if (matchedVehicle) setSelectedGarageVehicle(matchedVehicle);
                setGarageScreen('maintenanceStep1');
              }}
              onGaragePress={() => setGarageScreen('overview')}
              onVehiclesPress={() => setGarageScreen('vehicleRecords')}
              onJobsPress={() => setGarageScreen('serviceRecordDetail')}
              onBillingPress={() => setGarageScreen('quotation')}
              onNotificationsPress={() =>
                openGarageNotifications('serviceRecordDetail')
              }
              onMenuPress={() => setGarageMenuVisible(true)}
            />
          );
        }
        if (garageScreen === 'vehiclePassport') {
          return (
            <GarageVehiclePassportScreen
              vehicle={selectedGarageVehicle}
              onBackPress={() => setGarageScreen('vehicleRecords')}
              onAddServiceRecordPress={(vehicleId) => {
                const foundVehicle =
                  garageVehicles.find((v) => v.id === vehicleId) ??
                  selectedGarageVehicle;
                if (
                  foundVehicle &&
                  selectedGarageVehicle &&
                  foundVehicle.id !== selectedGarageVehicle.id
                ) {
                  setMaintenanceStep2Draft(null);
                  setMaintenanceStep3Draft(null);
                  setPreparedMaintenanceRecord(null);
                }
                if (foundVehicle) setSelectedGarageVehicle(foundVehicle);
                setGarageScreen('maintenanceStep1');
              }}
              onViewFullHistoryPress={() =>
                setGarageScreen('vehicleServiceHistory')
              }
              onTransferOwnershipPress={() => setGarageScreen('ownershipInfo')}
              onGaragePress={() => setGarageScreen('overview')}
              onVehiclesPress={() => setGarageScreen('vehicleRecords')}
              onJobsPress={() => setGarageScreen(currentMaintenanceRoute)}
              onBillingPress={() => setGarageScreen('quotation')}
              onNotificationsPress={() => openGarageNotifications('vehiclePassport')}
              onMenuPress={() => setGarageMenuVisible(true)}
            />
          );
        }
        if (garageScreen === 'vehicleRecords') {
          return (
            <GarageVehicleRecordsScreen
              initialVehicles={garageVehicles}
              unreadNotificationsCount={unreadNotificationsCount}
              onBackPress={() => setGarageScreen('overview')}
              onVehiclesLoaded={handleGarageVehiclesLoaded}
              onViewPassportPress={(vehicleId, veh) => {
                const foundVehicle =
                  veh ??
                  garageVehicles.find((v) => v.id === vehicleId) ??
                  null;
                setSelectedGarageVehicle(foundVehicle);
                setGarageScreen('vehiclePassport');
              }}
              onAddRecordPress={(vehicleId, veh) => {
                const foundVehicle =
                  veh ??
                  garageVehicles.find((v) => v.id === vehicleId) ??
                  null;
                if (
                  foundVehicle &&
                  selectedGarageVehicle &&
                  foundVehicle.id !== selectedGarageVehicle.id
                ) {
                  setMaintenanceStep2Draft(null);
                  setMaintenanceStep3Draft(null);
                  setPreparedMaintenanceRecord(null);
                }
                setSelectedGarageVehicle(foundVehicle);
                setGarageScreen('maintenanceStep1');
              }}
              onGaragePress={() => setGarageScreen('overview')}
              onVehiclesPress={() => setGarageScreen('vehicleRecords')}
              onJobsPress={() => setGarageScreen(currentMaintenanceRoute)}
              onBillingPress={() => setGarageScreen('quotation')}
              onNotificationsPress={() => openGarageNotifications('vehicleRecords')}
              onMenuPress={() => setGarageMenuVisible(true)}
            />
          );
        }
        return (
          <GarageOverviewScreen
            unreadNotificationsCount={unreadNotificationsCount}
            onViewProfilePress={() => setGarageScreen('garageProfile')}
            onAddServiceEntryPress={() => setGarageScreen('maintenanceStep1')}
            onReviewScanPress={() => setGarageScreen('ocrReview')}
            onViewServiceRecordPress={(entryId) => {
              setSelectedGarageServiceRecordId(entryId);
              setSelectedGarageServiceRecord(null);
              setGarageServiceRecordOrigin('overview');
              setGarageScreen('serviceRecordDetail');
            }}
            onVehicleRecordsPress={() => setGarageScreen('vehicleRecords')}
            onQuotationPress={() => setGarageScreen('quotation')}
            onInvoicePress={() => setGarageScreen('invoiceStep1')}
            onInvoiceHistoryPress={() => setGarageScreen('invoiceHistory')}
            onExpensesPress={() => setGarageScreen('garageExpenses')}
            onDocumentsPress={() => setGarageScreen('garageDocuments')}
            onSharingPress={() => setGarageScreen('garageSharing')}
            onAuditLogsPress={() => setGarageScreen('garageAuditLogs')}
            onGaragePress={() => setGarageScreen('overview')}
            onVehiclesPress={() => setGarageScreen('vehicleRecords')}
            onJobsPress={() => setGarageScreen(currentMaintenanceRoute)}
            onBillingPress={() => setGarageScreen('quotation')}
            onNotificationsPress={() => openGarageNotifications('overview')}
            onMenuPress={() => setGarageMenuVisible(true)}
          />
        );
      };

      return (
        <>
          {renderGarageScreen()}
          <GarageMenuDrawer
            visible={garageMenuVisible}
            activeScreen={garageScreen}
            garageName={garageProfile.garageName}
            garageEmail={garageProfile.email}
            onClose={() => setGarageMenuVisible(false)}
            onNavigate={(destination) => {
              setGarageMenuVisible(false);
              if (destination === 'garageNotifications') {
                if (garageScreen !== 'garageNotifications') {
                  setGarageNotificationsOrigin(garageScreen);
                }
                setGarageScreen('garageNotifications');
                return;
              }
              setGarageScreen(destination);
            }}
            onLogout={() => {
              setGarageMenuVisible(false);
              setLogoutError(null);
              setShowLogout(true);
            }}
          />
          <LogoutConfirmation
            visible={showLogout}
            isLoggingOut={isLoggingOut}
            error={logoutError}
            onCancel={() => {
              setLogoutError(null);
              setShowLogout(false);
            }}
            onConfirm={handleConfirmLogout}
          />
        </>
      );
    }
    if (role === 'admin') {
      const adminDisplayName =
        user?.fullName || user?.displayName || user?.name || 'System Administrator';
      const adminEmail = user?.email || '';
      const openAdminLogout = () => {
        setAdminMenuVisible(false);
        setLogoutError(null);
        setShowLogout(true);
      };

      const renderAdminScreen = (): React.ReactNode => {
        if (adminScreen === 'adminUsers') {
          return (
            <AdminUsersScreen
              currentAdminId={user?.id}
              onDashboardPress={() => setAdminScreen('adminDashboard')}
              onGaragesPress={() => setAdminScreen('adminGarages')}
              onAuditLogsPress={() => setAdminScreen('adminAuditLogs')}
              onMenuPress={() => setAdminMenuVisible(true)}
              onLogoutPress={openAdminLogout}
            />
          );
        }
        if (adminScreen === 'adminGarages') {
          return (
            <AdminGarageVerificationScreen
              onDashboardPress={() => setAdminScreen('adminDashboard')}
              onUsersPress={() => setAdminScreen('adminUsers')}
              onAuditLogsPress={() => setAdminScreen('adminAuditLogs')}
              onMenuPress={() => setAdminMenuVisible(true)}
              onLogoutPress={openAdminLogout}
            />
          );
        }
        if (adminScreen === 'adminNotifications') {
          return (
            <AdminNotificationsScreen
              unreadNotificationsCount={unreadNotificationsCount}
              onUnreadCountChange={setUnreadNotificationsCount}
              onBackPress={() => setAdminScreen('adminDashboard')}
              onMenuPress={() => setAdminMenuVisible(true)}
              onDashboardPress={() => setAdminScreen('adminDashboard')}
              onUsersPress={() => setAdminScreen('adminUsers')}
              onGaragesPress={() => setAdminScreen('adminGarages')}
              onAuditLogsPress={() => setAdminScreen('adminAuditLogs')}
            />
          );
        }
        if (adminScreen === 'adminAuditLogs') {
          return (
            <AdminAuditLogsScreen
              onDashboardPress={() => setAdminScreen('adminDashboard')}
              onUsersPress={() => setAdminScreen('adminUsers')}
              onGaragesPress={() => setAdminScreen('adminGarages')}
              onMenuPress={() => setAdminMenuVisible(true)}
              onLogoutPress={openAdminLogout}
            />
          );
        }
        return (
          <AdminDashboardScreen
            adminName={adminDisplayName}
            adminEmail={adminEmail}
            unreadNotificationsCount={unreadNotificationsCount}
            onUsersPress={() => setAdminScreen('adminUsers')}
            onGaragesPress={() => setAdminScreen('adminGarages')}
            onNotificationsPress={() => setAdminScreen('adminNotifications')}
            onAuditLogsPress={() => setAdminScreen('adminAuditLogs')}
            onMenuPress={() => setAdminMenuVisible(true)}
            onLogoutPress={openAdminLogout}
          />
        );
      };

      return (
        <>
          {renderAdminScreen()}
          <AdminMenuDrawer
            visible={adminMenuVisible}
            activeScreen={adminScreen}
            adminName={adminDisplayName}
            adminEmail={adminEmail}
            onClose={() => setAdminMenuVisible(false)}
            onNavigate={(destination) => {
              setAdminMenuVisible(false);
              setAdminScreen(destination);
            }}
            onLogout={openAdminLogout}
          />
          <LogoutConfirmation
            visible={showLogout}
            isLoggingOut={isLoggingOut}
            error={logoutError}
            onCancel={() => {
              setLogoutError(null);
              setShowLogout(false);
            }}
            onConfirm={handleConfirmLogout}
          />
        </>
      );
    }
    return (
      <SafeAreaView style={styles.pendingContainer}>
        <Image
          source={require('./assets/autocare-logo.png')}
          style={styles.loadingLogo}
          resizeMode="contain"
          accessible
          accessibilityLabel="AutoCare 360 Logo"
        />
        <Text style={styles.pendingTitle} accessibilityRole="header">
          Unsupported Account Role
        </Text>
        <Text style={styles.pendingMessage}>
          This account role is not authorized for this mobile view. Please sign out and log in with an authorized account.
        </Text>
        <TouchableOpacity
          style={styles.pendingLogoutBtn}
          onPress={() => {
            setLogoutError(null);
            setShowLogout(true);
          }}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Sign Out"
        >
          <Text style={styles.pendingLogoutText}>Sign Out</Text>
        </TouchableOpacity>
        <LogoutConfirmation
          visible={showLogout}
          isLoggingOut={isLoggingOut}
          error={logoutError}
          onCancel={() => {
            setLogoutError(null);
            setShowLogout(false);
          }}
          onConfirm={handleConfirmLogout}
        />
      </SafeAreaView>
    );
}

/**
 * Root App Navigator:
 * 1) Startup session restore -> Loading screen (prevents flashing wrong screen/role)
 * 2) Unauthenticated -> AuthStack ONLY (no bottom tabs, no role drawers, no app shell)
 * 3) Authenticated -> Role-isolated AuthenticatedRoleNavigator (keyed by user.id so logout/role changes unmount cleanly)
 */
function RootNavigator() {
  const { user, isAuthenticated, isInitializing } = useAuth();

  if (isInitializing) {
    return (
      <SafeAreaView
        style={styles.loadingContainer}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Initializing AutoCare 360"
      >
        <Image
          source={require('./assets/autocare-logo.png')}
          style={styles.loadingLogo}
          resizeMode="contain"
          accessible
          accessibilityLabel="AutoCare 360 Logo"
        />
        <ActivityIndicator size="large" color="#0056A2" />
        <Text style={styles.loadingText}>Initializing AutoCare 360...</Text>
      </SafeAreaView>
    );
  }

  if (!isAuthenticated || !user) {
    return <AuthStack />;
  }

  return <AuthenticatedRoleNavigator key={`${user.id}:${user.role}`} />;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppErrorBoundary>
        <AuthProvider>
          <View style={styles.appRoot}>
            <StatusBar style="dark" />
            <RootNavigator />
          </View>
        </AuthProvider>
      </AppErrorBoundary>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  appRoot: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingLogo: {
    width: 220,
    height: 60,
    marginBottom: 24,
  },
  loadingText: {
    color: '#64748b',
    fontSize: 13,
    marginTop: 16,
    fontWeight: '600',
  },
  pendingContainer: {
    flex: 1,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
  },
  pendingTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
    textAlign: 'center',
    marginBottom: 10,
  },
  pendingMessage: {
    fontSize: 14,
    lineHeight: 21,
    color: '#475569',
    textAlign: 'center',
    marginBottom: 24,
    maxWidth: 340,
  },
  pendingLogoutBtn: {
    backgroundColor: '#0056A2',
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingVertical: 12,
    minWidth: 160,
    alignItems: 'center',
  },
  pendingLogoutText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
});
