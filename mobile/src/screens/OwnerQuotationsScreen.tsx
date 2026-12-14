import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { vehiclesService } from '../services/vehicles.service';
import { ApiError } from '../types/api.types';
import {
  formatLkr,
  formatShortDate,
  Quotation,
  QuotationStatus,
} from '../types/domain.types';
import { VehicleItem } from './VehiclesScreen';

export interface OwnerQuotationsScreenProps {
  vehicle?: VehicleItem | null;
  onBack: () => void;
  onHomePress: () => void;
  onVehiclesPress: () => void;
  onRecordsPress: () => void;
  onProfilePress: () => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
}

const getStatusBadgeStyle = (
  status: QuotationStatus
): { bg: string; border: string; text: string; label: string } => {
  switch (status) {
    case 'accepted':
      return { bg: '#f0fdf4', border: '#bbf7d0', text: '#15803d', label: 'ACCEPTED' };
    case 'declined':
      return { bg: '#fef2f2', border: '#fecaca', text: '#dc2626', label: 'DECLINED' };
    case 'sent':
      return { bg: '#ebf5ff', border: '#bfdbfe', text: '#0056A2', label: 'AWAITING REVIEW' };
    case 'expired':
      return { bg: '#f1f5f9', border: '#cbd5e1', text: '#64748b', label: 'EXPIRED' };
    case 'cancelled':
      return { bg: '#f1f5f9', border: '#cbd5e1', text: '#64748b', label: 'CANCELLED' };
    default:
      return { bg: '#fffbeb', border: '#fde68a', text: '#b45309', label: status.toUpperCase() };
  }
};

