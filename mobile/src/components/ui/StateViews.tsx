import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { UI_COLORS, UI_SPACING, UI_TYPOGRAPHY } from './tokens';

export const LoadingView: React.FC<{ message?: string }> = ({
  message = 'Loading...',
}) => (
  <View
    style={styles.stateCard}
    accessible
    accessibilityRole="progressbar"
    accessibilityLabel={message}
  >
    <ActivityIndicator size="large" color={UI_COLORS.primary} />
    <Text style={styles.stateText}>{message}</Text>
  </View>
);

export const ErrorState: React.FC<{
  title?: string;
  message: string;
  onRetry?: () => void;
}> = ({ title = 'Something went wrong', message, onRetry }) => (
  <View
    style={[styles.stateCard, styles.errorCard]}
    accessibilityLiveRegion="polite"
    accessible
  >
    <Ionicons name="alert-circle-outline" size={28} color={UI_COLORS.danger} />
    <Text style={styles.errorTitle}>{title}</Text>
    <Text style={styles.stateText}>{message}</Text>
    {onRetry ? (
      <TouchableOpacity
        style={styles.retryBtn}
        onPress={onRetry}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel="Retry"
        hitSlop={UI_SPACING.hitSlop}
      >
        <Text style={styles.retryBtnText}>Retry</Text>
      </TouchableOpacity>
    ) : null}
  </View>
);

