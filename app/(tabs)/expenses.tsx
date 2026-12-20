import ScreenHeader from '@/components/ScreenHeader';
import { useCurrentGroup, useGroupExpenses, useUserName } from '@/src/hooks';
import { colors, common } from '@/src/theme';
import { formatCurrency } from '@/src/utils/calculations';
import { formatDate } from '@/src/utils/dates';
import { router } from 'expo-router';
import React from 'react';
import { FlatList, Text, TouchableOpacity, View } from 'react-native';

const SPLIT_LABELS = { equal: 'split equally', exact: 'exact amounts', percent: 'by percent' };

export default function ExpensesScreen() {
  const group = useCurrentGroup();
  const expenses = useGroupExpenses();
  const nameOf = useUserName();

  if (!group) {
    return (
      <View style={common.screen}>
        <ScreenHeader title="Expenses" />
        <Text style={common.emptyText}>No group selected</Text>
      </View>
    );
  }

  const total = expenses.reduce((sum, e) => sum + e.total_amount, 0);

  return (
    <View style={common.screen}>
      <ScreenHeader
        title="Expenses"
        subtitle={`${expenses.length} total · ${formatCurrency(total, group.currency)}`}
      />
      <FlatList
        data={expenses}
        keyExtractor={item => item.id}
        contentContainerStyle={common.content}
        ListEmptyComponent={<Text style={common.emptyText}>No expenses yet.</Text>}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[common.card, { marginBottom: 10, flexDirection: 'row', alignItems: 'center' }]}
            onPress={() => router.push({ pathname: '/expense/[id]', params: { id: item.id } })}
          >
            <View style={{ flex: 1 }}>
              <Text style={common.rowTitle}>{item.title}</Text>
              <Text style={common.rowSubtitle}>
                {nameOf(item.paid_by)} paid · {SPLIT_LABELS[item.split_type]}
              </Text>
              <Text style={[common.rowSubtitle, { color: colors.textFaint }]}>
                {formatDate(item.spent_on)}
              </Text>
            </View>
            <Text style={common.rowValue}>{formatCurrency(item.total_amount, group.currency)}</Text>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}
