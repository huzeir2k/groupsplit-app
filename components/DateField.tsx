import { colors, common } from '@/src/theme';
import { formatDate, parseDate, toDateOnly } from '@/src/utils/dates';
import DateTimePicker from '@react-native-community/datetimepicker';
import React, { useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export interface DateFieldProps {
  label: string;
  /** YYYY-MM-DD */
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

/** Native date field. The browser version is in DateField.web.tsx. */
export default function DateField({ label, value, onChange, disabled }: DateFieldProps) {
  const [open, setOpen] = useState(false);

  return (
    <View>
      <Text style={common.label}>{label}</Text>
      <TouchableOpacity
        style={common.input}
        onPress={() => setOpen(current => !current)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${formatDate(value)}`}
      >
        <Text style={styles.text}>{formatDate(value)}</Text>
      </TouchableOpacity>
      {open && (
        <DateTimePicker
          value={parseDate(value)}
          mode="date"
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onChange={(event, date) => {
            // Android shows a dialog that must not reopen; iOS stays inline
            if (Platform.OS === 'android') setOpen(false);
            if (event.type === 'set' && date) onChange(toDateOnly(date));
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  text: {
    fontSize: 16,
    color: colors.text,
  },
});
