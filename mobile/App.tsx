import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  View,
  ActivityIndicator,
  Text,
  Image,
  TouchableOpacity,
  BackHandler,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { LoginScreen } from './src/screens/LoginScreen';
import { RegisterScreen } from './src/screens/RegisterScreen';
import { ForgotPasswordScreen } from './src/screens/ForgotPasswordScreen';
import { VerifyCodeScreen } from './src/screens/VerifyCodeScreen';
import { ResetPasswordScreen } from './src/screens/ResetPasswordScreen';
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
import { OwnerQuotationsScreen } from './src/screens/OwnerQuotationsScreen';
import { ShareLink, vehicleToVehicleItem } from './src/types/domain.types';
import { vehiclesService } from './src/services/vehicles.service';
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
import { AdminAuditLogsScreen } from './src/screens/AdminAuditLogsScreen';
import { GarageOverviewScreen } from './src/screens/GarageOverviewScreen';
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
import { GarageNotificationsScreen } from './src/screens/GarageNotificationsScreen';
import { LogoutConfirmation } from './src/components/LogoutConfirmation';
import { OwnerMenuDrawer } from './src/components/OwnerMenuDrawer';
import { GarageMenuDrawer } from './src/components/GarageMenuDrawer';
import {
  AdminMenuDestination,
  AdminMenuDrawer,
} from './src/components/AdminMenuDrawer';

type AuthScreen = 'login' | 'register' | 'forgotPassword' | 'verifyCode' | 'resetPassword';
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
  | 'notifications'
  | 'createNotification'
  | 'profile'
  | 'editProfile';
type GarageScreen =
  | 'overview'
  | 'garageProfile'
  | 'garageNotifications'
  | 'vehicleRecords'
  | 'vehiclePassport'
  | 'vehicleServiceHistory'
  | 'ownershipInfo'
  | 'garageExpenses'
  | 'serviceRecordDetail'
  | 'ocrReview'
  | 'maintenanceStep1'
  | 'maintenanceStep2'
  | 'maintenanceStep3'
  | 'quotation'
  | 'invoiceStep1'
  | 'invoiceStep2';

type GarageNotificationsOrigin = Exclude<GarageScreen, 'garageNotifications'>;
type AdminScreen = AdminMenuDestination;

