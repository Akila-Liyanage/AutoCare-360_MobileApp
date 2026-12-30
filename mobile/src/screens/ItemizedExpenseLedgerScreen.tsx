import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  Pressable,
  ScrollView,
  Image,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  DocumentPreviewData,
  DocumentPreviewModal,
} from '../components/DocumentPreviewModal';
import { expensesService } from '../services/expenses.service';
import { ApiError } from '../types/api.types';
import {
  Expense,
  formatLkr,
  formatShortDate,
  formatVehicleRefLabel,
} from '../types/domain.types';
import { NotificationBellButton } from '../components/ui';
import { exportExpensesCsvFile } from '../utils/csvExport';

type DateRangeFilter = 'all' | '30d' | '90d' | 'year';

export type ItemizedExpenseLedgerScreenProps = {
  vehicleId?: string;
  unreadNotificationsCount?: number;
  onBack: () => void;
  onAddExpensePress?: () => void;
  onEditExpensePress?: (expense: Expense) => void;
  onHomePress: () => void;
  onVehiclesPress: () => void;
  onRecordsPress: () => void;
  onProfilePress: () => void;
  onNotificationsPress?: () => void;
  onExportCsvPress?: () => void;
  onDownloadStatementPress?: () => void;
  onMenuPress?: () => void;
};

export const ItemizedExpenseLedgerScreen: React.FC<
  ItemizedExpenseLedgerScreenProps
