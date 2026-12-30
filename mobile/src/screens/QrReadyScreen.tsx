import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import QRCode from 'react-native-qrcode-svg';
import { File as ExpoFile, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { QrConfigData } from './QrConfigureScreen';
import { VehicleItem } from './VehiclesScreen';
import { sharingService } from '../services/sharing.service';
import {
  formatShortDate,
  formatVehicleRefLabel,
  ShareLink,
  ShareLinkCreateResult,
} from '../types/domain.types';
import {
  formatAllowedSectionsSummary,
  formatPermissionLevelLabel,
  formatShareAccessId,
  mapShareApiErrorMessage,
  resolveEffectiveShareStatus,
} from '../utils/sharing';
import { InlineNotice, NotificationBellButton } from '../components/ui';

export interface QrReadyScreenProps {
  selectedVehicle?: VehicleItem | null;
  qrConfig?: QrConfigData | null;
  createdResult?: ShareLinkCreateResult | null;
  existingLink?: ShareLink | null;
  unreadNotificationsCount?: number;
  onLinkUpdated?: (updated: ShareLink) => void;
  onBackPress?: () => void;
  onDonePress?: () => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onHomePress?: () => void;
  onVehiclesPress?: () => void;
  onSharingPress?: () => void;
  onHealthPress?: () => void;
}

interface QrSvgHandle {
  toDataURL: (callback: (base64Png: string) => void) => void;
}

export const QrReadyScreen: React.FC<QrReadyScreenProps> = ({
  selectedVehicle,
  qrConfig,
  createdResult,
  existingLink,
  unreadNotificationsCount = 0,
  onLinkUpdated,
  onBackPress,
  onDonePress,
  onNotificationsPress,
  onMenuPress,
  onHomePress,
  onVehiclesPress,
  onSharingPress,
  onHealthPress,
}) => {
  const initialLink = existingLink ?? createdResult?.shareLink ?? null;
  const rawToken = existingLink ? null : createdResult?.rawToken ?? null;

  const [shareLink, setShareLink] = useState<ShareLink | null>(initialLink);
  const [revoking, setRevoking] = useState<boolean>(false);
  const [exportingQr, setExportingQr] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const qrSvgRef = useRef<QrSvgHandle | null>(null);

  useEffect(() => {
    setShareLink(existingLink ?? createdResult?.shareLink ?? null);
  }, [existingLink, createdResult]);

  const effectiveStatus = resolveEffectiveShareStatus(shareLink);
  const isRevoked = effectiveStatus === 'revoked';
  const isExpired = effectiveStatus === 'expired';
  const isActive = effectiveStatus === 'active';

  const webUrlResult = rawToken
    ? sharingService.resolvePublicShareUrl(rawToken)
    : { url: null, error: null };
  const shareUrl = webUrlResult.url;
  const webUrlConfigError =
    rawToken && isActive && !shareUrl ? webUrlResult.error : null;

  const accessId = formatShareAccessId(shareLink?._id);
  const purpose =
    shareLink?.purpose || qrConfig?.purpose || 'Vehicle verification';
  const vehicle = shareLink
    ? formatVehicleRefLabel(
        shareLink.vehicleId,
        qrConfig?.vehicle ||
          (selectedVehicle
            ? `${selectedVehicle.registration} · ${selectedVehicle.name}`
            : 'Registered vehicle')
      )
    : qrConfig?.vehicle || 'Registered vehicle';
  const maxScans = shareLink?.maxViews
    ? String(shareLink.maxViews)
    : 'Unlimited';

  const handleShareQrLink = async () => {
    if (!shareUrl || !isActive) return;
    try {
      await Share.share({
        message: [
          `AutoCare 360 Protected Vehicle QR (${accessId})`,
          `Purpose: ${purpose}`,
          `Vehicle: ${vehicle}`,
          `Expires: ${formatShortDate(shareLink?.expiresAt)}`,
          `View Link: ${shareUrl}`,
        ].join('\n'),
      });
    } catch {
      // Safe no-op if native share sheet is dismissed
    }
  };

  const handleExportQrImage = async () => {
    if (exportingQr || !shareUrl || !isActive) return;
    if (!qrSvgRef.current || typeof qrSvgRef.current.toDataURL !== 'function') {
      setErrorMsg(
        'QR image renderer is not ready yet. Please try again or share the web link.'
      );
      return;
    }

    setExportingQr(true);
    setErrorMsg(null);
    setStatusNotice(null);

    try {
      const base64Png = await new Promise<string>((resolve, reject) => {
        try {
          qrSvgRef.current?.toDataURL((data: string) => {
            if (data && data.trim()) {
              resolve(data.trim());
            } else {
              reject(new Error('QR encoder returned empty image data.'));
            }
          });
        } catch (err) {
          reject(err);
        }
      });

      const fileName = `autocare360_qr_${accessId.toLowerCase()}.png`;
      const destFile = new ExpoFile(Paths.cache, fileName);
      await destFile.write(base64Png, { encoding: 'base64' });

      const sharingAvailable = await Sharing.isAvailableAsync();
      if (!sharingAvailable) {
        setErrorMsg(
          'Native image export/share sheet is not available on this device. Use Share web viewer link instead.'
        );
        return;
      }

      await Sharing.shareAsync(destFile.uri, {
        mimeType: 'image/png',
        dialogTitle: `Save or share QR (${accessId})`,
      });
      setStatusNotice('QR PNG image prepared for device save/share sheet.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message
          ? `Unable to export QR image: ${err.message}`
          : 'Unable to export QR PNG image right now.'
      );
    } finally {
      setExportingQr(false);
    }
  };

  const handleRevokeQr = async () => {
    if (!shareLink?._id || revoking || !isActive) return;
    setRevoking(true);
    setErrorMsg(null);
    setStatusNotice(null);
    try {
      const updated = await sharingService.revokeShareLink(shareLink._id);
      const merged: ShareLink = {
        ...shareLink,
        ...updated,
        vehicleId: shareLink.vehicleId,
      };
      setShareLink(merged);
      onLinkUpdated?.(merged);
      setStatusNotice('QR share access revoked on AutoCare 360 (HTTP 403).');
    } catch (err) {
      setErrorMsg(
        mapShareApiErrorMessage(err, 'Unable to revoke share token right now.')
      );
    } finally {
      setRevoking(false);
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
          <Text style={styles.eyebrow}>BR-5 · QR SHARING</Text>
          <Text style={styles.pageTitle}>
            {isRevoked
              ? 'QR revoked'
              : isExpired
              ? 'QR expired'
              : 'QR ready'}
          </Text>
          <Text style={styles.pageSubtitle}>
            {isActive
              ? 'Scan this code to open the protected AutoCare 360 web passport.'
              : 'This QR code is inactive and blocked on the server.'}
          </Text>
        </View>

        {!shareLink ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>No QR token loaded</Text>
            <Text style={[styles.detailLabel, { marginTop: 6 }]}>
              Return to Secure Sharing Hub to view active tokens or generate a
              new QR code.
            </Text>
            <TouchableOpacity
              style={[styles.primaryButton, { marginTop: 14 }]}
              onPress={() => onDonePress?.()}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryButtonText}>Go to Sharing Hub</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {webUrlConfigError ? (
              <InlineNotice tone="warning" message={webUrlConfigError} />
            ) : null}

            {errorMsg ? (
              <InlineNotice
                tone="error"
                message={errorMsg}
                onDismiss={() => setErrorMsg(null)}
              />
            ) : null}

            {statusNotice ? (
              <InlineNotice
                tone="success"
                message={statusNotice}
                onDismiss={() => setStatusNotice(null)}
              />
            ) : null}

            {/* QR HERO CARD */}
            <View style={styles.qrHeroCard}>
              <View
                style={[
                  styles.createdBadge,
                  !isActive ? styles.revokedBadge : null,
                ]}
              >
                <Ionicons
                  name={isActive ? 'checkmark-circle' : 'close-circle'}
                  size={13}
                  color={isActive ? '#15803d' : '#dc2626'}
                />
                <Text
                  style={[
                    styles.createdBadgeText,
                    !isActive ? styles.revokedBadgeText : null,
                  ]}
                >
                  {isRevoked
                    ? 'Revoked'
                    : isExpired
                    ? 'Expired'
                    : `Active · ${accessId}`}
                </Text>
              </View>

              <Text style={styles.heroPurpose}>{purpose}</Text>
              <Text style={styles.heroVehicle}>{vehicle}</Text>

              <View
                style={[
                  styles.qrFrame,
                  !isActive ? styles.qrFrameRevoked : null,
                ]}
              >
                {!isActive ? (
                  <>
                    <Ionicons
                      name="close-circle-outline"
                      size={44}
                      color="#dc2626"
                    />
                    <Text style={styles.qrRevokedText}>
                      {isRevoked
                        ? 'QR access has been revoked on the server'
                        : 'QR access has expired'}
                    </Text>
                  </>
                ) : shareUrl ? (
                  <>
                    <QRCode
                      value={shareUrl}
                      size={188}
                      color="#0f172a"
                      backgroundColor="#ffffff"
                      getRef={(c: QrSvgHandle | null) => {
                        qrSvgRef.current = c;
                      }}
                    />
                    <Text style={styles.qrCaption}>
                      Scan to open the protected AutoCare 360 web passport
                    </Text>
                  </>
                ) : webUrlConfigError ? (
                  <>
                    <Ionicons
                      name="warning-outline"
                      size={40}
                      color="#b45309"
                    />
                    <Text style={styles.qrFallbackTitle}>
                      Web viewer URL not configured
                    </Text>
                    <Text style={styles.qrFallbackText}>
                      Configure EXPO_PUBLIC_WEB_BASE_URL to render scannable
                      external web QR codes.
                    </Text>
                  </>
                ) : (
                  <>
                    <Ionicons
                      name="shield-checkmark-outline"
                      size={40}
                      color="#0056A2"
                    />
                    <Text style={styles.qrFallbackTitle}>
                      Existing share token active
                    </Text>
                    <Text style={styles.qrFallbackText}>
                      For security, raw tokens are returned once at creation.
                      Generate a new QR to display a fresh scannable image.
                    </Text>
                  </>
                )}
              </View>

              <View style={styles.codePill}>
                <Ionicons name="shield-checkmark" size={14} color="#0056A2" />
                <Text style={styles.codePillText} numberOfLines={1}>
                  {accessId} · Server-verified token
                </Text>
              </View>
            </View>

            {/* ACCESS DETAILS */}
            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <View style={styles.cardIconBox}>
                  <Ionicons
                    name="document-text-outline"
                    size={17}
                    color="#0056A2"
                  />
                </View>
                <Text style={styles.cardTitle}>Access details</Text>
              </View>

              <View style={styles.divider} />

              <View style={styles.detailsList}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Purpose</Text>
                  <Text style={styles.detailValue}>{purpose}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Vehicle</Text>
                  <Text style={styles.detailValue}>{vehicle}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Permission</Text>
                  <Text style={styles.detailValue}>
                    {formatPermissionLevelLabel(shareLink.permissionLevel)}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Visible scope</Text>
                  <Text style={styles.detailValue}>
                    {formatAllowedSectionsSummary(
                      shareLink.permissionLevel,
                      shareLink.allowedSections
                    )}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Expires on</Text>
                  <Text style={styles.detailValue}>
                    {formatShortDate(shareLink.expiresAt)}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Views used</Text>
                  <Text style={styles.detailValue}>
                    {shareLink.viewCount} / {maxScans}
                  </Text>
                </View>
              </View>
            </View>

            {/* ACTIONS */}
            <View style={styles.actionsSection}>
              {shareUrl && isActive ? (
                <TouchableOpacity
                  style={styles.primaryButton}
                  onPress={handleShareQrLink}
                  activeOpacity={0.85}
                >
                  <Ionicons name="share-outline" size={17} color="#ffffff" />
                  <Text style={styles.primaryButtonText}>
                    Share web viewer link
                  </Text>
                </TouchableOpacity>
              ) : null}

              <View style={styles.secondaryRow}>
                {shareUrl && isActive ? (
                  <TouchableOpacity
                    style={[
                      styles.saveQrButton,
                      exportingQr ? styles.disabledButton : null,
                    ]}
                    onPress={handleExportQrImage}
                    disabled={exportingQr}
                    activeOpacity={0.8}
                  >
                    {exportingQr ? (
                      <ActivityIndicator size="small" color="#0056A2" />
                    ) : (
                      <Ionicons
                        name="download-outline"
                        size={16}
                        color="#0056A2"
                      />
                    )}
                    <Text style={styles.saveQrButtonText}>
                      {exportingQr ? 'Exporting...' : 'Export QR PNG'}
                    </Text>
                  </TouchableOpacity>
                ) : null}

                <TouchableOpacity
                  style={styles.doneButton}
                  onPress={() => onDonePress?.()}
                  activeOpacity={0.8}
                >
                  <Text style={styles.doneButtonText}>Done</Text>
                </TouchableOpacity>
              </View>

              {isActive ? (
                <TouchableOpacity
                  style={[
                    styles.revokeButton,
                    revoking ? styles.disabledButton : null,
                  ]}
                  onPress={handleRevokeQr}
                  disabled={revoking}
                  activeOpacity={0.8}
                >
                  {revoking ? (
                    <ActivityIndicator size="small" color="#dc2626" />
                  ) : (
                    <Ionicons name="ban-outline" size={16} color="#dc2626" />
                  )}
                  <Text style={styles.revokeButtonText}>
                    {revoking ? 'Revoking...' : 'Revoke share token'}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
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
    gap: 8,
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
  },
  scrollView: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 24,
    gap: 14,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 2,
    paddingVertical: 4,
    paddingRight: 8,
  },
  backButtonText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0056A2',
  },
  pageIntro: {
    gap: 4,
  },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.9,
    color: '#0056A2',
  },
  pageTitle: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.3,
  },
  pageSubtitle: {
    fontSize: 13.5,
    color: '#475569',
    lineHeight: 19,
  },
  qrHeroCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 18,
    alignItems: 'center',
    gap: 10,
  },
  createdBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  revokedBadge: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  createdBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#15803d',
  },
  revokedBadgeText: {
    color: '#dc2626',
  },
  heroPurpose: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#0f172a',
    textAlign: 'center',
  },
  heroVehicle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0056A2',
    textAlign: 'center',
  },
  qrFrame: {
    width: '100%',
    minHeight: 220,
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 18,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  qrFrameRevoked: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  qrCaption: {
    fontSize: 12,
    color: '#475569',
    textAlign: 'center',
    fontWeight: '500',
  },
  qrRevokedText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#b91c1c',
    textAlign: 'center',
  },
  qrFallbackTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0f172a',
    textAlign: 'center',
  },
  qrFallbackText: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 17.5,
  },
  codePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#eff6ff',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  codePillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0056A2',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 15,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  cardIconBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#ebf5ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  divider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginVertical: 12,
  },
  detailsList: {
    gap: 9,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  detailLabel: {
    fontSize: 12.5,
    color: '#64748b',
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
    textAlign: 'right',
    flex: 1,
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
  primaryButtonText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#ffffff',
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  saveQrButton: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#0056A2',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  saveQrButtonText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0056A2',
  },
  doneButton: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneButtonText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#334155',
  },
  revokeButton: {
    backgroundColor: '#fef2f2',
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#fecaca',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  revokeButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#dc2626',
  },
  disabledButton: {
    opacity: 0.6,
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
