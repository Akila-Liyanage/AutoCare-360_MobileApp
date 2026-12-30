import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  RefreshControl,
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  Image,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { VehicleItem } from './VehiclesScreen';
import { DEFAULT_OWNER_PROFILE, OwnerProfileData } from './EditProfileScreen';
import { vehiclesService } from '../services/vehicles.service';
import { servicesService } from '../services/services.service';
import { expensesService } from '../services/expenses.service';
import { documentsService } from '../services/documents.service';
import { ApiError } from '../types/api.types';
import {
  ExpenseSummary,
  formatLkr,
  formatShortDate,
  HealthScoreAssessment,
  ServiceRecord,
  VehicleDocument,
  vehicleToVehicleItem,
} from '../types/domain.types';
import {
  DocumentPreviewData,
  DocumentPreviewModal,
} from '../components/DocumentPreviewModal';
import {
  InlineNotice,
  InlineRefreshBar,
  NotificationBellButton,
} from '../components/ui';

export type VehicleDetailScreenProps = {
  vehicle: VehicleItem | null;
  ownerProfile?: OwnerProfileData;
  unreadNotificationsCount?: number;
  onVehicleUpdated?: (updated: VehicleItem) => void;
  onBack: () => void;
  onHomePress: () => void;
  onRecordsPress?: () => void;
  onProfilePress: () => void;
  onEditVehiclePress?: (vehicle: VehicleItem) => void;
  onDocumentsPress?: (vehicle: VehicleItem) => void;
  onQuotationsPress?: (vehicle: VehicleItem) => void;
  onAddManualServicePress?: (vehicle: VehicleItem) => void;
  onScanServiceQrPress?: () => void;
  onViewCompleteHistoryPress?: () => void;
  onTransferRecordsPress?: () => void;
  onExpenseTrackingPress?: () => void;
  onSecureSharingPress?: () => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
};

const formatMileage = (mileage?: string | number): string => {
  if (mileage === undefined || mileage === null || mileage === '') {
    return '0 km';
  }
  const numeric =
    typeof mileage === 'number'
      ? mileage
      : Number(String(mileage).replace(/[^\d]/g, ''));
  if (!Number.isFinite(numeric) || numeric < 0) {
    return `${mileage} km`;
  }
  return `${numeric.toLocaleString()} km`;
};