> = ({
  vehicleId,
  unreadNotificationsCount = 0,
  onBack,
  onAddExpensePress,
  onEditExpensePress,
  onHomePress,
  onVehiclesPress,
  onRecordsPress,
  onProfilePress,
  onNotificationsPress,
  onExportCsvPress,
  onDownloadStatementPress,
  onMenuPress,
}) => {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [exportingCsv, setExportingCsv] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedFilter, setSelectedFilter] = useState<string>('All');
  const [selectedDateRange, setSelectedDateRange] =
    useState<DateRangeFilter>('all');
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [previewDocument, setPreviewDocument] =
    useState<DocumentPreviewData | null>(null);

  const loadExpenses = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const list = vehicleId
          ? await expensesService.getVehicleExpenses(vehicleId)
          : await expensesService.getExpenses();
        setExpenses(list);
      } catch (err) {
        setErrorMsg(
          err instanceof ApiError
            ? err.message
            : 'Unable to load expense ledger right now.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [vehicleId]
  );

  useEffect(() => {
    loadExpenses(false);
  }, [loadExpenses]);

  const filterOptions = useMemo(() => {
    const categories = Array.from(
      new Set(expenses.map((e) => e.category).filter(Boolean))
    );
    return ['All', ...categories];
  }, [expenses]);

  const handleOpenInvoicePreview = (expense: Expense) => {
    setPreviewDocument({
      title: expense.title,
      fileName: expense.receiptUrl || `expense-${expense._id.slice(-6)}`,
      documentType:
        expense.source === 'service_record' ? 'Service Expense' : 'Manual Expense Receipt',
      date: formatShortDate(expense.expenseDate),
      subtitle: `${formatLkr(expense.amount)} · ${formatVehicleRefLabel(expense.vehicleId)}`,
      sourceLabel: `${expense.vendor || 'Owner entry'} · ${expense.category}`,
      statusLabel: expense.paymentMethod || 'RECORDED',
      isBackendMetadata: true,
    });
  };

  const confirmDeleteExpense = (expense: Expense) => {
    if (deletingId) return;
    if (expense.source === 'service_record') {
      setExportNotice(
        'Service-linked expenses are managed by their verified service record and cannot be deleted directly.'
      );
      return;
    }
    Alert.alert(
      'Delete expense',
      `Remove "${expense.title}" (${formatLkr(expense.amount)}) from your ledger? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void handleDeleteExpense(expense._id);
          },
        },
      ]
    );
  };

  const handleDeleteExpense = async (expenseId: string) => {
    if (deletingId) return;
    setDeletingId(expenseId);
    setErrorMsg(null);
    try {
      await expensesService.deleteExpense(expenseId);
      setExpenses((prev) => prev.filter((item) => item._id !== expenseId));
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Unable to delete expense right now.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleExportCsv = async () => {
    if (exportingCsv) return;
    setExportingCsv(true);
    setExportNotice(null);
    try {
      const scopeLabel =
        selectedFilter !== 'All'
          ? selectedFilter
          : selectedDateRange !== 'all'
          ? selectedDateRange
          : vehicleId
          ? 'vehicle'
          : 'all';
      const result = await exportExpensesCsvFile(filteredExpenses, {
        scopeLabel,
      });
      setExportNotice(result.message);
      onExportCsvPress?.();
    } finally {
      setExportingCsv(false);
    }
  };

  const handleDownloadStatement = () => {
    setExportNotice(
      'Formatted PDF statement export is not supported by the backend yet. Use Export CSV to download itemized expense records.'
    );
    onDownloadStatementPress?.();
  };

  const filteredExpenses = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const nowMs = Date.now();
    const currentYear = new Date().getFullYear();

    return expenses.filter((item) => {
      const matchesFilter =
        selectedFilter === 'All' || item.category === selectedFilter;
      if (!matchesFilter) return false;

      if (selectedDateRange !== 'all') {
        const expDate = new Date(item.expenseDate);
        const expMs = expDate.getTime();
        if (Number.isNaN(expMs)) return false;
        if (selectedDateRange === '30d' && nowMs - expMs > 30 * 86400_000) {
          return false;
        }
        if (selectedDateRange === '90d' && nowMs - expMs > 90 * 86400_000) {
          return false;
        }
        if (
          selectedDateRange === 'year' &&
          expDate.getFullYear() !== currentYear
        ) {
          return false;
        }
      }

      if (!query) return true;

      return (
        item.title.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query) ||
        (item.vendor || '').toLowerCase().includes(query) ||
        (item.description || '').toLowerCase().includes(query) ||
        formatVehicleRefLabel(item.vehicleId).toLowerCase().includes(query)
      );
    });
  }, [expenses, searchQuery, selectedFilter, selectedDateRange]);

  const totalSpend = useMemo(
    () => filteredExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0),
    [filteredExpenses]
  );

  const categoryTotals = useMemo(() => {
    const map: Record<string, number> = {};
    for (const exp of filteredExpenses) {
      map[exp.category] = (map[exp.category] || 0) + (Number(exp.amount) || 0);
    }
    return Object.entries(map).map(([category, amount]) => ({
      category,
      amount: formatLkr(amount),
    }));
  }, [filteredExpenses]);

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

      {/* SCROLLABLE BODY */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadExpenses(true)}
            tintColor="#0056A2"
          />
        }
      >
        {/* 2. PAGE TOP */}
        <View style={styles.pageHeaderSection}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={onBack}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="arrow-back" size={16} color="#0056A2" />
            <Text style={styles.backButtonText}>Back to Expense Tracking</Text>
          </TouchableOpacity>

          <Text style={styles.pageEyebrow}>OWNER FINANCES</Text>
          <Text style={styles.pageTitle}>Itemized Expense Ledger</Text>
          <Text style={styles.pageSubtitle}>
            Review categorized service expenses, invoices, payments and recurring costs.
          </Text>
        </View>

        {/* 3. SUMMARY HEADER CARD */}
        <View style={styles.summaryHeaderCard}>
          <View style={styles.summaryTopRow}>
            <View>
              <Text style={styles.summaryLabel}>Total recorded spend</Text>
              <Text style={styles.summaryAmount}>{formatLkr(totalSpend)}</Text>
              <Text style={styles.summarySubtext}>
                {expenses.length} recorded entr{expenses.length === 1 ? 'y' : 'ies'}
              </Text>
            </View>

            {onAddExpensePress ? (
              <TouchableOpacity
                style={styles.allPaidChip}
                onPress={onAddExpensePress}
                activeOpacity={0.8}
              >
                <Ionicons name="add-circle" size={13} color="#15803d" />
                <Text style={styles.allPaidChipText}>Add expense</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <View style={styles.divider} />

          <View style={styles.exportRow}>
            <TouchableOpacity
              style={styles.placeholderActionBtn}
              onPress={handleExportCsv}
              disabled={exportingCsv}
              activeOpacity={0.8}
            >
              {exportingCsv ? (
                <ActivityIndicator size="small" color="#0056A2" />
              ) : (
                <Ionicons name="download-outline" size={14} color="#0056A2" />
              )}
              <Text style={styles.placeholderActionTextBlue}>
                {exportingCsv ? 'Exporting CSV...' : 'Export CSV'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.placeholderActionBtn}
              onPress={handleDownloadStatement}
              activeOpacity={0.8}
            >
              <Ionicons name="document-text-outline" size={14} color="#475569" />
              <Text style={styles.placeholderActionText}>
                PDF statement
              </Text>
            </TouchableOpacity>
          </View>

          {exportNotice ? (
            <View style={styles.exportNoticeBanner}>
              <Ionicons name="information-circle-outline" size={15} color="#475569" />
              <Text style={styles.exportNoticeText}>{exportNotice}</Text>
            </View>
          ) : null}
        </View>

        {/* 4. SEARCH BAR */}
        <View style={styles.searchBar}>
          <Ionicons
            name="search-outline"
            size={17}
            color="#64748b"
            style={styles.searchIcon}
          />
          <TextInput
            style={styles.searchInput}
            placeholder="Search expenses"
            placeholderTextColor="#94a3b8"
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCorrect={false}
            returnKeyType="search"
            accessibilityLabel="Search expenses"
          />
          {searchQuery.length > 0 ? (
            <TouchableOpacity
              onPress={() => setSearchQuery('')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityLabel="Clear search"
            >
              <Ionicons name="close-circle" size={18} color="#94a3b8" />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* 5. FILTER CHIPS */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filtersRow}
          style={styles.filtersScroll}
        >
          {filterOptions.map((option) => {
            const isActive = selectedFilter === option;
            return (
              <Pressable
                key={option}
                style={[styles.filterChip, isActive ? styles.filterChipActive : null]}
                onPress={() => setSelectedFilter(option)}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    isActive ? styles.filterChipTextActive : null,
                  ]}
                >
                  {option}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* 5B. DATE RANGE CHIPS */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filtersRow}
          style={styles.filtersScroll}
        >
          {(
            [
              { id: 'all', label: 'All dates' },
              { id: '30d', label: 'Last 30 days' },
              { id: '90d', label: 'Last 90 days' },
              { id: 'year', label: 'This year' },
            ] as const
          ).map((rng) => {
            const isActive = selectedDateRange === rng.id;
            return (
              <Pressable
                key={rng.id}
                style={[styles.filterChip, isActive ? styles.filterChipActive : null]}
                onPress={() => setSelectedDateRange(rng.id)}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    isActive ? styles.filterChipTextActive : null,
                  ]}
                >
                  {rng.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* 6. LOADING / ERROR / ITEMIZED LEDGER LIST OR EMPTY STATE */}
        {loading ? (
          <View style={styles.emptyCard}>
            <ActivityIndicator size="large" color="#0056A2" />
            <Text style={styles.emptySubtitle}>Loading expenses...</Text>
          </View>
        ) : errorMsg ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="alert-circle-outline" size={26} color="#dc2626" />
            </View>
            <Text style={styles.emptyTitle}>Could not load expenses</Text>
            <Text style={styles.emptySubtitle}>{errorMsg}</Text>
            <TouchableOpacity
              style={styles.resetButton}
              onPress={() => loadExpenses(false)}
              activeOpacity={0.85}
            >
              <Text style={styles.resetButtonText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : filteredExpenses.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="receipt-outline" size={26} color="#0056A2" />
            </View>
            <Text style={styles.emptyTitle}>
              {expenses.length === 0
                ? 'No expenses logged yet.'
                : 'No matching expenses found.'}
            </Text>
            <Text style={styles.emptySubtitle}>
              {expenses.length === 0
                ? 'Add a manual expense or log a service record to track your vehicle spend.'
                : 'Try another keyword or switch back to All categories.'}
            </Text>
            {expenses.length > 0 ? (
              <TouchableOpacity
                style={styles.resetButton}
                onPress={() => {
                  setSearchQuery('');
                  setSelectedFilter('All');
                }}
                activeOpacity={0.85}
              >
                <Text style={styles.resetButtonText}>Reset filters</Text>
              </TouchableOpacity>
            ) : onAddExpensePress ? (
              <TouchableOpacity
                style={styles.resetButton}
                onPress={onAddExpensePress}
                activeOpacity={0.85}
              >
                <Text style={styles.resetButtonText}>Add expense</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : (
          <View style={styles.expensesList}>
            {filteredExpenses.map((expense) => (
              <View key={expense._id} style={styles.expenseCard}>
                {/* Row Top: Title + source badge */}
                <View style={styles.expenseTopRow}>
                  <Text style={styles.expenseTitle}>{expense.title}</Text>
                  <View style={styles.paidBadge}>
                    <Ionicons name="checkmark-circle" size={10} color="#15803d" />
                    <Text style={styles.paidBadgeText}>
                      {expense.source === 'service_record' ? 'SERVICE' : 'MANUAL'}
                    </Text>
                  </View>
                </View>

                {/* Category Pill + Date */}
                <View style={styles.categoryDateRow}>
                  <View style={styles.categoryPill}>
                    <Text style={styles.categoryPillText}>{expense.category}</Text>
                  </View>
                  <Text style={styles.expenseDate}>
                    {formatShortDate(expense.expenseDate)}
                  </Text>
                </View>

                <View style={styles.divider} />

                {/* Vendor + Actions + Amount */}
                <View style={styles.expenseMetaRow}>
                  <View style={styles.vendorCol}>
                    <Text style={styles.vendorName}>
                      {expense.vendor || formatVehicleRefLabel(expense.vehicleId)}
                    </Text>
                    <Text style={styles.invoiceText}>
                      {expense.paymentMethod || 'Recorded expense'}
                    </Text>
                  </View>

                  <View style={styles.amountCol}>
                    <Text style={styles.expenseAmount}>
                      {formatLkr(expense.amount)}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
                      <TouchableOpacity
                        style={styles.invoicePlaceholderBtn}
                        onPress={() => handleOpenInvoicePreview(expense)}
                        activeOpacity={0.7}
                      >
                        <Ionicons name="document-outline" size={12} color="#0056A2" />
                        <Text style={styles.invoicePlaceholderText}>Details</Text>
                      </TouchableOpacity>
                      {expense.source === 'manual' ? (
                        <>
                          {onEditExpensePress ? (
                            <TouchableOpacity
                              style={styles.invoicePlaceholderBtn}
                              onPress={() => onEditExpensePress(expense)}
                              activeOpacity={0.7}
                              accessibilityLabel={`Edit ${expense.title}`}
                            >
                              <Ionicons name="create-outline" size={12} color="#0056A2" />
                            </TouchableOpacity>
                          ) : null}
                          <TouchableOpacity
                            style={[
                              styles.invoicePlaceholderBtn,
                              { borderColor: '#fecaca', backgroundColor: '#fef2f2' },
                            ]}
                            onPress={() => confirmDeleteExpense(expense)}
                            disabled={deletingId === expense._id}
                            activeOpacity={0.7}
                            accessibilityLabel={`Delete ${expense.title}`}
                          >
                            <Ionicons name="trash-outline" size={12} color="#dc2626" />
                          </TouchableOpacity>
                        </>
                      ) : null}
                    </View>
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* 7. TOTALS BY CATEGORY CARD */}
        <View style={styles.totalsCard}>
          <Text style={styles.totalsCardTitle}>Totals by category</Text>
          <View style={styles.divider} />

          {categoryTotals.map((row) => (
            <View key={row.category}>
              <View style={styles.totalRow}>
                <Text style={styles.totalRowLabel}>{row.category}</Text>
                <Text style={styles.totalRowValue}>{row.amount}</Text>
              </View>
              <View style={styles.divider} />
            </View>
          ))}

          <View style={styles.grandTotalRow}>
            <Text style={styles.grandTotalLabel}>Total</Text>
            <Text style={styles.grandTotalValue}>{formatLkr(totalSpend)}</Text>
          </View>
        </View>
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

      <DocumentPreviewModal
        visible={previewDocument !== null}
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
    paddingBottom: 28,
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
  pageEyebrow: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.9,
    color: '#0056A2',
    marginBottom: 4,
  },
  pageTitle: {
    fontSize: 23,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
    marginBottom: 5,
  },
  pageSubtitle: {
    fontSize: 12.5,
    lineHeight: 18,
    color: '#64748b',
  },
  summaryHeaderCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.2,
    borderColor: '#bfdbfe',
    marginBottom: 14,
    shadowColor: '#0056A2',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 14,
  },
  summaryLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
    marginBottom: 2,
  },
  summaryAmount: {
    fontSize: 25,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.3,
    marginBottom: 2,
  },
  summarySubtext: {
    fontSize: 11.5,
    color: '#64748b',
    fontWeight: '500',
  },
  allPaidChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    gap: 4,
  },
  allPaidChipText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#15803d',
  },
  divider: {
    height: 1,
    backgroundColor: '#f1f5f9',
  },
  exportRow: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 12,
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
  placeholderActionBtn: {
    flex: 1,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  placeholderActionText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#475569',
  },
  placeholderActionTextBlue: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0056A2',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    fontSize: 13.5,
    color: '#0f172a',
    padding: 0,
  },
  filtersScroll: {
    marginBottom: 14,
  },
  filtersRow: {
    gap: 8,
    paddingRight: 8,
  },
  filterChip: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
  },
  filterChipActive: {
    backgroundColor: '#0056A2',
    borderColor: '#0056A2',
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  filterChipTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },
  expensesList: {
    gap: 12,
    marginBottom: 16,
  },
  expenseCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0056A2',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  expenseTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 7,
  },
  expenseTitle: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0f172a',
    lineHeight: 19,
  },
  paidBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 999,
    gap: 3,
  },
  paidBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.4,
    color: '#15803d',
  },
  categoryDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 12,
  },
  categoryPill: {
    backgroundColor: '#ebf5ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 999,
  },
  categoryPillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#0056A2',
  },
  expenseDate: {
    fontSize: 11.5,
    color: '#64748b',
    fontWeight: '600',
  },
  expenseMetaRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingTop: 11,
    gap: 10,
  },
  vendorCol: {
    flex: 1,
  },
  vendorName: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 2,
  },
  invoiceText: {
    fontSize: 11,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    color: '#0056A2',
    fontWeight: '700',
  },
  amountCol: {
    alignItems: 'flex-end',
  },
  expenseAmount: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 4,
  },
  invoicePlaceholderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  invoicePlaceholderText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0056A2',
  },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 26,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyIconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#ebf5ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 4,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 12,
    lineHeight: 17,
    color: '#64748b',
    textAlign: 'center',
    marginBottom: 14,
  },
  resetButton: {
    backgroundColor: '#ebf5ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingHorizontal: 14,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetButtonText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0056A2',
  },
  totalsCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0056A2',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  totalsCardTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 12,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  totalRowLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#475569',
  },
  totalRowValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  grandTotalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
  },
  grandTotalLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  grandTotalValue: {
    fontSize: 16,
    fontWeight: '800',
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
});

export default ItemizedExpenseLedgerScreen;
