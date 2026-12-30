import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import QRCode from 'react-native-qrcode-svg';
import { InvoiceStep1Data } from './GenerateInvoiceStep1Screen';
import { formatInvoicePaymentStatus } from './GarageInvoiceHistoryScreen';
import { buildServiceImportQrPayload } from '../utils/qr';
import { formatLkr, parseCostAmount } from './AddMaintenanceStep2Screen';
import { garageService } from '../services/garage.service';
import { ApiError } from '../types/api.types';
import {
  formatShortDate,
  formatVehicleRefLabel,
  GarageInvoice,
  ServiceImportToken,
} from '../types/domain.types';

export type InvoiceStep2Data = {
  labourCost: string;
  partsCost: string;
  tax: string;
  discount: string;
  publicationConfirmed: boolean;
  notes: string;
};

export type PreparedInvoice = {
  step1: InvoiceStep1Data;
  step2: InvoiceStep2Data;
  labourAmount: number;
  partsAmount: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  createdInvoice?: GarageInvoice;
  importToken?: ServiceImportToken | null;
  linkedQuotationCode?: string;
  preparedAt: string;
};

export interface GenerateInvoiceStep2ScreenProps {
  step1Data?: InvoiceStep1Data | null;
  initialDraft?: InvoiceStep2Data | null;
  linkedQuotationCode?: string | null;
  onBackPress?: (currentDraft: InvoiceStep2Data) => void;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onPrepareInvoicePress?: (invoice: PreparedInvoice) => void;
  onSaveDraftPress?: (draft: InvoiceStep2Data) => void;
  onViewInvoiceHistoryPress?: () => void;
  onGaragePress?: () => void;
  onVehiclesPress?: () => void;
  onJobsPress?: () => void;
  onBillingPress?: () => void;
}

