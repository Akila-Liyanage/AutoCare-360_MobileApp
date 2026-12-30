import React from 'react';
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { UI_COLORS, UI_SPACING, UI_TYPOGRAPHY } from './tokens';

export interface AppHeaderProps {
  roleLabel?: string;
  unreadNotificationsCount?: number;
  onNotificationsPress?: () => void;
  onMenuPress?: () => void;
  onLogoutPress?: () => void;
  rightSlot?: React.ReactNode;
}

export const NotificationBellButton: React.FC<{
  unreadCount?: number;
  active?: boolean;
  onPress?: () => void;
}> = ({ unreadCount = 0, active = false, onPress }) => {
  const safeCount = Math.max(0, Math.floor(unreadCount));
  const badgeText = safeCount > 99 ? '99+' : String(safeCount);

  return (
    <TouchableOpacity
      style={[styles.bellButton, active ? styles.bellButtonActive : null]}
      onPress={() => onPress?.()}
      activeOpacity={0.7}
      hitSlop={UI_SPACING.hitSlop}
      accessibilityRole="button"
      accessibilityLabel={
        safeCount > 0 ? `Notifications, ${safeCount} unread` : 'Notifications'
      }
      accessibilityHint="Opens your notifications inbox"
    >
      <Ionicons
        name={active ? 'notifications' : 'notifications-outline'}
        size={21}
        color={active ? UI_COLORS.primary : UI_COLORS.textPrimary}
      />
      {safeCount > 0 ? (
        <View style={styles.bellBadge}>
          <Text style={styles.bellBadgeText}>{badgeText}</Text>
        </View>
      ) : null}
    </TouchableOpacity>
  );
};

export const AppHeader: React.FC<AppHeaderProps> = ({
  roleLabel,
  unreadNotificationsCount = 0,
  onNotificationsPress,
  onMenuPress,
  onLogoutPress,
  rightSlot,
}) => (
  <View style={styles.headerBar}>
    <View style={styles.brandCol}>
      <Image
        source={require('../../../assets/autocare-logo.png')}
        style={styles.logo}
        resizeMode="contain"
        accessible
        accessibilityLabel="AutoCare 360 Logo"
      />
      {roleLabel ? <Text style={styles.roleCaption}>{roleLabel}</Text> : null}
    </View>

    <View style={styles.actionsRow}>
      {rightSlot}
      {onNotificationsPress ? (
        <NotificationBellButton
          unreadCount={unreadNotificationsCount}
          onPress={onNotificationsPress}
        />
      ) : null}
      {onLogoutPress ? (
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={onLogoutPress}
          activeOpacity={0.75}
          hitSlop={UI_SPACING.hitSlop}
          accessibilityRole="button"
          accessibilityLabel="Log Out"
        >
          <Ionicons name="log-out-outline" size={20} color={UI_COLORS.danger} />
        </TouchableOpacity>
      ) : null}
      {onMenuPress ? (
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={onMenuPress}
          activeOpacity={0.75}
          hitSlop={UI_SPACING.hitSlop}
          accessibilityRole="button"
          accessibilityLabel="Open navigation menu"
        >
          <Ionicons name="menu-outline" size={23} color={UI_COLORS.textPrimary} />
        </TouchableOpacity>
      ) : null}
    </View>
  </View>
);

export const AppButton: React.FC<{
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'success';
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}> = ({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  style,
}) => {
  const isDisabled = disabled || loading;
  const variantStyles = {
    primary: { bg: UI_COLORS.primary, border: UI_COLORS.primary, text: '#ffffff' },
    success: { bg: UI_COLORS.success, border: UI_COLORS.success, text: '#ffffff' },
    secondary: { bg: '#ffffff', border: UI_COLORS.primary, text: UI_COLORS.primary },
    danger: { bg: UI_COLORS.dangerSoft, border: UI_COLORS.dangerBorder, text: UI_COLORS.danger },
  }[variant];

  return (
    <TouchableOpacity
      style={[
        styles.button,
        {
          backgroundColor: variantStyles.bg,
          borderColor: variantStyles.border,
        },
        isDisabled && styles.disabled,
        style,
      ]}
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.84}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
    >
      {loading ? (
        <ActivityIndicator size="small" color={variantStyles.text} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={17} color={variantStyles.text} /> : null}
          <Text style={[styles.buttonText, { color: variantStyles.text }]}>
            {label}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
};

export const AppCard: React.FC<{
  children: React.ReactNode;
  style?: ViewStyle;
}> = ({ children, style }) => (
  <View style={[styles.card, style]}>{children}</View>
);

const styles = StyleSheet.create({
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: UI_SPACING.pagePadding,
    paddingVertical: 10,
    minHeight: 58,
    backgroundColor: UI_COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: UI_COLORS.border,
  },
  brandCol: { gap: 2 },
  logo: { width: 132, height: 34 },
  roleCaption: {
    fontSize: 10.5,
    fontWeight: '700',
    color: UI_COLORS.textMuted,
    letterSpacing: 0.4,
  },
  actionsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: {
    width: UI_SPACING.minTouchSize,
    height: UI_SPACING.minTouchSize,
    borderRadius: 11,
    backgroundColor: UI_COLORS.background,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellButton: {
    width: UI_SPACING.minTouchSize,
    height: UI_SPACING.minTouchSize,
    borderRadius: 11,
    backgroundColor: UI_COLORS.background,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellButtonActive: {
    backgroundColor: '#ebf5ff',
    borderColor: '#bfdbfe',
  },
  bellBadge: {
    position: 'absolute',
    top: 3,
    right: 3,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: '#dc2626',
    borderWidth: 1.5,
    borderColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  bellBadgeText: {
    color: '#ffffff',
    fontSize: 9.5,
    fontWeight: '800',
    lineHeight: 11,
  },
  button: {
    minHeight: 46,
    borderRadius: UI_SPACING.buttonRadius,
    borderWidth: 1,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonText: { ...UI_TYPOGRAPHY.button },
  disabled: { opacity: 0.55 },
  card: {
    backgroundColor: UI_COLORS.surface,
    borderRadius: UI_SPACING.cardRadius,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    padding: UI_SPACING.cardPadding,
  },
});
