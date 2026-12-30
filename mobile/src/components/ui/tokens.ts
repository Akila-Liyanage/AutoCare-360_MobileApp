import { Platform, ViewStyle } from 'react-native';

/**
 * AutoCare 360 Consolidated Design Tokens
 * Single authoritative source of truth for colors, typography, spacing,
 * elevation, touch targets, and responsive breakpoints.
 */
export const UI_COLORS = {
  // Official Brand Identity
  primary: '#0056A2',
  primaryHover: '#004684',
  primarySoft: '#eff6ff',
  primaryBorder: '#bfdbfe',

  success: '#50B748',
  successDark: '#15803d',
  successSoft: '#f0fdf4',
  successBorder: '#bbf7d0',

  accent: '#00B4EB',
  accentDark: '#0284c7',
  accentSoft: '#e0f2fe',
  accentBorder: '#7dd3fc',

  // Semantic States (WCAG AA contrast compliant on soft surfaces)
  warning: '#b45309',
  warningSoft: '#fffbeb',
  warningBorder: '#fde68a',

  danger: '#dc2626',
  dangerDark: '#991b1b',
  dangerSoft: '#fef2f2',
  dangerBorder: '#fecaca',

  // Neutrals & Surfaces
  background: '#f8fafc',
  surface: '#ffffff',
  surfaceMuted: '#f1f5f9',
  border: '#e2e8f0',
  inputBorder: '#cbd5e1',

  textPrimary: '#0f172a',
  textSecondary: '#475569',
  textMuted: '#64748b',
  placeholder: '#94a3b8',
} as const;

export const UI_TYPOGRAPHY = {
  eyebrow: { fontSize: 11, fontWeight: '700' as const, letterSpacing: 0.7, lineHeight: 15 },
  pageTitle: { fontSize: 22, fontWeight: '800' as const, lineHeight: 28 },
  sectionTitle: { fontSize: 16, fontWeight: '800' as const, lineHeight: 22 },
  cardTitle: { fontSize: 15, fontWeight: '800' as const, lineHeight: 20 },
  body: { fontSize: 13.5, fontWeight: '500' as const, lineHeight: 20 },
  label: { fontSize: 12.5, fontWeight: '700' as const, lineHeight: 17 },
  caption: { fontSize: 12, fontWeight: '500' as const, lineHeight: 17 },
  button: { fontSize: 14, fontWeight: '700' as const, lineHeight: 20 },
} as const;

export const UI_SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  pagePadding: 16,
  compactPagePadding: 12,
  cardPadding: 15,
  sectionGap: 14,
  itemGap: 10,
  cardRadius: 16,
  inputRadius: 10,
  buttonRadius: 12,
  pillRadius: 999,
  minTouchSize: 44,
  androidTouchSize: 48,
  hitSlop: { top: 8, bottom: 8, left: 8, right: 8 },
} as const;

export const UI_ICON_SIZES = {
  xs: 14,
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
} as const;

export const UI_ELEVATION: Record<'none' | 'card' | 'modal' | 'drawer', ViewStyle> = {
  none: {},
  card: {
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  modal: {
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 10,
  },
  drawer: {
    shadowColor: '#0f172a',
    shadowOffset: { width: -6, height: 0 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 12,
  },
};

export const UI_LAYOUT = {
  compactMaxWidth: 359,
  standardMaxWidth: 430,
  tabletMinWidth: 768,
  authCardMaxWidth: 460,
  contentMaxWidth: 720,
} as const;

/**
 * Computes responsive horizontal screen padding across compact phones (320-359dp),
 * standard phones (360-430dp), and tablet / landscape viewports (>=768dp).
 */
export const getResponsivePadding = (viewportWidth: number): number => {
  if (!Number.isFinite(viewportWidth) || viewportWidth <= 0) {
    return UI_SPACING.pagePadding;
  }
  if (viewportWidth <= UI_LAYOUT.compactMaxWidth) {
    return UI_SPACING.compactPagePadding;
  }
  if (viewportWidth >= UI_LAYOUT.tabletMinWidth) {
    return UI_SPACING.xl;
  }
  return UI_SPACING.pagePadding;
};

/**
 * Computes safe multi-column grid count for KPI / quick-action tiles so compact
 * 320dp screens never clip cards and tablets utilize available width gracefully.
 */
export const getResponsiveColumns = (
  viewportWidth: number,
  defaultColumns: 2 | 3 = 2
): number => {
  if (!Number.isFinite(viewportWidth) || viewportWidth <= 0) {
    return defaultColumns;
  }
  if (viewportWidth < 340) {
    return 1;
  }
  if (viewportWidth >= UI_LAYOUT.tabletMinWidth) {
    return Math.min(4, defaultColumns + 1);
  }
  return defaultColumns;
};

/**
 * Consistent KeyboardAvoidingView behavior across iOS and Android.
 * Paired with `android.softwareKeyboardLayoutMode: "resize"` in app.json,
 * iOS uses `'padding'` and Android uses `'height'` on forms/modals so inputs
 * and primary CTAs remain reachable above the soft keyboard.
 */
export const getKeyboardAvoidingBehavior = (): 'padding' | 'height' =>
  Platform.OS === 'ios' ? 'padding' : 'height';
