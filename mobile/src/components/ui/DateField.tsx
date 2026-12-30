import React, { useState } from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import DateTimePicker, {
  DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { UI_COLORS, UI_SPACING } from './tokens';

export interface DateFieldProps {
  label: string;
  value: string; // YYYY-MM-DD
  onChange: (isoDate: string) => void;
  minimumDate?: Date;
  maximumDate?: Date;
  error?: string;
}

const parseIsoOrToday = (raw: string): Date => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
    const [y, m, d] = raw.trim().split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    if (!Number.isNaN(dt.getTime())) return dt;
  }
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
};

const toIsoDate = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;

export const DateField: React.FC<DateFieldProps> = ({
  label,
  value,
  onChange,
  minimumDate,
  maximumDate,
  error,
}) => {
  const [showPicker, setShowPicker] = useState<boolean>(false);

  const handleChange = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') {
      setShowPicker(false);
    }
    if (event.type === 'dismissed') {
      setShowPicker(false);
      return;
    }
    if (selected) {
      onChange(toIsoDate(selected));
    }
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <TouchableOpacity
        style={[styles.trigger, error ? styles.triggerError : null]}
        onPress={() => setShowPicker((v) => !v)}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${value || 'Select date'}`}
        accessibilityHint="Opens date picker"
        accessibilityState={{ expanded: showPicker }}
      >
        <Ionicons name="calendar-outline" size={17} color={UI_COLORS.primary} />
        <Text style={styles.valueText}>{value || 'Select date'}</Text>
        <Ionicons
          name={showPicker ? 'chevron-up' : 'chevron-down'}
          size={16}
          color={UI_COLORS.textMuted}
        />
      </TouchableOpacity>
      {error ? (
        <Text style={styles.errorText} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}

      {showPicker ? (
        <View style={styles.pickerContainer}>
          <DateTimePicker
            value={parseIsoOrToday(value)}
            mode="date"
            display={Platform.OS === 'ios' ? 'inline' : 'default'}
            themeVariant="light"
            minimumDate={minimumDate}
            maximumDate={maximumDate}
            onChange={handleChange}
          />
          {Platform.OS === 'ios' ? (
            <TouchableOpacity
              style={styles.doneBtn}
              onPress={() => setShowPicker(false)}
              hitSlop={UI_SPACING.hitSlop}
              accessibilityRole="button"
              accessibilityLabel="Done selecting date"
            >
              <Text style={styles.doneBtnText}>Done</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: 5 },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  trigger: {
    minHeight: UI_SPACING.minTouchSize,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: UI_COLORS.inputBorder,
    borderRadius: UI_SPACING.inputRadius,
    paddingHorizontal: 12,
    backgroundColor: UI_COLORS.background,
  },
  triggerError: { borderColor: UI_COLORS.danger },
  valueText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: UI_COLORS.textPrimary,
  },
  errorText: { fontSize: 12, color: UI_COLORS.danger, fontWeight: '600' },
  pickerContainer: {
    marginTop: 4,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    padding: 6,
  },
  doneBtn: {
    alignSelf: 'flex-end',
    minHeight: UI_SPACING.minTouchSize,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  doneBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: UI_COLORS.primary,
  },
});
