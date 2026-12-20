import ExpenseForm from '@/components/ExpenseForm';
import { useApp, useExpenseSplits, useGroupMembers } from '@/src/hooks';
import { common } from '@/src/theme';
import { Expense, Split } from '@/src/types';
import { confirmAction } from '@/src/utils/alerts';
import { formatDate } from '@/src/utils/calculations';
import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';

/** There is nothing to go back to when the page was opened directly by URL */
function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)/expenses');
}

export default function EditExpenseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, saveExpenseWithSplits, deleteExpense } = useApp();
  const expense = id ? state.expenses[id] : undefined;
  const group = expense ? state.groups[expense.group_id] : undefined;
  const splits = useExpenseSplits(id);
  const members = useGroupMembers(expense?.group_id);

  if (!expense || !group) {
    return (
      <View style={common.screen}>
        <Text style={common.emptyText}>This expense no longer exists.</Text>
      </View>
    );
  }

  const handleSubmit = async (updated: Expense, newSplits: Split[]) => {
    const saved = await saveExpenseWithSplits(updated, newSplits);
    if (saved) goBack();
    return saved;
  };

  const handleDelete = () => {
    confirmAction('Delete expense', `Delete "${expense.title}"? This can't be undone.`, 'Delete', async () => {
      if (await deleteExpense(expense.id)) goBack();
    });
  };

  return (
    <ScrollView style={common.screen} contentContainerStyle={common.content} keyboardShouldPersistTaps="handled">
      <Text style={[common.rowSubtitle, { marginBottom: 16 }]}>
        Added {formatDate(expense.created_at)}
      </Text>
      <ExpenseForm
        group={group}
        members={members}
        initialExpense={expense}
        initialSplits={splits}
        submitLabel="Save Changes"
        onSubmit={handleSubmit}
      />
      <TouchableOpacity style={[common.dangerButton, { marginTop: 12 }]} onPress={handleDelete}>
        <Text style={common.dangerButtonText}>Delete Expense</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}
