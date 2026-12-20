import { colors, common } from '@/src/theme';
import { getCurrencySymbol, getDecimals } from '@/src/utils/currencies';
import React from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

interface AmountFieldProps {
  currency: string;
  value: string;
  onChangeText: (text: string) => void;
  /** Shown once something has been typed */
  error?: string;
  editable?: boolean;
}

export default function AmountField({ currency, value, onChangeText, error, editable }: AmountFieldProps) {
  return (
    <View>
      <Text style={common.label}>Amount ({currency})</Text>
      <View style={styles.box}>
        <Text style={styles.symbol}>{getCurrencySymbol(currency)}</Text>
        <TextInput
          style={styles.input}
          placeholder={getDecimals(currency) === 0 ? '0' : '0.00'}
          placeholderTextColor={colors.textFaint}
          value={value}
          onChangeText={onChangeText}
          keyboardType="decimal-pad"
          editable={editable}
          accessibilityLabel="Amount"
        />
      </View>
      {value.trim() && error ? <Text style={common.fieldError}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    ...StyleSheet.flatten(common.input),
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 0,
  },
  symbol: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textMuted,
    marginRight: 6,
  },
  input: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 16,
    color: colors.text,
  },
});
