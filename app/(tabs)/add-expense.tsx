import ExpenseForm from '@/components/ExpenseForm';
import ScreenHeader from '@/components/ScreenHeader';
import { useApp, useCurrentGroup, useGroupMembers } from '@/src/hooks';
import { common } from '@/src/theme';
import { Expense, Split } from '@/src/types';
import { router } from 'expo-router';
import { showAlert } from '@/src/utils/alerts';
import React from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';

export default function AddExpenseScreen() {
  const { saveExpenseWithSplits } = useApp();
  const group = useCurrentGroup();
  const members = useGroupMembers();

  const handleSubmit = async (expense: Expense, splits: Split[]) => {
    const saved = await saveExpenseWithSplits(expense, splits);
    if (saved) showAlert('Added', `"${expense.title}" was added.`);
    return saved;
  };

  if (!group) {
    return (
      <View style={common.screen}>
        <ScreenHeader title="Add Expense" />
        <Text style={common.emptyText}>No group selected</Text>
      </View>
    );
  }

  return (
    <View style={common.screen}>
      <ScreenHeader title="Add Expense" subtitle={group.name} />
      <ScrollView contentContainerStyle={common.content} keyboardShouldPersistTaps="handled">
        {members.length < 2 && (
          <View style={[common.card, { gap: 10 }]}>
            <Text style={common.rowSubtitle}>
              You&apos;re the only member so far. Add the people you share costs with first.
            </Text>
            <TouchableOpacity style={common.secondaryButton} onPress={() => router.push('/(tabs)/members')}>
              <Text style={common.secondaryButtonText}>Add members</Text>
            </TouchableOpacity>
          </View>
        )}
        {/* Remount the form when the group or its members change so defaults stay correct */}
        <ExpenseForm
          key={`${group.id}:${members.map(m => m.id).join(',')}`}
          group={group}
          members={members}
          submitLabel="Add Expense"
          onSubmit={handleSubmit}
        />
      </ScrollView>
    </View>
  );
}
