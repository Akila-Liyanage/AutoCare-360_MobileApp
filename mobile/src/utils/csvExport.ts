import { File as ExpoFile, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import {
  Expense,
  formatVehicleRefLabel,
  HealthScoreAssessment,
} from '../types/domain.types';

const FORMULA_TRIGGER_REGEX = /^[\s]*[=+\-@\t\r]/;

/**
 * Escapes a single CSV cell per RFC 4180 and neutralizes spreadsheet formula injection
 * (OWASP CSV Injection mitigation) for untrusted string values while preserving numeric accuracy.
 */
export const sanitizeCsvCell = (value: unknown): string => {
  if (value === null || value === undefined) {
    return '';
  }

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return '';
    return String(value);
  }

  let str = String(value);
  if (FORMULA_TRIGGER_REGEX.test(str)) {
    str = `'${str}`;
  }

  const needsQuotes =
    str.includes(',') ||
    str.includes('"') ||
    str.includes('\n') ||
    str.includes('\r');

  if (needsQuotes) {
    return `"${str.replace(/"/g, '""')}"`;
  }

  return str;
};

const formatCsvDate = (raw?: string | null): string => {
  if (!raw) return '';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export interface BuiltExpensesCsv {
  csv: string;
  rowCount: number;
  filename: string;
}

export const buildExpensesCsv = (
  expenses: Expense[],
  options?: { scopeLabel?: string; now?: Date }
): BuiltExpensesCsv => {
  const headers = [
    'Date',
    'Vehicle',
    'Category',
    'Title',
    'Description',
    'Vendor',
    'Payment Method',
    'Amount',
    'Currency',
    'Record Source',
  ];

  const rows: string[] = [headers.map(sanitizeCsvCell).join(',')];

  for (const exp of expenses) {
    const amountNum =
      typeof exp.amount === 'number' && Number.isFinite(exp.amount)
        ? exp.amount
        : Number(exp.amount) || 0;
    const sourceLabel =
      exp.source === 'service_record' ? 'Verified Service' : 'Manual Entry';

    const cells = [
      formatCsvDate(exp.expenseDate),
      formatVehicleRefLabel(exp.vehicleId, 'Registered Vehicle'),
      exp.category || '',
      exp.title || '',
      exp.description || exp.notes || '',
      exp.vendor || '',
      exp.paymentMethod || '',
      amountNum,
      'LKR',
      sourceLabel,
    ];
    rows.push(cells.map(sanitizeCsvCell).join(','));
  }

  const stamp = formatCsvDate((options?.now ?? new Date()).toISOString());
  const safeScope = (options?.scopeLabel || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 24);
  const filename = safeScope
    ? `autocare360_expenses_${safeScope}_${stamp}.csv`
    : `autocare360_expenses_${stamp}.csv`;

  // Prefix UTF-8 BOM for reliable Excel UTF-8 decoding
  const csv = `\uFEFF${rows.join('\r\n')}\r\n`;
  return {
    csv,
    rowCount: expenses.length,
    filename,
  };
};

export interface NativeExportResult {
  exported: boolean;
  filename?: string;
  message: string;
}

export const exportExpensesCsvFile = async (
  expenses: Expense[],
  options?: { scopeLabel?: string }
): Promise<NativeExportResult> => {
  if (!Array.isArray(expenses) || expenses.length === 0) {
    return {
      exported: false,
      message: 'No expenses match your current filters to export.',
    };
  }

  const { csv, filename } = buildExpensesCsv(expenses, options);
  const destFile = new ExpoFile(Paths.cache, filename);

  try {
    await destFile.write(csv, { encoding: 'utf8' });
    const sharingAvailable = await Sharing.isAvailableAsync();
    if (!sharingAvailable) {
      return {
        exported: false,
        message:
          'Native file sharing is unavailable on this device. Unable to open CSV export.',
      };
    }

    await Sharing.shareAsync(destFile.uri, {
      mimeType: 'text/csv',
      dialogTitle: `Export ${filename}`,
      UTI: 'public.comma-separated-values-text',
    });

    return {
      exported: true,
      filename,
      message: `Generated ${filename} (${expenses.length} ${
        expenses.length === 1 ? 'record' : 'records'
      }) and opened the device share sheet.`,
    };
  } catch (err) {
    return {
      exported: false,
      message:
        err instanceof Error && err.message
          ? `Unable to export CSV: ${err.message}`
          : 'Unable to export CSV file right now.',
    };
  } finally {
    try {
      if (destFile.exists) {
        destFile.delete();
      }
    } catch {
      // Safe temp-file cleanup fallback
    }
  }
};

export const buildHealthSummaryReportText = (input: {
  vehicleLabel: string;
  registration: string;
  health: HealthScoreAssessment;
  auditEntriesCount: number;
  generatedNow?: Date;
}): { content: string; filename: string } => {
  const { vehicleLabel, registration, health, auditEntriesCount } = input;
  const stampDate = formatCsvDate(
    (input.generatedNow ?? new Date()).toISOString()
  );
  const safeReg = (registration || 'vehicle')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  const filename = `autocare360_health_summary_${safeReg}_${stampDate}.txt`;

  const lines: string[] = [
    'AUTOCARE 360 — VEHICLE HEALTH & TRUST SUMMARY',
    '==================================================',
    `Vehicle: ${vehicleLabel}`,
    `Registration: ${registration}`,
    `Assessment Generated: ${health.generatedAt || stampDate}`,
    `Exported On: ${(input.generatedNow ?? new Date()).toISOString()}`,
    '',
    '1. CALCULATED TRUST & PASSPORT CONFIDENCE',
    `   Trust Score: ${health.trustScore} / ${health.maxScore} (${health.ratingCategory})`,
    `   Passport Confidence: ${health.passportConfidence}% (${health.passportConfidenceStatus})`,
    `   - Identity: ${health.confidenceBreakdown.identityScore} / ${health.confidenceBreakdown.maxScorePerCategory}`,
    `   - Odometer: ${health.confidenceBreakdown.odometerScore} / ${health.confidenceBreakdown.maxScorePerCategory}`,
    `   - Maintenance: ${health.confidenceBreakdown.maintenanceScore} / ${health.confidenceBreakdown.maxScorePerCategory}`,
    `   - Compliance: ${health.confidenceBreakdown.complianceScore} / ${health.confidenceBreakdown.maxScorePerCategory}`,
    '',
    '2. LIVE METRICS SNAPSHOT',
    `   Current Mileage: ${health.metrics.currentMileage.toLocaleString()} km`,
    `   Total Service Records: ${health.metrics.totalServiceRecords} (${health.metrics.verifiedRecordsCount} verified, ${health.metrics.selfReportedCount} self-reported)`,
    `   Service Consistency: ${health.metrics.serviceConsistency}`,
    `   Mileage Anomaly Detected: ${health.metrics.mileageAnomalyDetected ? 'Yes' : 'No'}`,
    `   Service Overdue: ${health.metrics.serviceOverdue ? 'Yes' : 'No'}`,
    `   Audit Log Entries Reviewed: ${auditEntriesCount}`,
    '',
    '3. MAINTENANCE PREDICTION (ESTIMATE — NOT A GUARANTEE)',
    `   Recommended Next Service Mileage: ${
      health.aiPrediction.nextServiceRecommendedMileage !== null
        ? `${health.aiPrediction.nextServiceRecommendedMileage.toLocaleString()} km`
        : 'Not available'
    }`,
    `   Estimated Distance Remaining: ${
      health.aiPrediction.kmRemainingToService !== null
        ? `${health.aiPrediction.kmRemainingToService.toLocaleString()} km`
        : 'Not available'
    }`,
    `   Recommended Work: ${health.aiPrediction.recommendedWork || 'Follow standard service schedule'}`,
    `   Prediction Confidence: ${health.aiPrediction.confidenceLevel || 'Calculated from service history'}`,
    '',
    '4. CONTRIBUTING AUDIT CHECKS',
    ...(health.auditChecks.length > 0
      ? health.auditChecks.map(
          (c) => `   [${c.passed ? 'PASS' : 'ATTN'}] ${c.name}: ${c.message}`
        )
      : ['   No individual audit checks returned.']),
    '',
    'Note: Plain-text summary generated from live AutoCare 360 backend data.',
  ];

  return {
    content: `${lines.join('\r\n')}\r\n`,
    filename,
  };
};

export const exportHealthSummaryTextFile = async (input: {
  vehicleLabel: string;
  registration: string;
  health: HealthScoreAssessment;
  auditEntriesCount: number;
}): Promise<NativeExportResult> => {
  const { content, filename } = buildHealthSummaryReportText(input);
  const destFile = new ExpoFile(Paths.cache, filename);

  try {
    await destFile.write(content, { encoding: 'utf8' });
    const sharingAvailable = await Sharing.isAvailableAsync();
    if (!sharingAvailable) {
      return {
        exported: false,
        message: 'Native file sharing is unavailable on this device.',
      };
    }

    await Sharing.shareAsync(destFile.uri, {
      mimeType: 'text/plain',
      dialogTitle: `Export ${filename}`,
    });

    return {
      exported: true,
      filename,
      message: `Generated health summary ${filename} and opened the device share sheet.`,
    };
  } catch (err) {
    return {
      exported: false,
      message:
        err instanceof Error && err.message
          ? `Unable to export health summary: ${err.message}`
          : 'Unable to export health summary right now.',
    };
  } finally {
    try {
      if (destFile.exists) {
        destFile.delete();
      }
    } catch {
      // Safe temp-file cleanup fallback
    }
  }
};
