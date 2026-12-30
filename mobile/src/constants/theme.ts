import { UI_COLORS, UI_ELEVATION, UI_SPACING, UI_TYPOGRAPHY } from '../components/ui/tokens';

/**
 * AutoCare 360 Official Brand Theme
 * Backed by the consolidated design tokens in `src/components/ui/tokens.ts`
 * so all legacy `THEME.*` consumers share one single source of truth.
 */
export const THEME = {
  colors: {
    // Official Brand Palette
    primary: UI_COLORS.primary,
    primaryHover: UI_COLORS.primaryHover,
    primaryLight: '#e8f4fc',
    primaryGlow: 'rgba(0, 86, 162, 0.15)',

    green: UI_COLORS.success,
    greenHover: '#439d3c',
    greenLight: '#effcf0',

    cyan: UI_COLORS.accent,
    cyanHover: '#009ecd',
    cyanLight: '#e6f9fd',

    white: UI_COLORS.surface,

    // Gradients
    gradientCyanStart: UI_COLORS.accent,
    gradientCyanMid: '#0d9488',
    gradientGreenEnd: '#10b981',

    // Neutrals
    background: UI_COLORS.background,
    surface: UI_COLORS.surface,
    card: UI_COLORS.surface,
    cardBorder: UI_COLORS.border,

    textPrimary: UI_COLORS.textPrimary,
    textSecondary: UI_COLORS.textSecondary,
    textMuted: UI_COLORS.textMuted,
    textLight: UI_COLORS.placeholder,

    inputBg: UI_COLORS.surface,
    inputBorder: UI_COLORS.inputBorder,
    inputBorderFocus: UI_COLORS.primary,

    // Functional
    success: '#16a34a',
    successSurface: UI_COLORS.successSoft,
    warning: '#f59e0b',
    warningSurface: UI_COLORS.warningSoft,
    error: UI_COLORS.danger,
    errorSurface: UI_COLORS.dangerSoft,
    errorBorder: UI_COLORS.dangerBorder,
  },
  spacing: {
    xs: UI_SPACING.xs,
    sm: UI_SPACING.sm,
    md: UI_SPACING.lg,
    lg: UI_SPACING.xl,
    xl: UI_SPACING.xxl,
    xxl: 40,
  },
  borderRadius: {
    sm: 6,
    md: 8,
    lg: UI_SPACING.cardRadius,
    card: 20,
    full: 9999,
  },
  typography: UI_TYPOGRAPHY,
  elevation: UI_ELEVATION,
};

export default THEME;