export const VehicleDetailScreen: React.FC<VehicleDetailScreenProps> = ({
  vehicle: initialVehicle,
  ownerProfile = DEFAULT_OWNER_PROFILE,
  unreadNotificationsCount = 0,
  onVehicleUpdated,
  onBack,
  onHomePress,
  onRecordsPress,
  onProfilePress,
  onEditVehiclePress,
  onDocumentsPress,
  onQuotationsPress,
  onAddManualServicePress,
  onScanServiceQrPress,
  onViewCompleteHistoryPress,
  onTransferRecordsPress,
  onExpenseTrackingPress,
  onSecureSharingPress,
  onNotificationsPress,
  onMenuPress,
}) => {
  const [vehicle, setVehicle] = useState<VehicleItem | null>(initialVehicle);
  const [recentServices, setRecentServices] = useState<ServiceRecord[]>([]);
  const [expenseSummary, setExpenseSummary] = useState<ExpenseSummary | null>(null);
  const [documents, setDocuments] = useState<VehicleDocument[]>([]);
  const [health, setHealth] = useState<HealthScoreAssessment | null>(null);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<DocumentPreviewData | null>(null);

  const vehicleId = initialVehicle?.id;
  const onVehicleUpdatedRef = useRef(onVehicleUpdated);
  onVehicleUpdatedRef.current = onVehicleUpdated;
  const hasLoadedOnceRef = useRef<boolean>(false);
  const inFlightRef = useRef<boolean>(false);

  const loadDetails = useCallback(
    async (isRefresh = false) => {
      if (!vehicleId) {
        setIsInitialLoading(false);
        setIsRefreshing(false);
        return;
      }
      if (inFlightRef.current) return;
      inFlightRef.current = true;

      if (isRefresh || hasLoadedOnceRef.current) {
        setIsRefreshing(true);
      } else {
        setIsInitialLoading(true);
      }
      setErrorMsg(null);
      try {
        const [freshVehicle, servicesRes, expenseRes, docsRes, healthRes] =
          await Promise.allSettled([
            vehiclesService.getVehicleById(vehicleId),
            servicesService.getVehicleServices(vehicleId),
            expensesService.getExpenseSummary(vehicleId),
            documentsService.getVehicleDocuments(vehicleId),
            vehiclesService.getVehicleHealthScore(vehicleId),
          ]);

        if (freshVehicle.status === 'fulfilled') {
          const mapped = vehicleToVehicleItem(freshVehicle.value);
          setVehicle(mapped);
          hasLoadedOnceRef.current = true;
          onVehicleUpdatedRef.current?.(mapped);
        } else {
          const err = freshVehicle.reason;
          setErrorMsg(
            err instanceof ApiError
              ? err.message
              : 'Unable to load vehicle details.'
          );
        }

        if (servicesRes.status === 'fulfilled') {
          setRecentServices(servicesRes.value.slice(0, 5));
        }
        if (expenseRes.status === 'fulfilled') {
          setExpenseSummary(expenseRes.value);
        }
        if (docsRes.status === 'fulfilled') {
          setDocuments(docsRes.value);
        }
        if (healthRes.status === 'fulfilled') {
          setHealth(healthRes.value);
        }
      } finally {
        inFlightRef.current = false;
        setIsInitialLoading(false);
        setIsRefreshing(false);
      }
    },
    [vehicleId]
  );

  useEffect(() => {
    setVehicle(initialVehicle);
  }, [initialVehicle]);

  useEffect(() => {
    hasLoadedOnceRef.current = false;
    loadDetails(false);
  }, [loadDetails]);

  if (!vehicle) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 12 }}>
          <Ionicons name="car-outline" size={38} color="#94a3b8" />
          <Text style={{ fontSize: 16, fontWeight: '700', color: '#0f172a' }}>
            No vehicle selected
          </Text>
          <Text style={{ fontSize: 13, color: '#64748b', textAlign: 'center' }}>
            Choose one of your registered vehicles from My Vehicles to inspect its passport.
          </Text>
          <TouchableOpacity
            style={styles.transferRecordsButton}
            onPress={onBack}
            activeOpacity={0.85}
          >
            <Text style={styles.transferRecordsButtonText}>Back to Vehicles</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const displayMileage = formatMileage(vehicle.mileage);
  const ownerName = vehicle.ownerName || ownerProfile.fullName || 'Not provided';
  const region =
    vehicle.registrationJurisdiction || ownerProfile.primaryRegion || 'Not provided';
  const trustScoreValue = health?.trustScore ?? null;
  const passedChecks = health
    ? health.auditChecks.filter((c) => c.passed).length
    : 0;
  const totalChecks = health ? health.auditChecks.length : 0;
  const serviceStatusText = health?.metrics.serviceOverdue
    ? 'Service due'
    : recentServices.length > 0
    ? 'Up to date'
    : 'No records yet';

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
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => loadDetails(true)}
            tintColor="#0056A2"
          />
        }
      >
        {isInitialLoading || isRefreshing ? (
          <InlineRefreshBar
            label={isInitialLoading ? 'Loading vehicle details...' : 'Updating vehicle details...'}
          />
        ) : null}

        {errorMsg ? (
          <View style={{ marginBottom: 12 }}>
            <InlineNotice
              tone="error"
              message={errorMsg}
              actionLabel="Retry"
              onAction={() => loadDetails(true)}
            />
          </View>
        ) : null}
        {/* 2. TOP SECTION */}
        <View style={styles.pageHeaderSection}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={onBack}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="arrow-back" size={16} color="#0056A2" />
            <Text style={styles.backButtonText}>Back to Vehicles</Text>
          </TouchableOpacity>

          <View style={styles.topBadgeRow}>
            <View style={styles.statusBadgeGreen}>
              <Ionicons name="checkmark-circle" size={11} color="#15803d" />
              <Text style={styles.statusBadgeGreenText}>{vehicle.status}</Text>
            </View>
            <View style={styles.passportBadgeBlue}>
              <Ionicons name="shield-checkmark" size={11} color="#0056A2" />
              <Text style={styles.passportBadgeBlueText}>
                PASSPORT {vehicle.passportStatus}
              </Text>
            </View>
          </View>

          <Text style={styles.pageTitle}>{vehicle.name}</Text>
          <Text style={styles.pageSubtitle}>
            {vehicle.registration} · {displayMileage}
          </Text>
        </View>

        {/* 3. VEHICLE IMAGE / HERO AREA */}
        <LinearGradient
          colors={['#0056A2', '#0891b2', '#0d9488']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          <Image
            source={require('../../assets/bg-fade.png')}
            style={styles.heroBgOverlay}
            resizeMode="cover"
          />

          <View style={styles.heroTopRow}>
            <View style={styles.heroPlatePill}>
              <Ionicons name="card-outline" size={12} color="#ffffff" />
              <Text style={styles.heroPlateText}>{vehicle.registration}</Text>
            </View>

            <View style={styles.heroScorePill}>
              <Ionicons name="shield-checkmark" size={12} color="#86efac" />
              <Text style={styles.heroScorePillText}>
                {trustScoreValue !== null ? `Trust ${trustScoreValue} / 100` : 'Trust Score —'}
              </Text>
            </View>
          </View>

          <View style={styles.heroVisualCenter}>
            <View style={styles.heroCarCircle}>
              <Ionicons name="car-sport" size={56} color="#ffffff" />
            </View>
            <Text style={styles.heroVehicleName}>{vehicle.name}</Text>
            <Text style={styles.heroVehicleSub}>
              Digital Vehicle Passport · Universal VMR
            </Text>
          </View>

          <View style={styles.heroSpecsRow}>
            <View style={styles.heroSpecItem}>
              <Text style={styles.heroSpecLabel}>Year</Text>
              <Text style={styles.heroSpecValue}>{vehicle.year}</Text>
            </View>

            <View style={styles.heroSpecDivider} />

            <View style={styles.heroSpecItem}>
              <Text style={styles.heroSpecLabel}>Fuel</Text>
              <Text style={styles.heroSpecValue}>{vehicle.fuel}</Text>
            </View>

            <View style={styles.heroSpecDivider} />

            <View style={styles.heroSpecItem}>
              <Text style={styles.heroSpecLabel}>Mileage</Text>
              <Text style={styles.heroSpecValue}>{displayMileage}</Text>
            </View>
          </View>

          {vehicle.vin || vehicle.color || vehicle.transmission ? (
            <View style={styles.heroExtraTagsRow}>
              {vehicle.color ? (
                <View style={styles.heroExtraTag}>
                  <Text style={styles.heroExtraTagText}>{vehicle.color}</Text>
                </View>
              ) : null}
              {vehicle.transmission ? (
                <View style={styles.heroExtraTag}>
                  <Text style={styles.heroExtraTagText}>{vehicle.transmission}</Text>
                </View>
              ) : null}
              {vehicle.vin ? (
                <View style={styles.heroExtraTag}>
                  <Text style={styles.heroExtraTagText} numberOfLines={1}>
                    VIN: {vehicle.vin}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </LinearGradient>

        {/* 4. STATUS SUMMARY CARDS */}
        <View style={styles.statusCardsRow}>
          <View style={styles.statusSummaryCard}>
            <View style={styles.statusCardHeader}>
              <View style={styles.statusIconGreen}>
                <Ionicons name="checkmark-done-outline" size={16} color="#15803d" />
              </View>
              <Text style={styles.statusCardLabel}>Service status</Text>
            </View>
            <Text style={styles.statusCardValueGreen}>{serviceStatusText}</Text>
          </View>

          <TouchableOpacity
            style={styles.statusSummaryCard}
            onPress={() => onExpenseTrackingPress?.()}
            activeOpacity={0.8}
          >
            <View style={styles.statusCardHeader}>
              <View style={styles.statusIconBlue}>
                <Ionicons name="wallet-outline" size={16} color="#0056A2" />
              </View>
              <Text style={styles.statusCardLabel}>Total recorded cost</Text>
            </View>
            <Text style={styles.statusCardValueBlue}>
              {expenseSummary ? formatLkr(expenseSummary.totalExpense) : 'LKR 0'}
            </Text>
            <Text style={styles.expenseLinkHint}>Expense tracking →</Text>
          </TouchableOpacity>
        </View>

        {/* 5. OWNERSHIP & PASSPORT DETAILS CARD */}
        <View style={styles.card}>
          <View style={styles.cardTitleRow}>
            <Ionicons name="lock-closed-outline" size={17} color="#0056A2" />
            <Text style={styles.cardTitle}>
              Ownership &amp; Passport Details
            </Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.detailRow}>
            <View style={styles.detailTopLine}>
              <Text style={styles.detailLabel}>Registered owner</Text>
              <View style={styles.statusBadgeGreen}>
                <Ionicons name="checkmark-circle" size={11} color="#15803d" />
                <Text style={styles.statusBadgeGreenText}>
                  {(vehicle.backendStatus || 'active').toUpperCase()}
                </Text>
              </View>
            </View>
            <Text style={styles.detailValue}>{ownerName}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.inlineRow}>
            <Text style={styles.detailLabel}>Registered on</Text>
            <Text style={styles.inlineValue}>
              {vehicle.createdAt ? formatShortDate(vehicle.createdAt) : 'Not available'}
            </Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.inlineRow}>
            <Text style={styles.detailLabel}>Registration region</Text>
            <Text style={styles.inlineValue}>{region}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.inlineRow}>
            <Text style={styles.detailLabel}>VIN / Chassis</Text>
            <Text style={styles.inlineValueMono}>{vehicle.vin || 'Not provided'}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.inlineRow}>
            <Text style={styles.detailLabel}>Engine number</Text>
            <Text style={styles.inlineValueMono}>
              {vehicle.engineNumber || 'Not provided'}
            </Text>
          </View>

          <View style={styles.divider} />

          <View style={[styles.inlineRow, styles.rowLast]}>
            <Text style={styles.detailLabel}>Last service date</Text>
            <Text style={styles.inlineValue}>
              {vehicle.lastServiceDate
                ? formatShortDate(vehicle.lastServiceDate)
                : 'No service logged'}
            </Text>
          </View>

          <View style={styles.divider} />

          {onEditVehiclePress ? (
            <TouchableOpacity
              style={styles.transferRecordsButton}
              onPress={() => onEditVehiclePress(vehicle)}
              activeOpacity={0.8}
            >
              <Ionicons name="create-outline" size={15} color="#0056A2" />
              <Text style={styles.transferRecordsButtonText}>Edit vehicle details</Text>
            </TouchableOpacity>
          ) : null}

          {onQuotationsPress ? (
            <TouchableOpacity
              style={[styles.transferRecordsButton, { marginTop: 8 }]}
              onPress={() => onQuotationsPress(vehicle)}
              activeOpacity={0.8}
            >
              <Ionicons name="document-text-outline" size={15} color="#0056A2" />
              <Text style={styles.transferRecordsButtonText}>
                Review garage quotations
              </Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            style={[styles.transferRecordsButton, { marginTop: 8 }]}
            onPress={() => onTransferRecordsPress?.()}
            activeOpacity={0.8}
          >
            <Ionicons name="swap-horizontal-outline" size={15} color="#0056A2" />
            <Text style={styles.transferRecordsButtonText}>
              Transfer vehicle records
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.transferRecordsButton, { marginTop: 8 }]}
            onPress={() => onSecureSharingPress?.()}
            activeOpacity={0.8}
          >
            <Ionicons name="share-social-outline" size={15} color="#0056A2" />
            <Text style={styles.transferRecordsButtonText}>Secure sharing</Text>
          </TouchableOpacity>
        </View>

        {/* 6. TRUST SCORE CARD */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Trust score</Text>
          <Text style={styles.cardSubtitle}>
            {health?.passportConfidenceStatus || 'Passport confidence'}
          </Text>

          <View style={styles.trustCenter}>
            <View style={styles.scoreOuterRing}>
              <View style={styles.scoreInnerCircle}>
                <Text style={styles.scoreNumber}>
                  {trustScoreValue !== null ? trustScoreValue : '--'}
                </Text>
                <Text style={styles.scoreOutOf}>/ 100</Text>
              </View>
            </View>

            <View style={styles.integrityPill}>
              <Ionicons name="shield-checkmark" size={13} color="#15803d" />
              <Text style={styles.integrityPillText}>
                {health?.ratingCategory || 'Calculating'}
              </Text>
            </View>

            <Text style={styles.trustSupportingText}>
              {health
                ? `${passedChecks} of ${totalChecks} backend audit checks passed across ${health.metrics.totalServiceRecords} service record(s).`
                : 'Trust score updates from your backend vehicle passport checks.'}
            </Text>
          </View>

          <View style={styles.progressHeaderRow}>
            <Text style={styles.progressLabel}>Passport confidence</Text>
            <Text style={styles.progressPercent}>
              {health ? `${health.passportConfidence}%` : '—'}
            </Text>
          </View>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${Math.min(100, Math.max(0, health?.passportConfidence ?? 0))}%` },
              ]}
            />
          </View>
        </View>

        {/* 7. VEHICLE DOCUMENTS CARD */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Vehicle documents</Text>
          <Text style={styles.cardSubtitle}>
            Uploaded and verified documents linked to this vehicle.
          </Text>

          <View style={styles.divider} />

          {documents.length === 0 ? (
            <Text style={{ fontSize: 13, color: '#64748b', paddingVertical: 8 }}>
              No documents attached to this vehicle yet.
            </Text>
          ) : (
            documents.map((doc, idx) => (
              <View key={doc._id}>
                <TouchableOpacity
                  style={styles.serviceRow}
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
                      subtitle: doc.description || vehicle.registration,
                      sourceLabel:
                        doc.source === 'verified_garage'
                          ? 'Verified garage upload'
                          : 'Owner upload',
                      statusLabel: doc.verificationStatus.toUpperCase(),
                      isBackendMetadata: true,
                    })
                  }
                >
                  <View style={styles.serviceTopLine}>
                    <Text style={styles.serviceTitle}>{doc.title}</Text>
                    <View style={styles.passportBadgeBlue}>
                      <Text style={styles.passportBadgeBlueText}>Inspect</Text>
                    </View>
                  </View>
                  <Text style={styles.serviceMeta}>
                    {doc.documentType} · {doc.originalName || doc.fileName}
                    {doc.expiryDate ? ` · Expires ${formatShortDate(doc.expiryDate)}` : ''}
                  </Text>
                </TouchableOpacity>
                {idx < documents.length - 1 ? <View style={styles.divider} /> : null}
              </View>
            ))
          )}

          {onDocumentsPress ? (
            <>
              <View style={styles.divider} />
              <TouchableOpacity
                style={styles.transferRecordsButton}
                onPress={() => onDocumentsPress(vehicle)}
                activeOpacity={0.8}
              >
                <Ionicons name="folder-open-outline" size={15} color="#0056A2" />
                <Text style={styles.transferRecordsButtonText}>
                  Manage vehicle documents (upload / edit)
                </Text>
              </TouchableOpacity>
            </>
          ) : null}
        </View>

        {/* 8. RECENT SERVICE HISTORY CARD */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Recent service history</Text>
          <Text style={styles.cardSubtitle}>
            Verified garage and self-reported maintenance logs.
          </Text>

          <View style={styles.divider} />

          {recentServices.length === 0 ? (
            <Text style={{ fontSize: 13, color: '#64748b', paddingVertical: 8 }}>
              No service records logged for this vehicle yet.
            </Text>
          ) : (
            recentServices.map((record, index) => {
              const isVerified = record.recordSource === 'verified_garage';
              const garageLabel =
                record.garageName ||
                (record.garageId && typeof record.garageId === 'object'
                  ? record.garageId.workshopName || record.garageId.fullName
                  : undefined) ||
                (isVerified ? 'Verified Garage' : 'Owner Self-Reported');
              return (
                <View key={record._id}>
                  <View style={styles.serviceRow}>
                    <View style={styles.serviceTopLine}>
                      <Text style={styles.serviceTitle}>{record.serviceType}</Text>
                      <View
                        style={
                          isVerified ? styles.statusBadgeGreen : styles.passportBadgeBlue
                        }
                      >
                        <Ionicons
                          name={isVerified ? 'checkmark-circle' : 'person-outline'}
                          size={10}
                          color={isVerified ? '#15803d' : '#0056A2'}
                        />
                        <Text
                          style={
                            isVerified
                              ? styles.statusBadgeGreenText
                              : styles.passportBadgeBlueText
                          }
                        >
                          {isVerified ? 'VERIFIED' : 'SELF-REPORTED'}
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.serviceMeta}>
                      {formatShortDate(record.serviceDate)} · {garageLabel} ·{' '}
                      {record.mileage.toLocaleString()} km
                      {record.invoiceNumber ? ` · Invoice #${record.invoiceNumber}` : ''}
                    </Text>
                    <Text style={styles.serviceCost}>{formatLkr(record.totalCost)}</Text>
                  </View>

                  {index < recentServices.length - 1 ? (
                    <View style={styles.divider} />
                  ) : null}
                </View>
              );
            })
          )}

          <View style={styles.divider} />

          {onScanServiceQrPress ? (
            <TouchableOpacity
              style={[styles.transferRecordsButton, { marginBottom: 8 }]}
              onPress={onScanServiceQrPress}
              activeOpacity={0.8}
            >
              <Ionicons name="qr-code-outline" size={15} color="#0056A2" />
              <Text style={styles.transferRecordsButtonText}>
                Scan Service QR
              </Text>
            </TouchableOpacity>
          ) : null}

          {onAddManualServicePress ? (
            <TouchableOpacity
              style={[styles.transferRecordsButton, { marginBottom: 8 }]}
              onPress={() => onAddManualServicePress(vehicle)}
              activeOpacity={0.8}
            >
              <Ionicons name="add-circle-outline" size={15} color="#0056A2" />
              <Text style={styles.transferRecordsButtonText}>
                Add manual service record
              </Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            style={styles.viewHistoryButton}
            onPress={() => onViewCompleteHistoryPress?.()}
            activeOpacity={0.8}
          >
            <Text style={styles.viewHistoryButtonText}>View complete history</Text>
            <Ionicons name="arrow-forward" size={15} color="#0056A2" />
          </TouchableOpacity>
        </View>
      </ScrollView>

      <DocumentPreviewModal
        visible={Boolean(previewDoc)}
        document={previewDoc}
        onClose={() => setPreviewDoc(null)}
      />

      {/* 8. BOTTOM NAVIGATION */}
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
          onPress={onBack}
          activeOpacity={0.7}
        >
          <Ionicons name="car" size={20} color="#0056A2" />
          <Text style={[styles.tabLabel, styles.tabLabelActive]}>Vehicles</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabItem}
          onPress={onRecordsPress}
          activeOpacity={0.7}
        >
          <Ionicons name="document-text-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Records</Text>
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
    paddingBottom: 26,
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
  topBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  statusBadgeGreen: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    gap: 3,
  },
  statusBadgeGreenText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.4,
    color: '#15803d',
  },
  passportBadgeBlue: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ebf5ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    gap: 3,
  },
  passportBadgeBlueText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.4,
    color: '#0056A2',
  },
  pageTitle: {
    fontSize: 23,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
    marginBottom: 3,
  },
  pageSubtitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748b',
  },
  heroCard: {
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    position: 'relative',
    overflow: 'hidden',
    shadowColor: '#0056A2',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 14,
    elevation: 5,
  },
  heroBgOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    opacity: 0.12,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 14,
  },
  heroPlatePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.28)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    gap: 5,
  },
  heroPlateText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#ffffff',
    letterSpacing: 0.5,
  },
  heroScorePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    gap: 4,
  },
  heroScorePillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ffffff',
  },
  heroVisualCenter: {
    alignItems: 'center',
    paddingVertical: 6,
    marginBottom: 14,
  },
  heroCarCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  heroVehicleName: {
    fontSize: 18,
    fontWeight: '800',
    color: '#ffffff',
    textAlign: 'center',
  },
  heroVehicleSub: {
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.85)',
    marginTop: 2,
    textAlign: 'center',
  },
  heroSpecsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.22)',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  heroSpecItem: {
    flex: 1,
    alignItems: 'center',
  },
  heroSpecDivider: {
    width: 1,
    height: 26,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  heroSpecLabel: {
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.78)',
    fontWeight: '600',
    marginBottom: 2,
  },
  heroSpecValue: {
    fontSize: 12.5,
    color: '#ffffff',
    fontWeight: '800',
  },
  heroExtraTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  heroExtraTag: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  heroExtraTagText: {
    fontSize: 10.5,
    color: '#ffffff',
    fontWeight: '600',
  },
  statusCardsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  statusSummaryCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0056A2',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 1,
  },
  statusCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 8,
  },
  statusIconGreen: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#f0fdf4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusIconBlue: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#ebf5ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusCardLabel: {
    flex: 1,
    fontSize: 11,
    fontWeight: '600',
    color: '#64748b',
  },
  statusCardValueGreen: {
    fontSize: 16,
    fontWeight: '800',
    color: '#16a34a',
  },
  statusCardValueBlue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0056A2',
  },
  expenseLinkHint: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#0056A2',
    marginTop: 4,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 14,
    shadowColor: '#0056A2',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0f172a',
    flexShrink: 1,
  },
  cardSubtitle: {
    fontSize: 12,
    lineHeight: 17,
    color: '#64748b',
    marginTop: 3,
    marginBottom: 14,
  },
  divider: {
    height: 1,
    backgroundColor: '#f1f5f9',
  },
  detailRow: {
    paddingVertical: 11,
  },
  detailTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 3,
  },
  detailLabel: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
  },
  detailValue: {
    fontSize: 13.5,
    color: '#0f172a',
    fontWeight: '700',
  },
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    gap: 10,
  },
  rowLast: {
    paddingBottom: 2,
  },
  inlineValue: {
    fontSize: 12.5,
    color: '#0f172a',
    fontWeight: '700',
    textAlign: 'right',
    flexShrink: 1,
  },
  inlineValueMono: {
    fontSize: 12,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    color: '#0056A2',
    fontWeight: '700',
    textAlign: 'right',
    flexShrink: 1,
  },
  trustCenter: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  scoreOuterRing: {
    width: 116,
    height: 116,
    borderRadius: 58,
    backgroundColor: '#ebf5ff',
    borderWidth: 8,
    borderColor: '#0056A2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  scoreInnerCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreNumber: {
    fontSize: 32,
    fontWeight: '800',
    color: '#0056A2',
    lineHeight: 36,
  },
  scoreOutOf: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
  },
  integrityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    gap: 5,
    marginBottom: 10,
  },
  integrityPillText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#15803d',
  },
  trustSupportingText: {
    fontSize: 12,
    lineHeight: 18,
    color: '#64748b',
    textAlign: 'center',
    marginBottom: 16,
  },
  progressHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  progressLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#475569',
  },
  progressPercent: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0056A2',
  },
  progressTrack: {
    height: 10,
    borderRadius: 999,
    backgroundColor: '#e2e8f0',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#16a34a',
  },
  serviceRow: {
    paddingVertical: 12,
  },
  serviceTopLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 4,
  },
  serviceTitle: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0f172a',
    lineHeight: 18,
  },
  serviceMeta: {
    fontSize: 11.5,
    color: '#64748b',
    lineHeight: 16,
    marginBottom: 4,
  },
  serviceCost: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0056A2',
  },
  viewHistoryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: 14,
  },
  viewHistoryButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0056A2',
  },
  transferRecordsButton: {
    marginTop: 12,
    height: 38,
    backgroundColor: '#ebf5ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  transferRecordsButtonText: {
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

export default VehicleDetailScreen;
