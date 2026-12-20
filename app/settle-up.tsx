import {
  useApp,
  useCurrentGroup,
  useGroupBalances,
  useGroupTransactions,
  useUserName,
} from '@/src/hooks';
import { colors, common } from '@/src/theme';
import { SettlementDetail, Transaction } from '@/src/types';
import { calculateSettlements, formatCurrency, formatDate, generateId } from '@/src/utils/calculations';
import { confirmAction } from '@/src/utils/alerts';
import { getDecimals } from '@/src/utils/currencies';
import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function SettleUpScreen() {
  const { addTransaction } = useApp();
  const group = useCurrentGroup();
  const balances = useGroupBalances();
  const transactions = useGroupTransactions();
  const nameOf = useUserName();

  // "You" reads oddly mid-sentence ("Sam paid You")
  const objectName = (id: string) => (nameOf(id) === 'You' ? 'you' : nameOf(id));

  const decimals = getDecimals(group?.currency);
  const suggestions = useMemo(() => calculateSettlements(balances, decimals), [balances, decimals]);

  if (!group) {
    return (
      <View style={common.screen}>
        <Text style={common.emptyText}>No group selected</Text>
      </View>
    );
  }

  const recordPayment = (s: SettlementDetail) => {
    const amount = formatCurrency(s.amount, group.currency);
    confirmAction(
      'Record payment',
      `${nameOf(s.from_user_id)} paid ${objectName(s.to_user_id)} ${amount}?`,
      'Record',
      () => {
        const tx: Transaction = {
          id: generateId(),
          group_id: group.id,
          user_id: s.from_user_id,
          to_user_id: s.to_user_id,
          amount: s.amount,
          method: 'cash',
          created_at: new Date().toISOString(),
        };
        addTransaction(tx);
      }
    );
  };

  return (
    <ScrollView style={common.screen} contentContainerStyle={common.content}>
      <Text style={common.sectionTitle}>Suggested payments</Text>
      {suggestions.length > 0 ? (
        <View style={common.card}>
          {suggestions.map((s, index) => (
            <View
              key={`${s.from_user_id}-${s.to_user_id}`}
              style={[common.row, index === suggestions.length - 1 && common.rowLast]}
            >
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={common.rowTitle}>
                  {nameOf(s.from_user_id)} → {nameOf(s.to_user_id)}
                </Text>
                <Text style={[styles.amount]}>{formatCurrency(s.amount, group.currency)}</Text>
              </View>
              <TouchableOpacity style={[common.button, styles.recordButton]} onPress={() => recordPayment(s)}>
                <Text style={[common.buttonText, { fontSize: 14 }]}>Record</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      ) : (
        <Text style={common.emptyText}>Everyone is settled up 🎉</Text>
      )}

      <Text style={common.sectionTitle}>Payment history</Text>
      {transactions.length > 0 ? (
        <View style={common.card}>
          {transactions.map((t, index) => (
            <View key={t.id} style={[common.row, index === transactions.length - 1 && common.rowLast]}>
              <View style={{ flex: 1 }}>
                <Text style={common.rowTitle}>
                  {nameOf(t.user_id)} paid {objectName(t.to_user_id)}
                </Text>
                <Text style={common.rowSubtitle}>{formatDate(t.created_at)}</Text>
              </View>
              <Text style={[common.rowValue, { color: colors.positive }]}>
                {formatCurrency(t.amount, group.currency)}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <Text style={common.emptyText}>No payments recorded yet.</Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  amount: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.negative,
    marginTop: 2,
  },
  recordButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
});