function parseOdometerNumber(raw: string): number {
  const cleaned = raw
    .trim()
    .replace(/\s*km$/i, '')
    .replace(/,/g, '')
    .trim();
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export const GenerateInvoiceStep2Screen: React.FC<
  GenerateInvoiceStep2ScreenProps
> = ({
  step1Data,
  initialDraft,
  linkedQuotationCode,
  onBackPress,
  onNotificationsPress,
  onMenuPress,
  onPrepareInvoicePress,
  onSaveDraftPress,
  onViewInvoiceHistoryPress,
  onGaragePress,
  onVehiclesPress,
  onJobsPress,
  onBillingPress,
}) => {
  const [labourCost, setLabourCost] = useState<string>(
    initialDraft?.labourCost ?? '0'
  );
  const [partsCost, setPartsCost] = useState<string>(
    initialDraft?.partsCost ?? '0'
  );
  const [tax, setTax] = useState<string>(initialDraft?.tax ?? '0');
  const [discount, setDiscount] = useState<string>(
    initialDraft?.discount ?? '0'
  );
  const [publicationConfirmed, setPublicationConfirmed] = useState<boolean>(
    initialDraft?.publicationConfirmed ?? false
  );
  const [notes, setNotes] = useState<string>(initialDraft?.notes ?? '');

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdInvoice, setCreatedInvoice] = useState<GarageInvoice | null>(null);
  const [importToken, setImportToken] = useState<ServiceImportToken | null>(null);
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [generatingTokenForId, setGeneratingTokenForId] = useState<string | null>(
    null
  );

  const [invoices, setInvoices] = useState<GarageInvoice[]>([]);
  const [loadingInvoices, setLoadingInvoices] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [invoicesError, setInvoicesError] = useState<string | null>(null);
  const [draftSaved, setDraftSaved] = useState<boolean>(false);

  const loadInvoices = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoadingInvoices(true);
    setInvoicesError(null);
    try {
      const list = await garageService.getInvoices();
      setInvoices(list);
    } catch (err) {
      setInvoicesError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load recent garage invoices.'
      );
    } finally {
      setLoadingInvoices(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const costValues = useMemo(() => {
    const labourNum = parseCostAmount(labourCost);
    const partsNum = parseCostAmount(partsCost);
    const taxNum = parseCostAmount(tax);
    const discountNum = parseCostAmount(discount);
    const allValid =
      labourNum !== null &&
      partsNum !== null &&
      taxNum !== null &&
      discountNum !== null;
    const totalNum = allValid
      ? Math.max(0, labourNum + partsNum + taxNum - discountNum)
      : null;
    return {
      labourNum,
      partsNum,
      taxNum,
      discountNum,
      totalNum,
      totalDisplay: totalNum !== null ? formatLkr(totalNum) : '—',
    };
  }, [labourCost, partsCost, tax, discount]);

  const buildDraft = (): InvoiceStep2Data => ({
    labourCost: labourCost.trim(),
    partsCost: partsCost.trim(),
    tax: tax.trim(),
    discount: discount.trim(),
    publicationConfirmed,
    notes,
  });

  const handleGenerateToken = async (invoiceId: string) => {
    if (generatingTokenForId) return;
    setGeneratingTokenForId(invoiceId);
    setTokenError(null);
    try {
      const token = await garageService.createServiceImportToken(invoiceId);
      setImportToken(token);
    } catch (err) {
      setTokenError(
        err instanceof ApiError
          ? err.message
          : 'Unable to generate service-import token.'
      );
    } finally {
      setGeneratingTokenForId(null);
    }
  };

  const handleIssueInvoice = async () => {
    if (submitting) return;
    setErrorMsg(null);
    setTokenError(null);

    if (!step1Data || !step1Data.vehicleId) {
      setErrorMsg('Complete Step 1 vehicle and service details first.');
      return;
    }
    if (
      costValues.labourNum === null ||
      costValues.partsNum === null ||
      costValues.taxNum === null ||
      costValues.discountNum === null ||
      costValues.totalNum === null
    ) {
      setErrorMsg('Enter valid non-negative amounts for labour, parts, tax, and discount.');
      return;
    }
    if (costValues.totalNum <= 0) {
      setErrorMsg('Invoice total must be greater than LKR 0.');
      return;
    }
    if (!publicationConfirmed) {
      setErrorMsg('Confirm that all service details and charges are accurate before issuing.');
      return;
    }

    const lineItems = [];
    if (costValues.labourNum > 0) {
      lineItems.push({
        description: `${step1Data.serviceType} — Labour`,
        quantity: 1,
        unitPrice: costValues.labourNum,
        total: costValues.labourNum,
      });
    }
    if (costValues.partsNum > 0) {
      lineItems.push({
        description: step1Data.partsReplaced
          ? `Parts (${step1Data.partsReplaced})`
          : 'Replacement Parts & Materials',
        quantity: 1,
        unitPrice: costValues.partsNum,
        total: costValues.partsNum,
      });
    }
    if (lineItems.length === 0) {
      lineItems.push({
        description: step1Data.serviceType || 'Workshop Service',
        quantity: 1,
        unitPrice: costValues.totalNum,
        total: costValues.totalNum,
      });
    }

    const partsArr = (step1Data.partsReplaced || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setSubmitting(true);
    try {
      const invoice = await garageService.createInvoice({
        vehicleId: step1Data.vehicleId,
        serviceRecordId: step1Data.serviceRecordId || undefined,
        items: lineItems,
        labourCost: costValues.labourNum,
        partsCost: costValues.partsNum,
        taxAmount: costValues.taxNum,
        discountAmount: costValues.discountNum,
        totalAmount: costValues.totalNum,
        dueDate: step1Data.dueDate || undefined,
        notes: notes.trim() || undefined,
        serviceDate: step1Data.serviceDate,
        mileage: parseOdometerNumber(step1Data.odometer),
        serviceType: step1Data.serviceType,
        technicianName: step1Data.technician || undefined,
        workPerformed: step1Data.workPerformed,
        partsReplaced: partsArr,
      });

      setCreatedInvoice(invoice);
      setInvoices((prev) => [invoice, ...prev]);

      // Automatically request real one-time service-import token
      let generatedToken: ServiceImportToken | null = null;
      try {
        generatedToken = await garageService.createServiceImportToken(invoice._id);
        setImportToken(generatedToken);
      } catch (tokErr) {
        setTokenError(
          tokErr instanceof ApiError
            ? tokErr.message
            : 'Invoice created, but service-import token could not be generated.'
        );
      }

      const payload = buildDraft();
      onPrepareInvoicePress?.({
        step1: step1Data,
        step2: payload,
        labourAmount: costValues.labourNum,
        partsAmount: costValues.partsNum,
        taxAmount: costValues.taxNum,
        discountAmount: costValues.discountNum,
        totalAmount: invoice.totalAmount ?? costValues.totalNum,
        createdInvoice: invoice,
        importToken: generatedToken,
        linkedQuotationCode: linkedQuotationCode || undefined,
        preparedAt: new Date().toISOString(),
      });
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Unable to create invoice. Please check all details and try again.'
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
              onRefresh={() => loadInvoices(true)}
              tintColor="#0056A2"
            />
          }
        >
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => onBackPress?.(buildDraft())}
            activeOpacity={0.7}
          >
            <Ionicons name="chevron-back" size={18} color="#0056A2" />
            <Text style={styles.backButtonText}>Back</Text>
          </TouchableOpacity>

          <View style={styles.pageIntro}>
            <Text style={styles.eyebrow}>GARAGE BILLING</Text>
            <Text style={styles.pageTitle}>Generate invoice</Text>
          </View>

          <View style={styles.stepSection}>
            <Text style={styles.stepLabel}>
              Step 2 of 2 · Charges, publish &amp; service-import token
            </Text>
            <View style={styles.stepProgressRow}>
              <View style={[styles.stepSegment, styles.stepSegmentActive]} />
              <View style={[styles.stepSegment, styles.stepSegmentActive]} />
            </View>
          </View>

          {errorMsg ? (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle-outline" size={17} color="#dc2626" />
              <Text style={styles.errorBannerText}>{errorMsg}</Text>
            </View>
          ) : null}

          {/* CREATED INVOICE + REAL SERVICE-IMPORT TOKEN CARD */}
          {createdInvoice ? (
            <View style={styles.createdCard}>
              <View style={styles.createdHeader}>
                <Ionicons name="checkmark-circle" size={20} color="#15803d" />
                <Text style={styles.createdTitle}>
                  Invoice {createdInvoice.invoiceNumber} Issued
                </Text>
              </View>
              <Text style={styles.createdSub}>
                Total: {formatLkr(createdInvoice.totalAmount)} · Payment:{' '}
                {formatInvoicePaymentStatus(createdInvoice.paymentStatus).label} ·{' '}
                {createdInvoice.serviceRecordId
                  ? 'Linked / Imported'
                  : 'Awaiting Owner Import'}
              </Text>

              {importToken ? (
                <View style={styles.tokenBox}>
                  <View style={styles.tokenHeaderRow}>
                    <Ionicons name="qr-code-outline" size={16} color="#0056A2" />
                    <Text style={styles.tokenTitle}>
                      Service-Import QR Ready
                    </Text>
                  </View>
                  <View
                    style={{
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: '#ffffff',
                      padding: 14,
                      borderRadius: 12,
                      borderWidth: 1,
                      borderColor: '#e2e8f0',
                      marginVertical: 4,
                    }}
                  >
                    <QRCode
                      value={buildServiceImportQrPayload(importToken.token)}
                      size={184}
                      color="#0f172a"
                      backgroundColor="#ffffff"
                    />
                  </View>
                  <Text style={styles.tokenMeta}>
                    Scan with the Vehicle Owner&apos;s AutoCare 360 app (&quot;Scan Service QR&quot;).
                    Expires: {formatShortDate(importToken.expiresAt)}
                  </Text>
                  <Text style={styles.tokenValue} selectable numberOfLines={2}>
                    {buildServiceImportQrPayload(importToken.token)}
                  </Text>
                  <TouchableOpacity
                    style={styles.retryTokenBtn}
                    onPress={async () => {
                      const payload = buildServiceImportQrPayload(importToken.token);
                      try {
                        await Share.share({
                          message: `AutoCare 360 verified service import link (expires ${formatShortDate(
                            importToken.expiresAt
                          )}):\n${payload}`,
                        });
                      } catch {
                        // Safe no-op if share sheet dismissed
                      }
                    }}
                  >
                    <Text style={styles.retryTokenBtnText}>
                      Share Import Link / Token
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.tokenPendingBox}>
                  {tokenError ? (
                    <Text style={styles.errorText}>{tokenError}</Text>
                  ) : null}
                  <TouchableOpacity
                    style={styles.retryTokenBtn}
                    onPress={() => handleGenerateToken(createdInvoice._id)}
                    disabled={generatingTokenForId === createdInvoice._id}
                  >
                    <Text style={styles.retryTokenBtnText}>
                      {generatingTokenForId === createdInvoice._id
                        ? 'Generating token...'
                        : 'Generate Service-Import Token'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          ) : null}

          {/* SUMMARY FROM STEP 1 */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardIconBox}>
                <Ionicons name="receipt-outline" size={17} color="#0056A2" />
              </View>
              <Text style={styles.cardTitle}>Service summary</Text>
            </View>
            <View style={styles.divider} />

            {step1Data ? (
              <View style={{ gap: 6 }}>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Vehicle</Text>
                  <Text style={styles.summaryValue}>{step1Data.vehicleLabel}</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Service</Text>
                  <Text style={styles.summaryValue}>{step1Data.serviceType}</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Service date</Text>
                  <Text style={styles.summaryValue}>{step1Data.serviceDate}</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Odometer</Text>
                  <Text style={styles.summaryValue}>
                    {parseOdometerNumber(step1Data.odometer).toLocaleString()} km
                  </Text>
                </View>
                {step1Data.technician ? (
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Technician</Text>
                    <Text style={styles.summaryValue}>{step1Data.technician}</Text>
                  </View>
                ) : null}
                {linkedQuotationCode ? (
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Quotation ref</Text>
                    <Text style={styles.summaryValue}>{linkedQuotationCode}</Text>
                  </View>
                ) : null}
              </View>
            ) : (
              <Text style={styles.errorText}>
                Step 1 details are missing. Go back to select a vehicle and
                enter service details.
              </Text>
            )}
          </View>

          {/* COST BREAKDOWN */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardIconBox}>
                <Ionicons name="calculator-outline" size={17} color="#0056A2" />
              </View>
              <Text style={styles.cardTitle}>Cost breakdown (LKR)</Text>
            </View>
            <View style={styles.divider} />

            <View style={styles.twoColRow}>
              <View style={styles.halfCol}>
                <Text style={styles.fieldLabel}>Labour</Text>
                <TextInput
                  style={styles.textInput}
                  value={labourCost}
                  onChangeText={setLabourCost}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor="#94a3b8"
                />
              </View>
              <View style={styles.halfCol}>
                <Text style={styles.fieldLabel}>Parts</Text>
                <TextInput
                  style={styles.textInput}
                  value={partsCost}
                  onChangeText={setPartsCost}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor="#94a3b8"
                />
              </View>
            </View>

            <View style={[styles.twoColRow, { marginTop: 10 }]}>
              <View style={styles.halfCol}>
                <Text style={styles.fieldLabel}>Tax</Text>
                <TextInput
                  style={styles.textInput}
                  value={tax}
                  onChangeText={setTax}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor="#94a3b8"
                />
              </View>
              <View style={styles.halfCol}>
                <Text style={styles.fieldLabel}>Discount</Text>
                <TextInput
                  style={styles.textInput}
                  value={discount}
                  onChangeText={setDiscount}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor="#94a3b8"
                />
              </View>
            </View>

            <View style={styles.totalSummaryBox}>
              <Text style={styles.totalLabel}>Total payable</Text>
              <Text style={styles.totalValue}>{costValues.totalDisplay}</Text>
            </View>

            <Text style={[styles.fieldLabel, { marginTop: 12 }]}>
              Invoice notes (optional)
            </Text>
            <TextInput
              style={styles.notesInput}
              value={notes}
              onChangeText={setNotes}
              multiline
              textAlignVertical="top"
              placeholder="Payment terms or service remarks"
              placeholderTextColor="#94a3b8"
            />
          </View>

          {/* HONEST PUBLICATION CONFIRMATION (NO FAKE 6-DIGIT OTP) */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardIconBox}>
                <Ionicons
                  name="checkmark-done-circle-outline"
                  size={17}
                  color="#0056A2"
                />
              </View>
              <Text style={styles.cardTitle}>Final review &amp; issue</Text>
            </View>
            <View style={styles.divider} />

            <TouchableOpacity
              style={styles.checkboxRow}
              onPress={() => setPublicationConfirmed((v) => !v)}
              activeOpacity={0.8}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: publicationConfirmed }}
            >
              <View
                style={[
                  styles.checkboxBox,
                  publicationConfirmed && styles.checkboxBoxChecked,
                ]}
              >
                {publicationConfirmed ? (
                  <Ionicons name="checkmark" size={14} color="#ffffff" />
                ) : null}
              </View>
              <Text style={styles.checkboxLabel}>
                I confirm all service details, odometer reading, and invoice
                charges are accurate and ready to publish to AutoCare 360.
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.primaryButton, submitting && styles.disabledBtn]}
              onPress={handleIssueInvoice}
              disabled={submitting}
              activeOpacity={0.85}
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <>
                  <Ionicons name="receipt-outline" size={17} color="#ffffff" />
                  <Text style={styles.primaryButtonText}>
                    Issue Invoice &amp; Generate Import Token
                  </Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={() => {
                setDraftSaved(true);
                onSaveDraftPress?.(buildDraft());
              }}
            >
              <Ionicons name="bookmark-outline" size={16} color="#0056A2" />
              <Text style={styles.secondaryButtonText}>Save draft</Text>
            </TouchableOpacity>
            {draftSaved ? (
              <Text style={styles.draftHintText}>Draft saved locally.</Text>
            ) : null}
          </View>

          {/* RECENT INVOICES */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardIconBox}>
                <Ionicons name="time-outline" size={17} color="#0056A2" />
              </View>
              <Text style={[styles.cardTitle, { flex: 1 }]}>
                Recent invoices ({invoices.length})
              </Text>
              {onViewInvoiceHistoryPress ? (
                <TouchableOpacity onPress={onViewInvoiceHistoryPress}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#0056A2' }}>
                    View all
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
            <View style={styles.divider} />

            {loadingInvoices ? (
              <View style={styles.centerState}>
                <ActivityIndicator size="small" color="#0056A2" />
                <Text style={styles.stateText}>Loading invoices...</Text>
              </View>
            ) : invoicesError ? (
              <View style={styles.centerState}>
                <Text style={styles.errorText}>{invoicesError}</Text>
                <TouchableOpacity
                  style={styles.retryBtn}
                  onPress={() => loadInvoices()}
                >
                  <Text style={styles.retryBtnText}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : invoices.length === 0 ? (
              <View style={styles.centerState}>
                <Ionicons name="receipt-outline" size={26} color="#94a3b8" />
                <Text style={styles.stateText}>No invoices issued yet.</Text>
              </View>
            ) : (
              invoices.slice(0, 10).map((inv) => {
                const paymentTheme = formatInvoicePaymentStatus(inv.paymentStatus);
                const isLinked = Boolean(inv.serviceRecordId);
                return (
                <View key={inv._id} style={styles.invoiceRowCard}>
                  <View style={styles.invoiceRowTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.invoiceNumber}>{inv.invoiceNumber}</Text>
                      <Text style={styles.invoiceVehicle}>
                        {formatVehicleRefLabel(inv.vehicleId)}
                      </Text>
                    </View>
                    <Text style={styles.invoiceTotal}>
                      {formatLkr(inv.totalAmount)}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                    <View
                      style={{
                        backgroundColor: paymentTheme.bg,
                        borderColor: paymentTheme.border,
                        borderWidth: 1,
                        borderRadius: 999,
                        paddingHorizontal: 8,
                        paddingVertical: 2,
                      }}
                    >
                      <Text style={{ fontSize: 10.5, fontWeight: '700', color: paymentTheme.text }}>
                        {paymentTheme.label}
                      </Text>
                    </View>
                    <View
                      style={{
                        backgroundColor: isLinked ? '#f0fdf4' : '#ebf5ff',
                        borderColor: isLinked ? '#bbf7d0' : '#bfdbfe',
                        borderWidth: 1,
                        borderRadius: 999,
                        paddingHorizontal: 8,
                        paddingVertical: 2,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 10.5,
                          fontWeight: '700',
                          color: isLinked ? '#15803d' : '#0056A2',
                        }}
                      >
                        {isLinked ? 'Linked / Imported' : 'Awaiting Import'}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.invoiceMetaRow}>
                    <Text style={styles.invoiceMetaText}>
                      {inv.serviceType || 'Workshop Service'} ·{' '}
                      {formatShortDate(inv.serviceDate || inv.issueDate || inv.createdAt)}
                    </Text>
                    <TouchableOpacity
                      style={styles.tokenMiniBtn}
                      disabled={generatingTokenForId === inv._id}
                      onPress={() => {
                        setCreatedInvoice(inv);
                        handleGenerateToken(inv._id);
                      }}
                    >
                      <Text style={styles.tokenMiniBtnText}>
                        {generatingTokenForId === inv._id
                          ? 'Generating...'
                          : 'Import QR'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
                );
              })
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* BOTTOM NAV */}
      <View style={styles.bottomTabBar}>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onGaragePress?.()}
        >
          <Ionicons name="construct-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Garage</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onVehiclesPress?.()}
        >
          <Ionicons name="car-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Vehicles</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onJobsPress?.()}
        >
          <Ionicons name="clipboard-outline" size={20} color="#64748b" />
          <Text style={styles.tabLabel}>Jobs</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => onBillingPress?.()}
        >
          <Ionicons name="receipt" size={20} color="#0056A2" />
          <Text style={[styles.tabLabel, styles.tabLabelActive]}>Billing</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  headerLogo: { width: 132, height: 34 },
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
  scrollContent: { padding: 16, paddingBottom: 28, gap: 14 },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingVertical: 4,
  },
  backButtonText: { fontSize: 14, fontWeight: '700', color: '#0056A2' },
  pageIntro: { gap: 3 },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0056A2',
    letterSpacing: 0.7,
  },
  pageTitle: { fontSize: 22, fontWeight: '800', color: '#0f172a' },
  stepSection: { gap: 6 },
  stepLabel: { fontSize: 12.5, fontWeight: '700', color: '#475569' },
  stepProgressRow: { flexDirection: 'row', gap: 8 },
  stepSegment: { flex: 1, height: 5, borderRadius: 999 },
  stepSegmentActive: { backgroundColor: '#0056A2' },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 12,
    padding: 12,
  },
  errorBannerText: { flex: 1, fontSize: 13, color: '#b91c1c', fontWeight: '600' },
  createdCard: {
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 16,
    padding: 15,
    gap: 8,
  },
  createdHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  createdTitle: { fontSize: 15.5, fontWeight: '800', color: '#15803d' },
  createdSub: { fontSize: 13, color: '#166534', fontWeight: '600' },
  tokenBox: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    padding: 12,
    gap: 6,
  },
  tokenHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tokenTitle: { fontSize: 13, fontWeight: '800', color: '#0056A2' },
  tokenValue: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0f172a',
    backgroundColor: '#f1f5f9',
    padding: 9,
    borderRadius: 8,
  },
  tokenMeta: { fontSize: 11.5, color: '#475569' },
  qrNoticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: '#eff6ff',
    borderRadius: 8,
    padding: 9,
  },
  qrNoticeText: { flex: 1, fontSize: 12, color: '#1e3a8a', lineHeight: 17 },
  tokenPendingBox: { gap: 8, marginTop: 4 },
  retryTokenBtn: {
    backgroundColor: '#0056A2',
    borderRadius: 9,
    paddingVertical: 9,
    alignItems: 'center',
  },
  retryTokenBtnText: { color: '#ffffff', fontSize: 13, fontWeight: '700' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 15,
  },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardIconBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  divider: { height: 1, backgroundColor: '#e2e8f0', marginVertical: 12 },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  summaryLabel: { fontSize: 12.5, color: '#64748b' },
  summaryValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
    flexShrink: 1,
    textAlign: 'right',
  },
  twoColRow: { flexDirection: 'row', gap: 10 },
  halfCol: { flex: 1 },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 5,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13.5,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
  },
  notesInput: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
    minHeight: 68,
    fontSize: 13,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
  },
  totalSummaryBox: {
    marginTop: 12,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  totalValue: { fontSize: 17, fontWeight: '800', color: '#0056A2' },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 14,
  },
  checkboxBox: {
    width: 21,
    height: 21,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#94a3b8',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxBoxChecked: { backgroundColor: '#0056A2', borderColor: '#0056A2' },
  checkboxLabel: { flex: 1, fontSize: 13, color: '#334155', lineHeight: 19 },
  primaryButton: {
    backgroundColor: '#0056A2',
    borderRadius: 12,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryButtonText: { color: '#ffffff', fontSize: 14, fontWeight: '700' },
  secondaryButton: {
    marginTop: 8,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#0056A2',
    borderRadius: 12,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryButtonText: { color: '#0056A2', fontSize: 13.5, fontWeight: '700' },
  disabledBtn: { opacity: 0.6 },
  draftHintText: {
    fontSize: 12,
    color: '#15803d',
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 6,
  },
  errorText: { fontSize: 12.5, color: '#dc2626' },
  centerState: { alignItems: 'center', paddingVertical: 18, gap: 8 },
  stateText: { fontSize: 13, color: '#64748b' },
  retryBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#eff6ff',
  },
  retryBtnText: { fontSize: 12.5, fontWeight: '700', color: '#0056A2' },
  invoiceRowCard: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    backgroundColor: '#f8fafc',
    gap: 6,
  },
  invoiceRowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  invoiceNumber: { fontSize: 13.5, fontWeight: '800', color: '#0f172a' },
  invoiceVehicle: { fontSize: 12.5, color: '#475569' },
  invoiceTotal: { fontSize: 14, fontWeight: '800', color: '#0056A2' },
  invoiceMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  invoiceMetaText: { flex: 1, fontSize: 11.5, color: '#64748b' },
  tokenMiniBtn: {
    backgroundColor: '#eff6ff',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  tokenMiniBtnText: { fontSize: 11.5, fontWeight: '700', color: '#0056A2' },
  bottomTabBar: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingVertical: 8,
  },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  tabLabel: { fontSize: 11, fontWeight: '600', color: '#64748b' },
  tabLabelActive: { color: '#0056A2', fontWeight: '700' },
});

export default GenerateInvoiceStep2Screen;
