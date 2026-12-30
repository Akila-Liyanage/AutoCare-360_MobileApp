import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  RefreshControl,
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { expensesService } from '../services/expenses.service';
import { ApiError } from '../types/api.types';
import {
  ExpenseSummary,
  formatLkr,
} from '../types/domain.types';
import { VehicleItem } from './VehiclesScreen';
import {
  InlineNotice,
  InlineRefreshBar,
  NotificationBellButton,
  SkeletonCardList,
} from '../components/ui';

const CATEGORY_COLORS = ['#0056A2', '#0891b2', '#0d9488', '#16a34a', '#d97706', '#64748b'];

export type ExpenseTrackingScreenProps = {
  vehicle?: VehicleItem | null;
  unreadNotificationsCount?: number;
  onBack?: () => void;
  backLabel?: string;
  onHomePress: () => void;
  onVehiclesPress: () => void;
  onRecordsPress: () => void;
  onProfilePress: () => void;
  onNotificationsPress?: () => void;
  onViewLedgerPress?: () => void;
  onExportCsvPress?: () => void;
  onAddExpensePress?: () => void;
  onMenuPress?: () => void;
};

export const ExpenseTrackingScreen: React.FC<ExpenseTrackingScreenProps> = ({
  vehicle,
  unreadNotificationsCount = 0,
  onBack,
  backLabel = 'Back to Records',
  onHomePress,
  onVehiclesPress,
  onRecordsPress,
  onProfilePress,
  onNotificationsPress,
  onViewLedgerPress,
  onExportCsvPress,
  onAddExpensePress,
  onMenuPress,
}) => {
  const [summary, setSummary] = useState<ExpenseSummary | null>(null);
  const [hasLoadedOnce, setHasLoadedOnce] = useState<boolean>(false);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const hasLoadedOnceRef = useRef<boolean>(false);
  const inFlightRef = useRef<boolean>(false);

  const loadSummary = useCallback(
    async (isRefresh = false) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      if (isRefresh || hasLoadedOnceRef.current) setIsRefreshing(true);
      else setIsInitialLoading(true);
      setErrorMsg(null);
      try {
        const res = await expensesService.getExpenseSummary(vehicle?.id);
        setSummary(res);
        hasLoadedOnceRef.current = true;
        setHasLoadedOnce(true);
      } catch (err) {
        setErrorMsg(
          err instanceof ApiError
            ? err.message
            : 'Unable to load expense summary right now.'
        );
      } finally {
        inFlightRef.current = false;
        setIsInitialLoading(false);
        setIsRefreshing(false);
      }
    },
    [vehicle?.id]
  );

  useEffect(() => {
    hasLoadedOnceRef.current = false;
    setHasLoadedOnce(false);
    loadSummary(false);
  }, [loadSummary]);

  const handleExportCsv = () => {
    setExportNotice(
      'CSV file export is deferred to native file-sharing support and is not available yet.'
    );
    onExportCsvPress?.();
  };

  const summaryCards = useMemo(() => {
    const total = summary?.totalExpense ?? 0;
    const count = summary?.expenseCount ?? 0;
    const avg = count > 0 ? Math.round(total / count) : 0;
    const serviceTotal = summary?.serviceExpenseTotal ?? 0;
    const manualTotal = summary?.manualExpenseTotal ?? 0;
    return [
      {
        id: 'total-spend',
        label: 'Total recorded spend',
        value: formatLkr(total),
        subtext: `${count} recorded item${count === 1 ? '' : 's'}`,
        icon: 'wallet-outline' as const,
        iconColor: '#0056A2',
        iconBg: '#ebf5ff',
        valueColor: '#0f172a',
      },
      {
        id: 'avg-expense',
        label: 'Average expense',
        value: formatLkr(avg),
        subtext: count > 0 ? 'Across all logged entries' : 'No entries logged yet',
        icon: 'stats-chart-outline' as const,
        iconColor: '#0891b2',
        iconBg: '#e0f7fa',
        valueColor: '#0f172a',
      },
      {
        id: 'service-spend',
        label: 'Service records',
        value: formatLkr(serviceTotal),
        subtext: 'Linked from service history',
        icon: 'checkmark-done-circle-outline' as const,
        iconColor: '#16a34a',
        iconBg: '#f0fdf4',
        valueColor: '#15803d',
      },
      {
        id: 'manual-spend',
        label: 'Manual expenses',
        value: formatLkr(manualTotal),
        subtext: 'Owner-entered expenses',
        icon: 'calendar-outline' as const,
        iconColor: '#d97706',
        iconBg: '#fffbeb',
        valueColor: '#0f172a',
      },
    ];
  }, [summary]);

  const categorySpend = useMemo(() => {
    const list = summary?.categoryBreakdown ?? [];
    const total = summary?.totalExpense || 0;
    return list.map((item, idx) => ({
      id: item.category,
      label: item.category,
      amount: formatLkr(item.total),
      percent: total > 0 ? Math.max(4, Math.round((item.total / total) * 100)) : 0,
      barColor: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
    }));
  }, [summary]);

  const monthlyBreakdown = summary?.monthlyBreakdown ?? [];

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
            onRefresh={() => loadSummary(true)}
            tintColor="#0056A2"
          />
        }
      >
        {/* 2. PAGE HEADER + TOP ACTIONS */}
        <View style={styles.pageHeaderSection}>
          {onBack ? (
            <TouchableOpacity
              style={styles.backButton}
              onPress={onBack}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="arrow-back" size={16} color="#0056A2" />
              <Text style={styles.backButtonText}>{backLabel}</Text>
            </TouchableOpacity>
          ) : null}

          <Text style={styles.pageEyebrow}>OWNER FINANCES</Text>
          <Text style={styles.pageTitle}>Expense tracking</Text>
          <Text style={styles.pageSubtitle}>
            Track verified service costs, invoices, recurring charges and upcoming owner expenses.
          </Text>

          <View style={styles.topActionsRow}>
            <TouchableOpacity
              style={styles.exportButton}
              onPress={handleExportCsv}
              activeOpacity={0.8}
            >
              <Ionicons name="download-outline" size={14} color="#475569" />
              <Text style={styles.exportButtonText}>Export CSV</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.addExpenseButton}
              onPress={() => onAddExpensePress?.()}
              activeOpacity={0.85}
            >
              <Ionicons name="add" size={16} color="#ffffff" />
              <Text style={styles.addExpenseButtonText}>Add expense</Text>
            </TouchableOpacity>
          </View>

          {exportNotice ? (
            <View style={styles.exportNoticeBanner}>
              <Ionicons name="information-circle-outline" size={15} color="#475569" />
              <Text style={styles.exportNoticeText}>{exportNotice}</Text>
            </View>
          ) : null}
        </View>

        {isRefreshing && hasLoadedOnce ? (
          <InlineRefreshBar label="Updating expenses..." />
        ) : null}

        {errorMsg && hasLoadedOnce ? (
          <View style={{ marginBottom: 12 }}>
            <InlineNotice
              tone="error"
              message={errorMsg}
              actionLabel="Retry"
              onAction={() => loadSummary(true)}
            />
          </View>
        ) : null}

        {isInitialLoading && !hasLoadedOnce ? (
          <SkeletonCardList count={2} />
        ) : errorMsg && !hasLoadedOnce ? (
          <View style={[styles.card, { gap: 10 }]}>
            <Text style={[styles.cardTitle, { color: '#dc2626' }]}>
              Could not load expenses
            </Text>
            <Text style={styles.cardSubtitle}>{errorMsg}</Text>
            <TouchableOpacity
              style={styles.addExpenseButton}
              onPress={() => loadSummary(false)}
              activeOpacity={0.85}
            >
              <Text style={styles.addExpenseButtonText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
        <>
        {/* 3. FOUR COMPACT SUMMARY CARDS */}
        <View style={styles.summaryGrid}>
          {summaryCards.map((card) => (
            <View key={card.id} style={styles.summaryCard}>
              <View style={[styles.summaryIconBox, { backgroundColor: card.iconBg }]}>
                <Ionicons name={card.icon} size={17} color={card.iconColor} />
              </View>
              <Text style={styles.summaryLabel}>{card.label}</Text>
              <Text style={[styles.summaryValue, { color: card.valueColor }]}>
                {card.value}
              </Text>
              <Text style={styles.summarySubtext}>{card.subtext}</Text>
            </View>
          ))}
        </View>

        {/* 4. LARGE TOTAL SPEND CARD */}
        <View style={styles.heroSpendCard}>
          <View style={styles.heroSpendHeaderRow}>
            <View style={styles.heroSpendIconCircle}>
              <Ionicons name="receipt-outline" size={18} color="#0056A2" />
            </View>
            <View style={styles.heroSpendBadge}>
              <Text style={styles.heroSpendBadgeText}>
                {vehicle ? vehicle.registration : 'ALL VEHICLES'}
              </Text>
            </View>
          </View>

          <Text style={styles.heroSpendTitle}>Total recorded spend</Text>
          <Text style={styles.heroSpendAmount}>
            {formatLkr(summary?.totalExpense ?? 0)}
          </Text>
          <Text style={styles.heroSpendSubtext}>
            {formatLkr(summary?.serviceExpenseTotal ?? 0)} service ·{' '}
            {formatLkr(summary?.manualExpenseTotal ?? 0)} manual
          </Text>

          <TouchableOpacity
            style={styles.ledgerPrimaryButton}
            onPress={() => onViewLedgerPress?.()}
            activeOpacity={0.85}
          >
            <Ionicons name="list-outline" size={16} color="#ffffff" />
            <Text style={styles.ledgerPrimaryButtonText}>
              View itemized ledger
            </Text>
            <Ionicons name="arrow-forward" size={15} color="#ffffff" />
          </TouchableOpacity>
        </View>

        {/* 5. SPEND BY CATEGORY CARD */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Spend by category</Text>
          <Text style={styles.cardSubtitle}>
            {vehicle ? `${vehicle.name} · ${vehicle.registration}` : 'All registered vehicles'}
          </Text>

          <View style={styles.divider} />

          {categorySpend.length === 0 ? (
            <Text style={[styles.cardSubtitle, { paddingVertical: 8 }]}>
              No expenses recorded yet. Tap &quot;Add expense&quot; above to log your first entry.
            </Text>
          ) : (
            <View style={styles.categoryList}>
              {categorySpend.map((item) => (
                <View key={item.id} style={styles.categoryRow}>
                  <View style={styles.categoryLabelRow}>
                    <Text style={styles.categoryLabel}>{item.label}</Text>
                    <Text style={styles.categoryAmount}>{item.amount}</Text>
                  </View>

                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          width: `${item.percent}%`,
                          backgroundColor: item.barColor,
                        },
                      ]}
                    />
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* 6. MONTHLY BREAKDOWN CARD */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Monthly breakdown</Text>
          <Text style={styles.cardSubtitle}>Recorded expenses grouped by month</Text>

          <View style={styles.divider} />

          {monthlyBreakdown.length === 0 ? (
            <Text style={[styles.cardSubtitle, { paddingVertical: 8 }]}>
              No monthly expense totals available yet.
            </Text>
          ) : (
            monthlyBreakdown.map((item, idx) => (
              <View key={item.month}>
                <View
                  style={[
                    styles.upcomingRow,
                    idx === monthlyBreakdown.length - 1
                      ? styles.upcomingRowLast
                      : null,
                  ]}
                >
                  <View style={[styles.upcomingIconBox, { backgroundColor: '#ebf5ff' }]}>
                    <Ionicons name="calendar-outline" size={18} color="#0056A2" />
                  </View>

                  <View style={styles.upcomingTextCol}>
                    <Text style={styles.upcomingTitle}>{item.month}</Text>
                    <Text style={styles.upcomingMeta}>
                      {item.count} expense{item.count === 1 ? '' : 's'}
                    </Text>
                  </View>

                  <Text style={styles.upcomingAmount}>{formatLkr(item.total)}</Text>
                </View>

                {idx < monthlyBreakdown.length - 1 ? (
                  <View style={styles.divider} />
                ) : null}
              </View>
            ))
          )}
        </View>
        </>
        )}
      </ScrollView>

      {/* 8. BOTTOM NAVIGATION (NO TAB ACTIVE — SECONDARY FINANCE SCREEN) */}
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
          onPress={onVehiclesPress}
          activeOpacity={0.7}
        >
          <Ionicons name="car-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Vehicles</Text>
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
    paddingTop: 18,
    paddingBottom: 28,
  },
  pageHeaderSection: {
    marginBottom: 16,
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
  exportNoticeBanner: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  exportNoticeText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
    lineHeight: 17,
  },
  pageEyebrow: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.9,
    color: '#0056A2',
    marginBottom: 4,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
    marginBottom: 6,
  },
  pageSubtitle: {
    fontSize: 12.5,
    lineHeight: 18,
    color: '#64748b',
    marginBottom: 12,
  },
  topActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  exportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 12,
    height: 36,
    borderRadius: 8,
    gap: 5,
  },
  exportButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  addExpenseButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0056A2',
    paddingHorizontal: 13,
    height: 36,
    borderRadius: 8,
    gap: 4,
    shadowColor: '#0056A2',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 5,
    elevation: 2,
  },
  addExpenseButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
    marginBottom: 14,
  },
  summaryCard: {
    width: '48.5%',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  summaryIconBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 9,
  },
  summaryLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748b',
    marginBottom: 3,
  },
  summaryValue: {
    fontSize: 16.5,
    fontWeight: '800',
    marginBottom: 4,
  },
  summarySubtext: {
    fontSize: 10.5,
    lineHeight: 14.5,
    color: '#64748b',
  },
  heroSpendCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1.5,
    borderColor: '#bfdbfe',
    marginBottom: 14,
    shadowColor: '#0056A2',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 2,
  },
  heroSpendHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  heroSpendIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#ebf5ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroSpendBadge: {
    backgroundColor: '#ebf5ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  heroSpendBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.5,
    color: '#0056A2',
  },
  heroSpendTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748b',
    marginBottom: 4,
  },
  heroSpendAmount: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  heroSpendSubtext: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 16,
  },
  ledgerPrimaryButton: {
    height: 44,
    backgroundColor: '#0056A2',
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  ledgerPrimaryButtonText: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '700',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 14,
    shadowColor: '#0056A2',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 3,
  },
  cardSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 12,
  },
  divider: {
    height: 1,
    backgroundColor: '#f1f5f9',
  },
  categoryList: {
    paddingTop: 12,
    gap: 13,
  },
  categoryRow: {
    gap: 6,
  },
  categoryLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  categoryLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#1e293b',
  },
  categoryAmount: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  barTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: '#f1f5f9',
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 999,
  },
  upcomingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 11,
  },
  upcomingRowLast: {
    paddingBottom: 2,
  },
  upcomingIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upcomingTextCol: {
    flex: 1,
  },
  upcomingTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 2,
  },
  upcomingMeta: {
    fontSize: 11.5,
    color: '#64748b',
  },
  upcomingAmount: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0056A2',
  },
  budgetHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  budgetPercent: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0056A2',
  },
  budgetUsageText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 10,
  },
  budgetTrack: {
    height: 10,
    borderRadius: 999,
    backgroundColor: '#e2e8f0',
    overflow: 'hidden',
    marginBottom: 10,
  },
  budgetFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#0056A2',
  },
  budgetFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  budgetFooterText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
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
});

export default ExpenseTrackingScreen;
