import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { ProtectedViewingStep1Data } from './ProtectedViewingSetupScreen';
import { ProtectedViewingStep2Data } from './DataVisibilityScreen';
import {
  DocumentPreviewData,
  DocumentPreviewModal,
} from '../components/DocumentPreviewModal';
import { sharingService } from '../services/sharing.service';
import { vehiclesService } from '../services/vehicles.service';
import { servicesService } from '../services/services.service';
import { documentsService } from '../services/documents.service';
import {
  formatLkr,
  formatShortDate,
  PublicShareSession,
  ServiceRecord,
  ShareLinkCreateResult,
  Vehicle,
  VehicleDocument,
} from '../types/domain.types';
import {
  buildCreateShareLinkPayload,
  formatAllowedSectionsSummary,
  formatPermissionLevelLabel,
  mapShareApiErrorMessage,
} from '../utils/sharing';
import { InlineNotice, NotificationBellButton } from '../components/ui';

export interface ProtectedPassportViewerScreenProps {
  step1Data?: ProtectedViewingStep1Data | null;
  step2Data?: ProtectedViewingStep2Data | null;
  liveRawToken?: string | null;
  unreadNotificationsCount?: number;
  onBackPress?: () => void;
  onEditVisibilityPress?: () => void;
  onContinuePress?: (created: ShareLinkCreateResult) => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onHomePress?: () => void;
  onVehiclesPress?: () => void;
  onSharingPress?: () => void;
  onHealthPress?: () => void;
}

export const ProtectedPassportViewerScreen: React.FC<
  ProtectedPassportViewerScreenProps
