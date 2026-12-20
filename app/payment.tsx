import AmountField from '@/components/AmountField';
import SelectField from '@/components/SelectField';
import { useApp, useCurrentGroup, useGroupBalances, useGroupMembers, useUserName } from '@/src/hooks';
import { colors, common } from '@/src/theme';
import { Transaction, User } from '@/src/types';
import { parseAmount } from '@/src/utils/amount';
import { calculateSettlements, formatCurrency, fromCents, generateId, toCents } from '@/src/utils/calculations';
import { getDecimals } from '@/src/utils/currencies';
import { goBackOr } from '@/src/utils/navigation';
import { PAYMENT_METHODS } from '@/src/utils/payments';
import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';

export default function PaymentScreen() {
  const params = useLocalSearchParams<{ from?: string; to?: string; amount?: string }>();
  const { addTransaction } = useApp();
  const group = useCurrentGroup();
  const members = useGroupMembers();
  const balances = useGroupBalances();
  const nameOf = useUserName();

  const [from, setFrom] = useState(params.from);
  const [to, setTo] = useState(params.to);
  const [amount, setAmount] = useState(params.amount ?? '');
  const [method, setMethod] = useState('cash');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);

  if (!group) {
    return (
      <View style={common.screen}>
        <Text style={common.emptyText}>No group selected</Text>
      </View>
    );
  }

  const decimals = getDecimals(group.currency);
  const parsed = parseAmount(amount, decimals);
  const value = parsed.value ?? 0;
  const amountError = parsed.error ?? (value > 0 ? undefined : 'Enter an amount above zero');
  const samePerson = !!from && from === to;
  const canSubmit = !!from && !!to && !samePerson && !amountError && !loading;

  // Paying more than is owed is allowed, but say what it leads to
  const overpaid = () => {
    if (!from || !to || samePerson || amountError) return [];
    const add = (id: string, change: number) =>
      fromCents(toCents(balances[id] ?? 0, decimals) + toCents(change, decimals), decimals);
    const after = { ...balances, [from]: add(from, value), [to]: add(to, -value) };
    return calculateSettlements(after, decimals).filter(s => s.to_user_id === from);
  };

  const midSentence = (id: string) => (nameOf(id) === 'You' ? 'you' : nameOf(id));

  const handleSubmit = async () => {
    if (!canSubmit) return;
    const transaction: Transaction = {
      id: generateId(),
      group_id: group.id,
      user_id: from,
      to_user_id: to,
      amount: value,
      method,
      note: note.trim() || undefined,
      created_at: new Date().toISOString(),
    };
    setLoading(true);
    const saved = await addTransaction(transaction);
    setLoading(false);
    if (saved) goBackOr('/settle-up');
  };

  return (
    <ScrollView
      style={common.screen}
      contentContainerStyle={[common.content, { gap: 16 }]}
      keyboardShouldPersistTaps="handled"
    >
      <SelectField<User>
        label="Who paid?"
        placeholder="Select a member"
        pickerTitle="Who paid?"
        items={members}
        keyOf={m => m.id}
        labelOf={m => nameOf(m.id)}
        selectedKey={from}
        onSelect={m => setFrom(m.id)}
      />
      <View>
        <SelectField<User>
          label="Who received it?"
          placeholder="Select a member"
          pickerTitle="Who received it?"
          items={members}
          keyOf={m => m.id}
          labelOf={m => nameOf(m.id)}
          selectedKey={to}
          onSelect={m => setTo(m.id)}
        />
        {samePerson && <Text style={common.fieldError}>Choose two different people</Text>}
      </View>

      <AmountField currency={group.currency} value={amount} onChangeText={setAmount} error={amountError} />

      {overpaid().map(s => (
        <Text key={s.from_user_id} style={{ color: colors.textMuted, fontSize: 14 }}>
          After this payment, {midSentence(s.from_user_id)} will owe {midSentence(s.to_user_id)}{' '}
          {formatCurrency(s.amount, group.currency)}.
        </Text>
      ))}

      <SelectField<(typeof PAYMENT_METHODS)[number]>
        label="Method"
        placeholder="Select a method"
        pickerTitle="Payment method"
        items={PAYMENT_METHODS}
        keyOf={m => m.value}
        labelOf={m => m.label}
        selectedKey={method}
        onSelect={m => setMethod(m.value)}
      />

      <View>
        <Text style={common.label}>Note (optional)</Text>
        <TextInput
          style={common.input}
          placeholder="e.g., for March rent"
          placeholderTextColor={colors.textFaint}
          value={note}
          onChangeText={setNote}
          maxLength={200}
        />
      </View>

      <TouchableOpacity
        style={[common.button, !canSubmit && common.buttonDisabled]}
        onPress={handleSubmit}
        disabled={!canSubmit}
      >
        <Text style={common.buttonText}>{loading ? 'Saving...' : 'Record Payment'}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}
