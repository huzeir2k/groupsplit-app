import type { DateFieldProps } from '@/components/DateField';
import { colors, common } from '@/src/theme';
import React from 'react';
import { Text, View } from 'react-native';

export default function DateField({ label, value, onChange, disabled }: DateFieldProps) {
  return (
    <View>
      <Text style={common.label}>{label}</Text>
      <input
        type="date"
        aria-label={label}
        value={value}
        disabled={disabled}
        // Clearing the field gives an empty string; keep the last valid date
        onChange={event => event.target.value && onChange(event.target.value)}
        style={{
          border: `1px solid ${colors.inputBorder}`,
          borderRadius: 8,
          padding: '10px 12px',
          fontSize: 16,
          fontFamily: 'inherit',
          color: colors.text,
          backgroundColor: colors.surface,
        }}
      />
    </View>
  );
}