export const EmptyState: React.FC<{
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({
  icon = 'folder-open-outline',
  title,
  message,
  actionLabel,
  onAction,
}) => (
  <View style={styles.stateCard} accessible>
    <Ionicons name={icon} size={32} color={UI_COLORS.placeholder} />
    <Text style={styles.emptyTitle}>{title}</Text>
    {message ? <Text style={styles.stateText}>{message}</Text> : null}
    {actionLabel && onAction ? (
      <TouchableOpacity
        style={styles.retryBtn}
        onPress={onAction}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={actionLabel}
      >
        <Text style={styles.retryBtnText}>{actionLabel}</Text>
      </TouchableOpacity>
    ) : null}
  </View>
);

export type NoticeTone = 'success' | 'error' | 'warning' | 'info';

export const InlineNotice: React.FC<{
  tone: NoticeTone;
  message: string;
  onDismiss?: () => void;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ tone, message, onDismiss, actionLabel, onAction }) => {
  const palette = {
    success: {
      bg: UI_COLORS.successSoft,
      border: UI_COLORS.successBorder,
      color: UI_COLORS.successDark,
      icon: 'checkmark-circle' as const,
    },
    error: {
      bg: UI_COLORS.dangerSoft,
      border: UI_COLORS.dangerBorder,
      color: UI_COLORS.danger,
      icon: 'alert-circle-outline' as const,
    },
    warning: {
      bg: UI_COLORS.warningSoft,
      border: UI_COLORS.warningBorder,
      color: UI_COLORS.warning,
      icon: 'warning-outline' as const,
    },
    info: {
      bg: UI_COLORS.primarySoft,
      border: UI_COLORS.primaryBorder,
      color: UI_COLORS.primary,
      icon: 'information-circle-outline' as const,
    },
  }[tone];

  return (
    <View
      style={[
        styles.noticeBox,
        { backgroundColor: palette.bg, borderColor: palette.border },
      ]}
      accessibilityLiveRegion="polite"
      accessible
    >
      <Ionicons name={palette.icon} size={17} color={palette.color} />
      <Text style={[styles.noticeText, { color: palette.color }]}>{message}</Text>
      {actionLabel && onAction ? (
        <TouchableOpacity
          onPress={onAction}
          hitSlop={UI_SPACING.hitSlop}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
        >
          <Text style={styles.noticeAction}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
      {onDismiss ? (
        <TouchableOpacity
          onPress={onDismiss}
          hitSlop={UI_SPACING.hitSlop}
          accessibilityRole="button"
          accessibilityLabel="Dismiss notice"
        >
          <Ionicons name="close" size={16} color={palette.color} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

export type BadgeTone = 'primary' | 'success' | 'warning' | 'danger' | 'neutral';

export const StatusBadge: React.FC<{
  label: string;
  tone?: BadgeTone;
}> = ({ label, tone = 'neutral' }) => {
  const map: Record<BadgeTone, { bg: string; border: string; text: string }> = {
    primary: {
      bg: UI_COLORS.primarySoft,
      border: UI_COLORS.primaryBorder,
      text: UI_COLORS.primary,
    },
    success: {
      bg: UI_COLORS.successSoft,
      border: UI_COLORS.successBorder,
      text: UI_COLORS.successDark,
    },
    warning: {
      bg: UI_COLORS.warningSoft,
      border: UI_COLORS.warningBorder,
      text: UI_COLORS.warning,
    },
    danger: {
      bg: UI_COLORS.dangerSoft,
      border: UI_COLORS.dangerBorder,
      text: UI_COLORS.danger,
    },
    neutral: {
      bg: '#f1f5f9',
      border: '#cbd5e1',
      text: UI_COLORS.textSecondary,
    },
  };
  const colors = map[tone];

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: colors.bg, borderColor: colors.border },
      ]}
      accessible
      accessibilityRole="text"
      accessibilityLabel={`Status ${label}`}
    >
      <Text style={[styles.badgeText, { color: colors.text }]}>{label}</Text>
    </View>
  );
};

export const SkeletonCardList: React.FC<{
  count?: number;
  compact?: boolean;
}> = ({ count = 2, compact = false }) => (
  <View
    style={styles.skeletonList}
    accessible
    accessibilityRole="progressbar"
    accessibilityLabel="Loading content"
  >
    {Array.from({ length: count }).map((_, idx) => (
      <View
        key={idx}
        style={[styles.skeletonCard, compact ? styles.skeletonCardCompact : null]}
      >
        <View style={styles.skeletonTopRow}>
          <View style={[styles.skeletonCircle, compact ? styles.skeletonCircleCompact : null]} />
          <View style={styles.skeletonTextCol}>
            <View style={[styles.skeletonBar, { width: '58%', height: 12 }]} />
            <View style={[styles.skeletonBarMuted, { width: '40%', height: 10 }]} />
          </View>
          <View style={[styles.skeletonPill]} />
        </View>
        {!compact ? (
          <>
            <View style={styles.skeletonDivider} />
            <View style={styles.skeletonMetaRow}>
              <View style={[styles.skeletonBarMuted, { width: '24%', height: 10 }]} />
              <View style={[styles.skeletonBarMuted, { width: '24%', height: 10 }]} />
              <View style={[styles.skeletonBarMuted, { width: '26%', height: 10 }]} />
            </View>
          </>
        ) : null}
      </View>
    ))}
  </View>
);

export const InlineRefreshBar: React.FC<{ label?: string }> = ({
  label = 'Updating...',
}) => (
  <View style={styles.inlineRefreshBar} accessibilityLiveRegion="polite">
    <ActivityIndicator size="small" color={UI_COLORS.primary} />
    <Text style={styles.inlineRefreshText}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  stateCard: {
    backgroundColor: UI_COLORS.surface,
    borderRadius: UI_SPACING.cardRadius,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    padding: 26,
    alignItems: 'center',
    gap: 8,
  },
  errorCard: {
    borderColor: UI_COLORS.dangerBorder,
  },
  errorTitle: {
    ...UI_TYPOGRAPHY.cardTitle,
    color: '#991b1b',
    textAlign: 'center',
  },
  emptyTitle: {
    ...UI_TYPOGRAPHY.cardTitle,
    color: UI_COLORS.textPrimary,
    textAlign: 'center',
  },
  stateText: {
    ...UI_TYPOGRAPHY.caption,
    color: UI_COLORS.textMuted,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: 6,
    minHeight: UI_SPACING.minTouchSize,
    minWidth: 108,
    paddingHorizontal: 18,
    borderRadius: UI_SPACING.buttonRadius,
    backgroundColor: UI_COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryBtnText: {
    ...UI_TYPOGRAPHY.button,
    color: '#ffffff',
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  noticeText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 18,
  },
  noticeAction: {
    fontSize: 12.5,
    fontWeight: '800',
    color: UI_COLORS.primary,
  },
  badge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  skeletonList: {
    gap: 10,
  },
  skeletonCard: {
    backgroundColor: UI_COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    padding: 14,
    gap: 10,
  },
  skeletonCardCompact: {
    padding: 12,
    gap: 8,
  },
  skeletonTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  skeletonCircle: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#e2e8f0',
  },
  skeletonCircleCompact: {
    width: 34,
    height: 34,
    borderRadius: 10,
  },
  skeletonTextCol: {
    flex: 1,
    gap: 6,
  },
  skeletonBar: {
    borderRadius: 6,
    backgroundColor: '#e2e8f0',
  },
  skeletonBarMuted: {
    borderRadius: 6,
    backgroundColor: '#f1f5f9',
  },
  skeletonPill: {
    width: 56,
    height: 18,
    borderRadius: 999,
    backgroundColor: '#f1f5f9',
  },
  skeletonDivider: {
    height: 1,
    backgroundColor: '#f1f5f9',
  },
  skeletonMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  inlineRefreshBar: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: '#f1f5f9',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 10,
  },
  inlineRefreshText: {
    fontSize: 11,
    fontWeight: '600',
    color: UI_COLORS.textMuted,
  },
});