> = ({
  step1Data,
  step2Data,
  liveRawToken,
  unreadNotificationsCount = 0,
  onBackPress,
  onEditVisibilityPress,
  onContinuePress,
  onNotificationsPress,
  onMenuPress,
  onHomePress,
  onVehiclesPress,
  onSharingPress,
  onHealthPress,
}) => {
  const isLiveTokenMode = Boolean(liveRawToken && liveRawToken.trim());

  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Live public endpoint payload
  const [liveSession, setLiveSession] = useState<PublicShareSession | null>(
    null
  );

  // Pre-creation real owner preview data
  const [previewVehicle, setPreviewVehicle] = useState<Vehicle | null>(null);
  const [previewServices, setPreviewServices] = useState<ServiceRecord[]>([]);
  const [previewDocuments, setPreviewDocuments] = useState<VehicleDocument[]>(
    []
  );

  // Submission state (pre-creation mode only)
  const [confirmed, setConfirmed] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [previewDocument, setPreviewDocument] =
    useState<DocumentPreviewData | null>(null);
  const loadSeqRef = useRef<number>(0);

  const permissionLevel =
    liveSession?.shareSession?.permissionLevel ??
    step2Data?.permissionLevel ??
    'selected';
  const allowedSections =
    liveSession?.shareSession?.allowedSections ??
    step2Data?.allowedSections ??
    ['services', 'documents'];

  const loadData = useCallback(async () => {
    const seq = ++loadSeqRef.current;
    setLoading(true);
    setLoadError(null);
    setPreviewDocument(null);

    if (isLiveTokenMode && liveRawToken) {
      // Clear any previously cached vehicle/session data before verifying the public token
      setLiveSession(null);
      setPreviewVehicle(null);
      setPreviewServices([]);
      setPreviewDocuments([]);
      try {
        const res = await sharingService.getPublicShareLink(liveRawToken.trim());
        if (seq !== loadSeqRef.current) return;
        setLiveSession(res);
      } catch (err) {
        if (seq !== loadSeqRef.current) return;
        setLiveSession(null);
        setPreviewVehicle(null);
        setPreviewServices([]);
        setPreviewDocuments([]);
        setLoadError(
          mapShareApiErrorMessage(
            err,
            'This protected vehicle passport is unavailable.'
          )
        );
      } finally {
        if (seq === loadSeqRef.current) {
          setLoading(false);
        }
      }
      return;
    }

    const vid = step1Data?.vehicleId;
    if (!vid) {
      setLiveSession(null);
      setPreviewVehicle(null);
      setPreviewServices([]);
      setPreviewDocuments([]);
      setLoadError('Please select a vehicle in Step 1 to preview protected access.');
      setLoading(false);
      return;
    }

    try {
      const [veh, srvs, docs] = await Promise.all([
        vehiclesService.getVehicleById(vid),
        servicesService.getVehicleServices(vid),
        documentsService.getVehicleDocuments(vid),
      ]);
      if (seq !== loadSeqRef.current) return;
      setPreviewVehicle(veh);
      setPreviewServices(srvs);
      setPreviewDocuments(docs);
    } catch (err) {
      if (seq !== loadSeqRef.current) return;
      setPreviewVehicle(null);
      setPreviewServices([]);
      setPreviewDocuments([]);
      setLoadError(
        mapShareApiErrorMessage(
          err,
          'Unable to load vehicle records for protected preview.'
        )
      );
    } finally {
      if (seq === loadSeqRef.current) {
        setLoading(false);
      }
    }
  }, [isLiveTokenMode, liveRawToken, step1Data?.vehicleId]);

  useEffect(() => {
    loadData();
    return () => {
      loadSeqRef.current += 1;
    };
  }, [loadData]);

  // Effective filtered lists mirroring authoritative backend serializer rules
  const showServices =
    isLiveTokenMode
      ? Boolean(
          (liveSession?.serviceRecords ?? liveSession?.services ?? []).length > 0 ||
            permissionLevel === 'full' ||
            permissionLevel === 'limited' ||
            allowedSections.includes('services')
        )
      : permissionLevel === 'full' ||
        permissionLevel === 'limited' ||
        allowedSections.includes('services');

  const showDocuments =
    isLiveTokenMode
      ? Boolean(
          (liveSession?.documents ?? []).length > 0 ||
            permissionLevel === 'full' ||
            (permissionLevel === 'selected' &&
              allowedSections.includes('documents'))
        )
      : permissionLevel === 'full' ||
        (permissionLevel === 'selected' && allowedSections.includes('documents'));

  const displayedServices: ServiceRecord[] = isLiveTokenMode
    ? liveSession?.serviceRecords ?? liveSession?.services ?? []
    : showServices
    ? previewServices
    : [];

  const displayedDocuments: VehicleDocument[] = isLiveTokenMode
    ? liveSession?.documents ?? []
    : showDocuments
    ? permissionLevel === 'full'
      ? previewDocuments
      : previewDocuments.filter((d) => d.documentType !== 'other')
    : [];

  const showCosts = permissionLevel === 'full';

  const vehicleReg = isLiveTokenMode
    ? liveSession?.vehicle?.registrationNumber || 'Vehicle'
    : previewVehicle?.registrationNumber || step1Data?.vehicle || 'Vehicle';

  const vehicleMakeModel = isLiveTokenMode
    ? [
        liveSession?.vehicle?.manufacturer,
        liveSession?.vehicle?.model,
        liveSession?.vehicle?.manufacturingYear,
      ]
        .filter(Boolean)
        .join(' ')
    : [
        previewVehicle?.manufacturer,
        previewVehicle?.model,
        previewVehicle?.manufacturingYear,
      ]
        .filter(Boolean)
        .join(' ');

  const vehicleVin = isLiveTokenMode
    ? liveSession?.vehicle?.vin
    : previewVehicle?.vin;

  const vehicleMileage = isLiveTokenMode
    ? liveSession?.vehicle?.currentMileage
    : previewVehicle?.currentMileage;

  const recipientName = isLiveTokenMode
    ? liveSession?.shareSession?.recipientName ||
      liveSession?.watermark?.recipientName ||
      'Authorized Viewer'
    : step1Data?.recipientName || 'Not specified';

  const purpose = isLiveTokenMode
    ? liveSession?.shareSession?.purpose ||
      liveSession?.watermark?.purpose ||
      'Protected verification'
    : step1Data?.purpose || 'Protected verification';

  const expiryDisplay = isLiveTokenMode
    ? formatShortDate(liveSession?.shareSession?.expiresAt)
    : step1Data?.expiresIn || '48 hours';

  const handleOpenDocumentPreview = (doc: VehicleDocument) => {
    setPreviewDocument({
      title: doc.title || doc.fileName || 'Vehicle document',
      documentId: doc._id,
      fileName: doc.fileName,
      documentType: doc.documentType,
      date: formatShortDate(doc.issueDate || doc.createdAt),
      subtitle: `${vehicleReg}${vehicleMakeModel ? ` · ${vehicleMakeModel}` : ''}`,
      sourceLabel: `Protected viewer · ${purpose}`,
      statusLabel:
        doc.verificationStatus === 'verified'
          ? 'Verified (Read-only)'
          : 'Protected view',
      isProtectedPreview: true,
    });
  };

  const handleCreateProtectedAccess = async () => {
    if (submitting || isLiveTokenMode) return;
    if (!confirmed) {
      setSubmitError('Please confirm this protected preview before creating access.');
      return;
    }
    if (!step1Data?.vehicleId) {
      setSubmitError('Vehicle selection is required. Return to Step 1.');
      return;
    }
    if (permissionLevel === 'selected' && allowedSections.length === 0) {
      setSubmitError('Select at least one allowed section in Step 2.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const parsedMaxViews = step1Data.maxViews
        ? Number(step1Data.maxViews)
        : undefined;
      const payload = buildCreateShareLinkPayload({
        vehicleId: step1Data.vehicleId,
        recipientName: step1Data.recipientName,
        recipientEmail: step1Data.recipientEmail,
        purpose: step1Data.purpose,
        permissionLevel,
        allowedSections,
        expiresIn: step1Data.expiresIn,
        maxViews: parsedMaxViews,
        notes: step2Data?.notes,
      });
      const created = await sharingService.createShareLink(payload);
      onContinuePress?.(created);
    } catch (err) {
      setSubmitError(
        mapShareApiErrorMessage(
          err,
          'Unable to create protected viewing access right now.'
        )
      );
    } finally {
      setSubmitting(false);
    }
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
          <NotificationBellButton
            unreadCount={unreadNotificationsCount}
            onPress={() => onNotificationsPress?.()}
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
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => onBackPress?.()}
          activeOpacity={0.7}
          accessibilityLabel="Back"
        >
          <Ionicons name="chevron-back" size={18} color="#0056A2" />
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>

        <View style={styles.pageIntro}>
          <Text style={styles.eyebrow}>
            {isLiveTokenMode
              ? 'BR-7 · LIVE PROTECTED VIEWER'
              : 'BR-7 · PROTECTED VIEWING'}
          </Text>
          <Text style={styles.pageTitle}>Protected passport viewer</Text>
          <Text style={styles.pageSubtitle}>
            {isLiveTokenMode
              ? 'Server-authorized read-only vehicle passport view.'
              : 'Review real vehicle data under server-enforced visibility rules before creating access.'}
          </Text>
        </View>

        {!isLiveTokenMode ? (
          <View style={styles.stepSection}>
            <Text style={styles.stepLabel}>Step 3 of 3 · Protected viewer</Text>
            <View style={styles.stepProgressRow}>
              <View style={[styles.stepSegment, styles.stepSegmentActive]} />
              <View style={[styles.stepSegment, styles.stepSegmentActive]} />
              <View style={[styles.stepSegment, styles.stepSegmentActive]} />
            </View>
          </View>
        ) : null}

        {loading ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color="#0056A2" />
            <Text style={styles.loadingText}>
              {isLiveTokenMode
                ? 'Verifying protected token with server...'
                : 'Loading real vehicle records...'}
            </Text>
          </View>
        ) : loadError ? (
          <View style={styles.deniedCard}>
            <View style={styles.deniedIconCircle}>
              <Ionicons name="lock-closed" size={26} color="#dc2626" />
            </View>
            <Text style={styles.deniedTitle}>
              {isLiveTokenMode
                ? 'Protected access unavailable'
                : 'Unable to load preview'}
            </Text>
            <Text style={styles.deniedBody}>{loadError}</Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={loadData}
              activeOpacity={0.8}
            >
              <Ionicons name="refresh" size={16} color="#0056A2" />
              <Text style={styles.retryButtonText}>Try again</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* PROTECTED VIEWER BANNER + WATERMARK */}
            <LinearGradient
              colors={['#002B54', '#00427D', '#0056A2']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.bannerCard}
            >
              <View style={styles.bannerTopRow}>
                <View style={styles.bannerBadge}>
                  <Ionicons name="shield-checkmark" size={13} color="#bae6fd" />
                  <Text style={styles.bannerBadgeText}>
                    {isLiveTokenMode
                      ? `Live · ${liveSession?.watermark?.accessId || 'Protected'}`
                      : 'Owner pre-share preview'}
                  </Text>
                </View>

                <View style={styles.bannerIconCircle}>
                  <Ionicons name="lock-closed" size={16} color="#ffffff" />
                </View>
              </View>

              <Text style={styles.bannerTitle}>
                {formatPermissionLevelLabel(permissionLevel)} passport
              </Text>
              <Text style={styles.bannerHelper}>
                Download, print, copy, and export are disabled. Owner private
                contact details are excluded by the server.
              </Text>

              <View style={styles.bannerMetaBox}>
                <View style={styles.bannerMetaRow}>
                  <Text style={styles.bannerMetaLabel}>Recipient</Text>
                  <Text style={styles.bannerMetaValue} numberOfLines={1}>
                    {recipientName}
                  </Text>
                </View>
                <View style={styles.bannerMetaRow}>
                  <Text style={styles.bannerMetaLabel}>Purpose</Text>
                  <Text style={styles.bannerMetaValue} numberOfLines={1}>
                    {purpose}
                  </Text>
                </View>
                <View style={styles.bannerMetaRow}>
                  <Text style={styles.bannerMetaLabel}>Expires</Text>
                  <Text style={styles.bannerMetaValue}>{expiryDisplay}</Text>
                </View>
                {isLiveTokenMode && liveSession?.shareSession ? (
                  <View style={styles.bannerMetaRow}>
                    <Text style={styles.bannerMetaLabel}>Views recorded</Text>
                    <Text style={styles.bannerMetaValue}>
                      {liveSession.shareSession.viewCount}
                    </Text>
                  </View>
                ) : null}
              </View>
            </LinearGradient>

            {/* WATERMARK STRIP */}
            <View style={styles.watermarkStrip}>
              <Ionicons name="water-outline" size={14} color="#0056A2" />
              <Text style={styles.watermarkText} numberOfLines={2}>
                Watermark: {recipientName} · {purpose}
                {liveSession?.watermark?.accessId
                  ? ` · ${liveSession.watermark.accessId}`
                  : ' · Assigned upon creation'}
              </Text>
            </View>

            {/* VEHICLE IDENTITY CARD */}
            <View style={styles.vehicleHeroCard}>
              <View style={styles.vehicleHeroTopRow}>
                <View style={styles.vehicleHeroIdentity}>
                  <View style={styles.vehicleIconCircle}>
                    <Ionicons
                      name="car-sport-outline"
                      size={22}
                      color="#0056A2"
                    />
                  </View>

                  <View style={styles.vehicleTextCol}>
                    <Text style={styles.vehicleRegText}>{vehicleReg}</Text>
                    <Text style={styles.vehicleModelText}>
                      {vehicleMakeModel || 'Registered vehicle'}
                    </Text>
                  </View>
                </View>

                <View style={styles.protectedStatusBadge}>
                  <Ionicons name="shield-checkmark" size={12} color="#15803d" />
                  <Text style={styles.protectedStatusText}>Read-only</Text>
                </View>
              </View>

              <View style={styles.vehicleHeroDivider} />

              <View style={styles.detailsList}>
                {vehicleVin ? (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>VIN / Chassis</Text>
                    <Text style={styles.detailValue}>{vehicleVin}</Text>
                  </View>
                ) : null}
                {typeof vehicleMileage === 'number' ? (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Recorded mileage</Text>
                    <Text style={styles.detailValue}>
                      {vehicleMileage.toLocaleString()} km
                    </Text>
                  </View>
                ) : null}
                {isLiveTokenMode && liveSession?.healthAssessment ? (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Trust assessment</Text>
                    <Text style={styles.detailSuccessValue}>
                      {liveSession.healthAssessment.trustScore}/100 ·{' '}
                      {liveSession.healthAssessment.trustLevel}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>

            {/* SERVICE HISTORY */}
            {showServices ? (
              <View style={styles.card}>
                <View style={styles.cardHeaderSpread}>
                  <View style={styles.cardHeaderRow}>
                    <View style={styles.cardIconBox}>
                      <Ionicons
                        name="construct-outline"
                        size={17}
                        color="#0056A2"
                      />
                    </View>
                    <Text style={styles.cardTitle}>Service history</Text>
                  </View>
                  <Text style={styles.countText}>
                    {displayedServices.length}
                  </Text>
                </View>

                <View style={styles.divider} />

                {displayedServices.length === 0 ? (
                  <Text style={styles.emptySectionText}>
                    No service records recorded for this vehicle yet.
                  </Text>
                ) : (
                  displayedServices.map((item, idx) => (
                    <View key={item._id}>
                      <View style={styles.serviceRow}>
                        <View style={styles.serviceRowTop}>
                          <Text style={styles.serviceTitle} numberOfLines={1}>
                            {item.serviceType ||
                              item.workPerformed ||
                              'Vehicle service'}
                          </Text>
                          <Text style={styles.serviceDate}>
                            {formatShortDate(item.serviceDate)}
                          </Text>
                        </View>
                        <View style={styles.serviceRowBottom}>
                          <Text style={styles.serviceMeta} numberOfLines={1}>
                            {item.garageName || 'Workshop'}
                          </Text>
                          <Text style={styles.serviceMileage}>
                            {typeof item.mileage === 'number'
                              ? `${item.mileage.toLocaleString()} km`
                              : '—'}
                          </Text>
                        </View>
                        {showCosts && typeof item.totalCost === 'number' ? (
                          <Text style={styles.serviceCostText}>
                            Cost: {formatLkr(item.totalCost)}
                          </Text>
                        ) : null}
                      </View>
                      {idx < displayedServices.length - 1 ? (
                        <View style={styles.rowDivider} />
                      ) : null}
                    </View>
                  ))
                )}
              </View>
            ) : null}

            {/* ATTACHED DOCUMENTS */}
            {showDocuments ? (
              <View style={styles.card}>
                <View style={styles.cardHeaderSpread}>
                  <View style={styles.cardHeaderRow}>
                    <View style={styles.cardIconBox}>
                      <Ionicons
                        name="document-attach-outline"
                        size={17}
                        color="#0056A2"
                      />
                    </View>
                    <Text style={styles.cardTitle}>Verified documents</Text>
                  </View>
                  <Text style={styles.countText}>
                    {displayedDocuments.length}
                  </Text>
                </View>

                <View style={styles.divider} />

                {displayedDocuments.length === 0 ? (
                  <Text style={styles.emptySectionText}>
                    No eligible compliance or service documents available for
                    this visibility level.
                  </Text>
                ) : (
                  displayedDocuments.map((doc, idx) => (
                    <View key={doc._id}>
                      <View style={styles.docRow}>
                        <View style={styles.docTextCol}>
                          <Text style={styles.itemTitleText} numberOfLines={1}>
                            {doc.title || doc.fileName}
                          </Text>
                          <Text style={styles.docDateText}>
                            {doc.documentType} ·{' '}
                            {formatShortDate(doc.issueDate || doc.createdAt)}
                          </Text>
                        </View>

                        <TouchableOpacity
                          style={styles.previewButton}
                          onPress={() => handleOpenDocumentPreview(doc)}
                          activeOpacity={0.75}
                          accessibilityLabel={`Preview ${doc.title || doc.fileName}`}
                        >
                          <Ionicons
                            name="eye-outline"
                            size={14}
                            color="#0056A2"
                          />
                          <Text style={styles.previewButtonText}>Preview</Text>
                        </TouchableOpacity>
                      </View>
                      {idx < displayedDocuments.length - 1 ? (
                        <View style={styles.rowDivider} />
                      ) : null}
                    </View>
                  ))
                )}
              </View>
            ) : null}

            {/* SERVER SCOPE SUMMARY */}
            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <View style={styles.cardIconBoxSuccess}>
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={17}
                    color="#15803d"
                  />
                </View>
                <Text style={styles.cardTitle}>Enforced access policy</Text>
              </View>

              <View style={styles.divider} />

              <View style={styles.detailsList}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Permission level</Text>
                  <Text style={styles.detailValue}>
                    {formatPermissionLevelLabel(permissionLevel)}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Visible sections</Text>
                  <Text style={styles.detailValue}>
                    {formatAllowedSectionsSummary(
                      permissionLevel,
                      allowedSections
                    )}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Owner PII</Text>
                  <Text style={styles.detailSuccessValue}>
                    Stripped by server
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Download / export</Text>
                  <Text style={styles.detailSuccessValue}>Disabled</Text>
                </View>
              </View>
            </View>

            {/* PRE-CREATION CONFIRMATION & SUBMIT */}
            {!isLiveTokenMode ? (
              <>
                <View style={styles.card}>
                  <TouchableOpacity
                    style={styles.checkboxRow}
                    onPress={() => {
                      setConfirmed((prev) => !prev);
                      setSubmitError(null);
                    }}
                    activeOpacity={0.8}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: confirmed }}
                  >
                    <View
                      style={[
                        styles.checkboxBox,
                        confirmed ? styles.checkboxBoxChecked : null,
                      ]}
                    >
                      {confirmed ? (
                        <Ionicons name="checkmark" size={14} color="#ffffff" />
                      ) : null}
                    </View>
                    <Text style={styles.checkboxLabel}>
                      I confirm this protected viewing scope and authorize
                      creating a revocable share link.
                    </Text>
                  </TouchableOpacity>
                </View>

                {submitError ? (
                  <InlineNotice tone="error" message={submitError} />
                ) : null}

                <View style={styles.actionsSection}>
                  <TouchableOpacity
                    style={[
                      styles.primaryButton,
                      submitting ? styles.disabledButton : null,
                    ]}
                    onPress={handleCreateProtectedAccess}
                    disabled={submitting}
                    activeOpacity={0.85}
                  >
                    {submitting ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Ionicons
                        name="shield-checkmark-outline"
                        size={18}
                        color="#ffffff"
                      />
                    )}
                    <Text style={styles.primaryButtonText}>
                      {submitting
                        ? 'Creating protected access...'
                        : 'Create protected access'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.secondaryButton}
                    onPress={() => onEditVisibilityPress?.()}
                    disabled={submitting}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="options-outline"
                      size={17}
                      color="#0056A2"
                    />
                    <Text style={styles.secondaryButtonText}>
                      Edit data visibility
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : null}
          </>
        )}
      </ScrollView>

      {/* BOTTOM NAV */}
      <View style={styles.bottomTabBar}>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onHomePress?.()}
          activeOpacity={0.7}
          accessibilityLabel="Home"
        >
          <Ionicons name="home-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Home</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onVehiclesPress?.()}
          activeOpacity={0.7}
          accessibilityLabel="Vehicles"
        >
          <Ionicons name="car-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Vehicles</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onSharingPress?.()}
          activeOpacity={0.7}
          accessibilityLabel="Sharing"
        >
          <Ionicons name="share-social" size={20} color="#0056A2" />
          <Text style={[styles.tabLabel, styles.tabLabelActive]}>Sharing</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onHealthPress?.()}
          activeOpacity={0.7}
          accessibilityLabel="Health"
        >
          <Ionicons name="pulse-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Health</Text>
        </TouchableOpacity>
      </View>

      <DocumentPreviewModal
        visible={Boolean(previewDocument)}
        document={previewDocument}
        onClose={() => setPreviewDocument(null)}
      />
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
    width: 142,
    height: 36,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerIconButton: {
    width: 44,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: {
    flex: 1,
    backgroundColor: '#f4f7fb',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 28,
    gap: 14,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 3,
    paddingVertical: 4,
    paddingRight: 8,
  },
  backButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0056A2',
  },
  pageIntro: {
    gap: 4,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: '#0056A2',
  },
  pageTitle: {
    fontSize: 23,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.3,
  },
  pageSubtitle: {
    fontSize: 13.5,
    color: '#475569',
    lineHeight: 19,
  },
  stepSection: {
    gap: 7,
  },
  stepLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  stepProgressRow: {
    flexDirection: 'row',
    gap: 6,
  },
  stepSegment: {
    flex: 1,
    height: 5,
    borderRadius: 999,
    backgroundColor: '#dbeafe',
  },
  stepSegmentActive: {
    backgroundColor: '#0056A2',
  },
  loadingCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 28,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13.5,
    color: '#475569',
    fontWeight: '600',
  },
  deniedCard: {
    backgroundColor: '#fef2f2',
    borderRadius: 16,
    padding: 22,
    borderWidth: 1,
    borderColor: '#fecaca',
    alignItems: 'center',
    gap: 10,
  },
  deniedIconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#fee2e2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deniedTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#991b1b',
  },
  deniedBody: {
    fontSize: 13,
    color: '#7f1d1d',
    textAlign: 'center',
    lineHeight: 19,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ffffff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 14,
    paddingVertical: 9,
    marginTop: 4,
  },
  retryButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0056A2',
  },
  bannerCard: {
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  bannerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bannerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  bannerBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#e0f2fe',
  },
  bannerIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#ffffff',
  },
  bannerHelper: {
    fontSize: 12.5,
    color: '#dbeafe',
    lineHeight: 18,
  },
  bannerMetaBox: {
    backgroundColor: 'rgba(0,0,0,0.16)',
    borderRadius: 12,
    padding: 12,
    gap: 6,
  },
  bannerMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  bannerMetaLabel: {
    fontSize: 12,
    color: '#bfdbfe',
  },
  bannerMetaValue: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#ffffff',
    textAlign: 'right',
    flex: 1,
  },
  watermarkStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  watermarkText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '600',
    color: '#1e3a8a',
  },
  vehicleHeroCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  vehicleHeroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  vehicleHeroIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flex: 1,
  },
  vehicleIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  vehicleTextCol: {
    flex: 1,
  },
  vehicleRegText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  vehicleModelText: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '500',
  },
  protectedStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  protectedStatusText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#15803d',
  },
  vehicleHeroDivider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginVertical: 12,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  cardHeaderSpread: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  cardIconBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#e6f0f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardIconBoxSuccess: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#dcfce7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  countText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0056A2',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  divider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginVertical: 12,
  },
  rowDivider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginVertical: 10,
  },
  emptySectionText: {
    fontSize: 13,
    color: '#64748b',
    lineHeight: 19,
  },
  serviceRow: {
    gap: 4,
  },
  serviceRowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  serviceTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0f172a',
    flex: 1,
  },
  serviceDate: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
  },
  serviceRowBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  serviceMeta: {
    fontSize: 12.5,
    color: '#475569',
    flex: 1,
  },
  serviceMileage: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0056A2',
  },
  serviceCostText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#15803d',
    marginTop: 2,
  },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  docTextCol: {
    flex: 1,
    gap: 2,
  },
  itemTitleText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0f172a',
  },
  docDateText: {
    fontSize: 12,
    color: '#64748b',
  },
  previewButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 9,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  previewButtonText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0056A2',
  },
  detailsList: {
    gap: 8,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  detailLabel: {
    fontSize: 12.5,
    color: '#64748b',
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0f172a',
    textAlign: 'right',
    flex: 1,
  },
  detailSuccessValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#15803d',
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  checkboxBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#cbd5e1',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxBoxChecked: {
    backgroundColor: '#0056A2',
    borderColor: '#0056A2',
  },
  checkboxLabel: {
    flex: 1,
    fontSize: 13,
    color: '#334155',
    lineHeight: 18.5,
    fontWeight: '500',
  },
  actionsSection: {
    gap: 10,
  },
  primaryButton: {
    backgroundColor: '#0056A2',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  disabledButton: {
    opacity: 0.6,
  },
  primaryButtonText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#ffffff',
  },
  secondaryButton: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0056A2',
  },
  bottomTabBar: {
    height: 60,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748b',
  },
  tabLabelActive: {
    color: '#0056A2',
    fontWeight: '700',
  },
});