function MainNavigator() {
  const { user, isAuthenticated, isLoading, logout, updateProfile } = useAuth();
  const [currentScreen, setCurrentScreen] = useState<AuthScreen>('login');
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
  const [addExpenseOrigin, setAddExpenseOrigin] = useState<'expenseTracking' | 'itemizedExpenseLedger'>('expenseTracking');
  const [notificationDraft, setNotificationDraft] = useState<NotificationDraftData | null>(null);
  const [secureLinkStep1Draft, setSecureLinkStep1Draft] =
    useState<SecureLinkStep1Data | null>(null);
  const [secureLinkStep2Draft, setSecureLinkStep2Draft] =
    useState<SecureLinkStep2Data | null>(null);
  const [qrConfigDraft, setQrConfigDraft] = useState<QrConfigData | null>(null);
  const [accessLevelStep1Draft, setAccessLevelStep1Draft] =
    useState<AccessLevelStep1Data | null>(null);
  const [selectedRecordsStep2Draft, setSelectedRecordsStep2Draft] =
    useState<SelectedRecordsStep2Data | null>(null);
  const [, setAccessPermissionPreparedLocally] = useState<boolean>(false);
  const [protectedViewingStep1Draft, setProtectedViewingStep1Draft] =
    useState<ProtectedViewingStep1Data | null>(null);
  const [protectedViewingStep2Draft, setProtectedViewingStep2Draft] =
    useState<ProtectedViewingStep2Data | null>(null);
  const [, setProtectedViewingPreparedLocally] = useState<boolean>(false);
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
  const [prefilledEmail, setPrefilledEmail] = useState<string>('');
  const [loginSuccessNotice, setLoginSuccessNotice] = useState<string | null>(null);
  const [recoveryIdentifier, setRecoveryIdentifier] = useState<string>('');
  const [recoveryNotice, setRecoveryNotice] = useState<string | null>(null);
  const [recoveryDevCode, setRecoveryDevCode] = useState<string | null>(null);
  const [recoveryResetToken, setRecoveryResetToken] = useState<string>('');

  // Hydrate Owner & Garage profiles + initial Owner vehicle list from authenticated AuthContext user
  useEffect(() => {
    if (!user) {
      setOwnerProfile(DEFAULT_OWNER_PROFILE);
      setGarageProfile(DEFAULT_GARAGE_PROFILE);
      setVehicles([]);
      setSelectedVehicle(null);
      setSelectedShareLink(null);
      return;
    }

    if (user.role === 'owner') {
      setOwnerProfile(buildOwnerProfileFromUser(user));
      let active = true;
      vehiclesService
        .getVehicles()
        .then((list) => {
          if (!active) return;
          const mapped = list.map(vehicleToVehicleItem);
          setVehicles(mapped);
          setSelectedVehicle((prev) =>
            prev ? mapped.find((v) => v.id === prev.id) ?? mapped[0] ?? null : mapped[0] ?? null
          );
        })
        .catch(() => {
          // Individual screens handle loading/error/retry states
        });
      return () => {
        active = false;
      };
    } else if (user.role === 'garage') {
      setGarageProfile(buildGarageProfileFromUser(user));
    }
  }, [user]);

  const handleConfirmLogout = async () => {
    setIsLoggingOut(true);
    setLogoutError(null);
    try {
      await logout();
      setShowLogout(false);
      setOwnerScreen('home');
      setSecureLinkStep1Draft(null);
      setSecureLinkStep2Draft(null);
      setQrConfigDraft(null);
      setAccessLevelStep1Draft(null);
      setSelectedRecordsStep2Draft(null);
      setAccessPermissionPreparedLocally(false);
      setProtectedViewingStep1Draft(null);
      setProtectedViewingStep2Draft(null);
      setProtectedViewingPreparedLocally(false);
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
      setOwnerProfile(DEFAULT_OWNER_PROFILE);
      setGarageProfile(DEFAULT_GARAGE_PROFILE);
      setVehicles([]);
      setSelectedVehicle(null);
      setSelectedShareLink(null);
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
      setRecoveryIdentifier('');
      setRecoveryNotice(null);
      setRecoveryDevCode(null);
      setRecoveryResetToken('');
      setLoginSuccessNotice(null);
      setCurrentScreen('login');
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

      if (!isAuthenticated) {
        if (currentScreen === 'resetPassword') {
          setCurrentScreen('verifyCode');
          return true;
        }
        if (currentScreen === 'verifyCode') {
          setRecoveryResetToken('');
          setCurrentScreen('forgotPassword');
          return true;
        }
        if (currentScreen === 'forgotPassword' || currentScreen === 'register') {
          setCurrentScreen('login');
          return true;
        }
        return false;
      }

      const activeRole = user?.role || 'owner';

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
          case 'ownerQrImport':
            setOwnerScreen('records');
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
            setOwnerScreen(selectedShareLink ? 'sharingHub' : 'secureLinkProtection');
            return true;
          case 'qrReady':
            setOwnerScreen(selectedShareLink ? 'sharingHub' : 'qrConfigure');
            return true;
          case 'selectedRecords':
            setOwnerScreen('accessLevel');
            return true;
          case 'reviewPermission':
            setOwnerScreen('selectedRecords');
            return true;
          case 'accessGranted':
            setOwnerScreen('reviewPermission');
            return true;
          case 'protectedViewingSetup':
            setOwnerScreen('protectedSharingOverview');
            return true;
          case 'dataVisibility':
            setOwnerScreen('protectedViewingSetup');
            return true;
          case 'protectedPassportViewer':
            setOwnerScreen('dataVisibility');
            return true;
          case 'protectedAccessReady':
            setOwnerScreen('protectedPassportViewer');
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
    isAuthenticated,
    currentScreen,
    user?.role,
    ownerScreen,
    garageScreen,
    adminScreen,
    editVehicleOrigin,
    manualServiceOrigin,
    addExpenseOrigin,
    maintenanceHistoryOrigin,
    expenseTrackingOrigin,
    selectedVehicle,
    selectedShareLink,
    maintenanceForecastOrigin,
    whyThisScoreOrigin,
    sourcesUpdatesOrigin,
    garageNotificationsOrigin,
    garageServiceRecordOrigin,
  ]);

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <Image
          source={require('./assets/autocare-logo.png')}
          style={styles.loadingLogo}
          resizeMode="contain"
        />
        <ActivityIndicator size="large" color="#0056A2" />
        <Text style={styles.loadingText}>Initializing AutoCare 360...</Text>
      </View>
    );
  }

  if (isAuthenticated) {
    const role = user?.role || 'owner';
    if (role === 'owner') {
      const renderOwnerScreen = (): React.ReactNode => {
      if (ownerScreen === 'editProfile') {
        return (
          <EditProfileScreen
            initialProfile={ownerProfile}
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
      if (ownerScreen === 'addExpense') {
        return (
          <AddExpenseScreen
            selectedVehicle={selectedVehicle}
            vehicles={vehicles}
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
            step1Data={protectedViewingStep1Draft}
            step2Data={protectedViewingStep2Draft}
            onBackPress={() => setOwnerScreen('protectedPassportViewer')}
            onDonePress={() => setOwnerScreen('protectedSharingOverview')}
            onViewPassportPress={() => setOwnerScreen('protectedPassportViewer')}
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
            onBackPress={() => setOwnerScreen('dataVisibility')}
            onEditVisibilityPress={() => setOwnerScreen('dataVisibility')}
            onContinuePress={() => {
              setProtectedViewingPreparedLocally(true);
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
            initialDraft={protectedViewingStep2Draft}
            onBackPress={(draft) => {
              setProtectedViewingStep2Draft(draft);
              setOwnerScreen('protectedViewingSetup');
            }}
            onSaveDraftPress={(draft) => setProtectedViewingStep2Draft(draft)}
            onContinuePress={(data) => {
              setProtectedViewingStep2Draft(data);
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
            initialDraft={protectedViewingStep1Draft}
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
            onBackPress={() => setOwnerScreen('sharingHub')}
            onViewSharingHubPress={() => setOwnerScreen('sharingHub')}
            onSetupProtectedViewingPress={() =>
              setOwnerScreen('protectedViewingSetup')
            }
            onActiveProtectedAccessPress={() =>
              setOwnerScreen('protectedAccessReady')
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
      if (ownerScreen === 'accessGranted') {
        return (
          <AccessGrantedScreen
            step1Data={accessLevelStep1Draft}
            step2Data={selectedRecordsStep2Draft}
            onBackPress={() => setOwnerScreen('reviewPermission')}
            onDonePress={() => setOwnerScreen('sharingHub')}
            onViewDetailsPress={() => setOwnerScreen('reviewPermission')}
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
            onBackPress={() => setOwnerScreen('selectedRecords')}
            onEditAccessLevelPress={() => setOwnerScreen('accessLevel')}
            onEditSelectedRecordsPress={() => setOwnerScreen('selectedRecords')}
            onGrantAccessPress={() => {
              setAccessPermissionPreparedLocally(true);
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
            initialDraft={accessLevelStep1Draft}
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
            vehicles={vehicles}
            qrConfig={qrConfigDraft}
            existingLink={selectedShareLink}
            onBackPress={() => setOwnerScreen(selectedShareLink ? 'sharingHub' : 'qrConfigure')}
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
            initialDraft={qrConfigDraft}
            onBackPress={(draft) => {
              setQrConfigDraft(draft);
              setOwnerScreen('sharingHub');
            }}
            onSaveDraftPress={(draft) => setQrConfigDraft(draft)}
            onContinuePress={(data) => {
              setQrConfigDraft(data);
              setSelectedShareLink(null);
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
            vehicles={vehicles}
            step1Data={secureLinkStep1Draft}
            step2Data={secureLinkStep2Draft}
            existingLink={selectedShareLink}
            onBackPress={() =>
              setOwnerScreen(selectedShareLink ? 'sharingHub' : 'secureLinkProtection')
            }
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
            initialDraft={secureLinkStep2Draft}
            onBackPress={(draft) => {
              setSecureLinkStep2Draft(draft);
              setOwnerScreen('secureLinkRecipient');
            }}
            onSaveDraftPress={(draft) => setSecureLinkStep2Draft(draft)}
            onContinuePress={(data) => {
              setSecureLinkStep2Draft(data);
              setSelectedShareLink(null);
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
            initialDraft={secureLinkStep1Draft}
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
            onVehicleUpdated={(updated) => {
              setSelectedVehicle(updated);
              setVehicles((prev) =>
                prev.map((v) => (v.id === updated.id ? updated : v))
              );
            }}
            onBack={() => setOwnerScreen('vehicles')}
            onHomePress={() => setOwnerScreen('home')}
            onRecordsPress={() => setOwnerScreen('records')}
            onProfilePress={() => setOwnerScreen('profile')}
            onEditVehiclePress={(veh) => {
              setSelectedVehicle(veh);
              setEditVehicleOrigin('viewVehicle');
              setOwnerScreen('editVehicle');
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
            onBack={() => setOwnerScreen('expenseTracking')}
            onAddExpensePress={() => {
              setAddExpenseOrigin('itemizedExpenseLedger');
              setOwnerScreen('addExpense');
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
            initialDraft={notificationDraft}
            onBack={() => setOwnerScreen('notifications')}
            onCancel={() => setOwnerScreen('notifications')}
            onSaveDraft={(draft) => {
              setNotificationDraft(draft);
              setOwnerScreen('notifications');
            }}
            onSave={() => {
              setNotificationDraft(null);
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
      if (ownerScreen === 'notifications') {
        return (
          <NotificationsScreen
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
            onBackPress={() => setOwnerScreen('records')}
            onImportSuccess={() => {
              vehiclesService
                .getVehicles()
                .then((list) => setVehicles(list.map(vehicleToVehicleItem)))
                .catch(() => {});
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
            onTransferRecordsPress={() => setOwnerScreen('transferVehicleRecords')}
            onExpenseTrackingPress={() => {
              setExpenseTrackingOrigin('records');
              setOwnerScreen('expenseTracking');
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
            onVehiclesLoaded={(loaded) => {
              setVehicles(loaded);
              setSelectedVehicle((prev) =>
                prev
                  ? loaded.find((v) => v.id === prev.id) ?? loaded[0] ?? null
                  : loaded[0] ?? null
              );
            }}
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
            onHomePress={() => setOwnerScreen('home')}
            onVehiclesPress={() => setOwnerScreen('vehicles')}
            onRecordsPress={() => setOwnerScreen('records')}
            onEditProfilePress={() => setOwnerScreen('editProfile')}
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
    if (role === 'garage') {
      if (user?.status === 'pending') {
        return (
          <View style={styles.pendingContainer}>
            <Image
              source={require('./assets/autocare-logo.png')}
              style={styles.loadingLogo}
              resizeMode="contain"
            />
            <Text style={styles.pendingTitle}>Garage Verification Pending</Text>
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
            >
              <Text style={styles.pendingLogoutText}>
                {isLoggingOut ? 'Signing out...' : 'Sign Out'}
              </Text>
            </TouchableOpacity>
          </View>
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
        if (garageScreen === 'garageNotifications') {
          return (
            <GarageNotificationsScreen
              onBackPress={() => setGarageScreen(garageNotificationsOrigin)}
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
              onSaveProfile={(updated) => setGarageProfile(updated)}
              onBackPress={() => setGarageScreen('overview')}
              onViewVehicleRecordsPress={() => setGarageScreen('vehicleRecords')}
              onAddServiceEntryPress={() => setGarageScreen('maintenanceStep1')}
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
              onBackPress={() => setGarageScreen('overview')}
              onVehiclesLoaded={(list) => setGarageVehicles(list)}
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
            onExpensesPress={() => setGarageScreen('garageExpenses')}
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
            onUsersPress={() => setAdminScreen('adminUsers')}
            onGaragesPress={() => setAdminScreen('adminGarages')}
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
      <View style={styles.pendingContainer}>
        <Image
          source={require('./assets/autocare-logo.png')}
          style={styles.loadingLogo}
          resizeMode="contain"
        />
        <Text style={styles.pendingTitle}>Unsupported Account Role</Text>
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
      </View>
    );
  }

  if (currentScreen === 'register') {
    return (
      <RegisterScreen
        onNavigateToLogin={(email) => {
          if (email) setPrefilledEmail(email);
          setCurrentScreen('login');
        }}
      />
    );
  }

  if (currentScreen === 'forgotPassword') {
    return (
      <ForgotPasswordScreen
        initialIdentifier={recoveryIdentifier}
        onNavigateToLogin={() => {
          setRecoveryResetToken('');
          setRecoveryDevCode(null);
          setCurrentScreen('login');
        }}
        onContinue={({ email, message, devCode }) => {
          setRecoveryIdentifier(email);
          setRecoveryNotice(message);
          setRecoveryDevCode(devCode || null);
          setRecoveryResetToken('');
          setCurrentScreen('verifyCode');
        }}
      />
    );
  }

  if (currentScreen === 'verifyCode') {
    return (
      <VerifyCodeScreen
        identifier={recoveryIdentifier}
        initialMessage={recoveryNotice}
        devCode={recoveryDevCode}
        onBack={() => {
          setRecoveryResetToken('');
          setCurrentScreen('forgotPassword');
        }}
        onContinue={(resetToken) => {
          setRecoveryResetToken(resetToken);
          setCurrentScreen('resetPassword');
        }}
      />
    );
  }

  if (currentScreen === 'resetPassword') {
    return (
      <ResetPasswordScreen
        email={recoveryIdentifier}
        resetToken={recoveryResetToken}
        onBack={() => setCurrentScreen('verifyCode')}
        onContinue={(successMessage) => {
          const emailForLogin = recoveryIdentifier;
          setPrefilledEmail(emailForLogin);
          setLoginSuccessNotice(successMessage);
          setRecoveryIdentifier('');
          setRecoveryNotice(null);
          setRecoveryDevCode(null);
          setRecoveryResetToken('');
          setCurrentScreen('login');
        }}
      />
    );
  }

  return (
    <LoginScreen
      initialEmail={prefilledEmail}
      successNotice={loginSuccessNotice}
      onDismissSuccessNotice={() => setLoginSuccessNotice(null)}
      onNavigateToRegister={() => {
        setLoginSuccessNotice(null);
        setCurrentScreen('register');
      }}
      onNavigateToForgotPassword={() => {
        setLoginSuccessNotice(null);
        setCurrentScreen('forgotPassword');
      }}
    />
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <View style={styles.appRoot}>
          <StatusBar style="dark" />
          <MainNavigator />
        </View>
      </AuthProvider>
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