export const OwnerQuotationsScreen: React.FC<OwnerQuotationsScreenProps> = ({
  vehicle,
  onBack,
  onHomePress,
  onVehiclesPress,
  onRecordsPress,
  onProfilePress,
  onNotificationsPress,
  onMenuPress,
}) => {
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadQuotations = useCallback(
    async (isRefresh = false) => {
      if (!vehicle?.id) {
        setQuotations([]);
        setLoading(false);
        return;
      }
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setErrorMsg(null);
      try {
        const list = await vehiclesService.getVehicleQuotations(vehicle.id);
        setQuotations(list);
      } catch (err) {
        setErrorMsg(
          err instanceof ApiError
            ? err.message
            : 'Unable to load quotations for this vehicle.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [vehicle?.id]
  );

  useEffect(() => {
    loadQuotations(false);
  }, [loadQuotations]);

  const handleDecision = async (
    quotationId: string,
    decision: 'accepted' | 'declined'
  ) => {
    if (updatingId) return;
    setUpdatingId(quotationId);
    setErrorMsg(null);
    setActionNotice(null);
    try {
      const updated = await vehiclesService.updateQuotationStatus(
        quotationId,
        decision
      );
      setQuotations((prev) =>
        prev.map((q) => (q._id === updated._id ? updated : q))
      );
      setActionNotice(
        decision === 'accepted'
          ? `Quotation ${updated.quotationNumber} accepted.`
          : `Quotation ${updated.quotationNumber} declined.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Unable to update quotation status. Please try again.'
      );
    } finally {
      setUpdatingId(null);
    }
  };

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
            onPress={() => onNotificationsPress?.()}
            activeOpacity={0.7}
            accessibilityLabel="Notifications"
          >
            <Ionicons name="notifications-outline" size={21} color="#0f172a" />
          </TouchableOpacity>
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
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadQuotations(true)}
            tintColor="#0056A2"
          />
        }
      >
        <View style={styles.pageHeader}>
          <TouchableOpacity style={styles.backButton} onPress={onBack} activeOpacity={0.7}>
            <Ionicons name="arrow-back" size={16} color="#0056A2" />
            <Text style={styles.backButtonText}>Back to Vehicle</Text>
          </TouchableOpacity>
          <Text style={styles.eyebrow}>GARAGE QUOTATIONS</Text>
          <Text style={styles.title}>Service Quotations</Text>
          <Text style={styles.subtitle}>
            {vehicle
              ? `${vehicle.name} · ${vehicle.registration}`
              : 'Review and approve or decline workshop quotations.'}
          </Text>
        </View>

        {actionNotice ? (
          <View style={styles.successBanner}>
            <Ionicons name="checkmark-circle" size={16} color="#15803d" />
            <Text style={styles.successBannerText}>{actionNotice}</Text>
          </View>
        ) : null}

        {errorMsg ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>{errorMsg}</Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => loadQuotations(false)}
            >
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color="#0056A2" />
            <Text style={styles.stateText}>Loading quotations...</Text>
          </View>
        ) : !vehicle ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>No vehicle selected</Text>
            <Text style={styles.stateText}>
              Select a vehicle from My Vehicles to inspect its quotations.
            </Text>
          </View>
        ) : quotations.length === 0 ? (
          <View style={styles.stateCard}>
            <Ionicons name="document-text-outline" size={32} color="#94a3b8" />
            <Text style={styles.stateTitle}>No quotations yet</Text>
            <Text style={styles.stateText}>
              When a verified garage sends a quotation for this vehicle, it will appear here for your review.
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {quotations.map((q) => {
              const badge = getStatusBadgeStyle(q.status);
              const garageLabel =
                q.garageId && typeof q.garageId === 'object'
                  ? q.garageId.workshopName || q.garageId.fullName || 'Verified Garage'
                  : 'Verified Garage';
              const isExpanded = expandedId === q._id;
              const canRespond = q.status === 'sent';
              const isBusy = updatingId === q._id;

              return (
                <View key={q._id} style={styles.card}>
                  <View style={styles.cardTopRow}>
                    <View style={styles.cardTitleCol}>
                      <Text style={styles.quoteNumber}>{q.quotationNumber}</Text>
                      <Text style={styles.garageName}>{garageLabel}</Text>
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

                  <View style={styles.metaRow}>
                    <View>
                      <Text style={styles.metaLabel}>Estimated Total</Text>
                      <Text style={styles.totalAmount}>{formatLkr(q.totalAmount)}</Text>
                    </View>
                    <View style={styles.metaRight}>
                      <Text style={styles.metaLabel}>Valid Until</Text>
                      <Text style={styles.metaValue}>
                        {q.validUntil ? formatShortDate(q.validUntil) : 'Not specified'}
                      </Text>
                    </View>
                  </View>

                  <TouchableOpacity
                    style={styles.detailsToggle}
                    onPress={() => setExpandedId(isExpanded ? null : q._id)}
                  >
                    <Text style={styles.detailsToggleText}>
                      {isExpanded ? 'Hide breakdown' : `View breakdown (${q.items?.length ?? 0} items)`}
                    </Text>
                    <Ionicons
                      name={isExpanded ? 'chevron-up' : 'chevron-down'}
                      size={16}
                      color="#0056A2"
                    />
                  </TouchableOpacity>

                  {isExpanded ? (
                    <View style={styles.breakdownBox}>
                      {(q.items || []).map((item, idx) => (
                        <View key={`${q._id}-item-${idx}`} style={styles.lineItemRow}>
                          <Text style={styles.lineItemDesc}>
                            {item.description} × {item.quantity}
                          </Text>
                          <Text style={styles.lineItemTotal}>
                            {formatLkr(item.total)}
                          </Text>
                        </View>
                      ))}
                      {typeof q.estimatedLabour === 'number' && q.estimatedLabour > 0 ? (
                        <View style={styles.lineItemRow}>
                          <Text style={styles.lineItemMuted}>Estimated Labour</Text>
                          <Text style={styles.lineItemMuted}>
                            {formatLkr(q.estimatedLabour)}
                          </Text>
                        </View>
                      ) : null}
                      {q.notes ? (
                        <Text style={styles.notesText}>Notes: {q.notes}</Text>
                      ) : null}
                    </View>
                  ) : null}

                  {canRespond ? (
                    <View style={styles.actionButtonsRow}>
                      <TouchableOpacity
                        style={[styles.declineBtn, isBusy ? styles.btnDisabled : null]}
                        onPress={() => handleDecision(q._id, 'declined')}
                        disabled={Boolean(updatingId)}
                      >
                        <Text style={styles.declineBtnText}>Decline</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.acceptBtn, isBusy ? styles.btnDisabled : null]}
                        onPress={() => handleDecision(q._id, 'accepted')}
                        disabled={Boolean(updatingId)}
                      >
                        {isBusy ? (
                          <ActivityIndicator size="small" color="#ffffff" />
                        ) : (
                          <Text style={styles.acceptBtnText}>Accept Quotation</Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <View style={styles.bottomTabBar}>
        <TouchableOpacity style={styles.tabItem} onPress={onHomePress}>
          <Ionicons name="home-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={onVehiclesPress}>
          <Ionicons name="car" size={20} color="#0056A2" />
          <Text style={[styles.tabLabel, styles.tabLabelActive]}>Vehicles</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={onRecordsPress}>
          <Ionicons name="document-text-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Records</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabItem} onPress={onProfilePress}>
          <Ionicons name="person-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Profile</Text>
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
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 32 },
  pageHeader: { marginBottom: 16 },
  backButton: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  backButtonText: { fontSize: 13, fontWeight: '600', color: '#0056A2' },
  eyebrow: { fontSize: 11, fontWeight: '700', color: '#0056A2', letterSpacing: 0.7 },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a', marginTop: 4 },
  subtitle: { fontSize: 13, color: '#64748b', marginTop: 4 },
  list: { gap: 12 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 16,
    gap: 12,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  cardTitleCol: { flex: 1 },
  quoteNumber: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  garageName: { fontSize: 13, color: '#64748b', marginTop: 2 },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
  },
  statusBadgeText: { fontSize: 10, fontWeight: '700' },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 10,
  },
  metaLabel: { fontSize: 11, color: '#64748b' },
  metaRight: { alignItems: 'flex-end' },
  totalAmount: { fontSize: 18, fontWeight: '700', color: '#0056A2', marginTop: 2 },
  metaValue: { fontSize: 13, fontWeight: '600', color: '#0f172a', marginTop: 2 },
  detailsToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  detailsToggleText: { fontSize: 13, fontWeight: '600', color: '#0056A2' },
  breakdownBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    padding: 12,
    gap: 6,
  },
  lineItemRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  lineItemDesc: { flex: 1, fontSize: 13, color: '#1e293b' },
  lineItemTotal: { fontSize: 13, fontWeight: '600', color: '#0f172a' },
  lineItemMuted: { fontSize: 12, color: '#64748b' },
  notesText: { fontSize: 12, color: '#475569', marginTop: 4 },
  actionButtonsRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  declineBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#fecaca',
    backgroundColor: '#fef2f2',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  declineBtnText: { fontSize: 13, fontWeight: '700', color: '#dc2626' },
  acceptBtn: {
    flex: 2,
    backgroundColor: '#15803d',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  acceptBtnText: { fontSize: 13, fontWeight: '700', color: '#ffffff' },
  btnDisabled: { opacity: 0.65 },
  stateCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  stateTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  stateText: { fontSize: 13, color: '#64748b', textAlign: 'center' },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  successBannerText: { flex: 1, fontSize: 13, color: '#15803d', fontWeight: '600' },
  errorBanner: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    gap: 8,
  },
  errorBannerText: { fontSize: 13, color: '#b91c1c' },
  retryBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#dc2626',
  },
  retryBtnText: { fontSize: 12, fontWeight: '700', color: '#ffffff' },
  bottomTabBar: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingVertical: 8,
  },
  tabItem: { flex: 1, alignItems: 'center', gap: 3 },
  tabLabel: { fontSize: 11, fontWeight: '600', color: '#64748b' },
  tabLabelActive: { color: '#0056A2' },
});
