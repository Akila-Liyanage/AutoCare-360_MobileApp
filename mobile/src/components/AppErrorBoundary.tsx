import React from 'react';
import {
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { sanitizeDiagnosticMessage } from '../services/apiClient';
import { UI_COLORS, UI_SPACING } from './ui/tokens';

export interface AppErrorBoundaryProps {
  children: React.ReactNode;
  onReset?: () => void;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  sanitizedSummary: string | null;
}

/**
 * Reusable React Error Boundary for AutoCare 360 Mobile.
 *
 * Scope & Limitations:
 * - Catches synchronous React render/lifecycle errors in descendant components.
 * - Displays a branded fallback UI without exposing raw stack traces, tokens, or PII.
 * - Provides a safe manual recovery action (never auto-retries non-idempotent writes
 *   and never forcibly logs the user out for an unrelated UI rendering fault).
 * - Does NOT catch asynchronous promise rejections, event-handler exceptions, or native crashes.
 */
export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      sanitizedSummary: null,
    };
  }

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      hasError: true,
      sanitizedSummary: sanitizeDiagnosticMessage(error),
    };
  }

  componentDidCatch(error: Error): void {
    // Log sanitized error only in development; never print tokens, passwords, or raw stack payloads
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.warn(
        '[AutoCare 360 ErrorBoundary]',
        sanitizeDiagnosticMessage(error)
      );
    }
  }

  private handleReset = () => {
    this.setState({ hasError: false, sanitizedSummary: null });
    this.props.onReset?.();
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.container}>
          <Image
            source={require('../../assets/autocare-logo.png')}
            style={styles.logo}
            resizeMode="contain"
            accessible
            accessibilityLabel="AutoCare 360 Logo"
          />

          <View style={styles.card} accessibilityRole="alert">
            <View style={styles.iconCircle}>
              <Ionicons
                name="alert-circle-outline"
                size={30}
                color={UI_COLORS.danger}
              />
            </View>

            <Text style={styles.title} accessibilityRole="header">
              Something went wrong
            </Text>

            <Text style={styles.message}>
              An unexpected display issue occurred in AutoCare 360. Your account
              session has not been altered, and no pending changes were
              automatically resubmitted.
            </Text>

            {typeof __DEV__ !== 'undefined' &&
            __DEV__ &&
            this.state.sanitizedSummary ? (
              <View style={styles.devBox}>
                <Text style={styles.devLabel}>Sanitized Dev Diagnostic</Text>
                <Text style={styles.devText} numberOfLines={3}>
                  {this.state.sanitizedSummary}
                </Text>
              </View>
            ) : null}

            <TouchableOpacity
              style={styles.retryBtn}
              onPress={this.handleReset}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Reload screen"
            >
              <Ionicons name="refresh-outline" size={18} color="#ffffff" />
              <Text style={styles.retryBtnText}>Reload Screen</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: UI_COLORS.background,
  },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  logo: {
    width: 180,
    height: 48,
    marginBottom: 20,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: UI_COLORS.surface,
    borderRadius: UI_SPACING.cardRadius,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    padding: 22,
    alignItems: 'center',
    gap: 12,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: UI_COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: UI_COLORS.dangerBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: UI_COLORS.textPrimary,
    textAlign: 'center',
  },
  message: {
    fontSize: 13.5,
    lineHeight: 20,
    color: UI_COLORS.textSecondary,
    textAlign: 'center',
  },
  devBox: {
    width: '100%',
    backgroundColor: UI_COLORS.background,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    padding: 10,
    gap: 4,
  },
  devLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: UI_COLORS.textMuted,
    textTransform: 'uppercase',
  },
  devText: {
    fontSize: 12,
    color: UI_COLORS.textPrimary,
  },
  retryBtn: {
    marginTop: 4,
    minHeight: 46,
    minWidth: 170,
    paddingHorizontal: 20,
    borderRadius: UI_SPACING.buttonRadius,
    backgroundColor: UI_COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  retryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#ffffff',
  },
});

export default AppErrorBoundary;
