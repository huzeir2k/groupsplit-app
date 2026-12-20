import ScreenHeader from '@/components/ScreenHeader';
import SyncStatus from '@/components/SyncStatus';
import {
  useCurrentGroup,
  useGroupBalances,
  useGroupExpenses,
  useGroupMembers,
  useMyMemberId,
  useUserName,
} from '@/src/hooks';
import { balanceColor, colors, common } from '@/src/theme';
import { formatCurrency } from '@/src/utils/calculations';
import { formatDate } from '@/src/utils/dates';
import { router } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

function describeBalance(amount: number, currency: string, isYou: boolean): string {
  const cents = Math.round(amount * 100);
  if (cents > 0) return `${isYou ? 'are' : 'is'} owed ${formatCurrency(amount, currency)}`;
  if (cents < 0) return `${isYou ? 'owe' : 'owes'} ${formatCurrency(-amount, currency)}`;
  return 'settled up';
}

/** Keep large totals on one line: a number broken in two is easy to misread */
function valueSize(text: string) {
  return { fontSize: text.length <= 8 ? 24 : text.length <= 10 ? 18 : 14 };
}

export default function DashboardScreen() {
  const group = useCurrentGroup();
  const myId = useMyMemberId();
  const members = useGroupMembers();
  const expenses = useGroupExpenses();
  const balances = useGroupBalances();
  const nameOf = useUserName();

  if (!group) {
    return (
      <View style={common.screen}>
        <ScreenHeader title="GroupSplit" />
        <Text style={common.emptyText}>No group selected</Text>
      </View>
    );
  }

  const totalSpent = expenses.reduce((sum, exp) => sum + exp.total_amount, 0);
  const myBalance = myId ? balances[myId] ?? 0 : 0;
  const totalText = formatCurrency(totalSpent, group.currency);
  const myBalanceText = formatCurrency(Math.abs(myBalance), group.currency);
  const anyoneOwes = Object.values(balances).some(b => Math.round(b * 100) !== 0);

  return (
    <View style={common.screen}>
      <ScreenHeader
        title={group.name}
        subtitle={`${members.length} ${members.length === 1 ? 'member' : 'members'} · tap to switch group`}
        onTitlePress={() => router.push('/groups')}
      />

      <ScrollView contentContainerStyle={common.content}>
        <SyncStatus group={group} />
        <View style={styles.twoColumn}>
          <View style={[common.card, styles.column]}>
            <Text style={styles.cardTitle}>Total Spent</Text>
            <Text style={[styles.cardValue, valueSize(totalText)]}>{totalText}</Text>
            <Text style={styles.cardSubtitle}>
              {expenses.length} {expenses.length === 1 ? 'expense' : 'expenses'}
            </Text>
          </View>

          <View style={[common.card, styles.column]}>
            <Text style={styles.cardTitle}>Your Balance</Text>
            <Text style={[styles.cardValue, valueSize(myBalanceText), { color: balanceColor(myBalance) }]}>
              {myBalanceText}
            </Text>
            <Text style={styles.cardSubtitle}>
              {Math.round(myBalance * 100) > 0
                ? 'you are owed'
                : Math.round(myBalance * 100) < 0
                  ? 'you owe'
                  : 'all settled'}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={[anyoneOwes ? common.button : common.secondaryButton, { marginBottom: 16 }]}
          onPress={() => router.push('/settle-up')}
        >
          <Text style={anyoneOwes ? common.buttonText : common.secondaryButtonText}>
            {anyoneOwes ? 'Settle Up' : 'Payment history'}
          </Text>
        </TouchableOpacity>

        <Text style={common.sectionTitle}>Balances</Text>
        <View style={common.card}>
          {members.map((member, index) => {
            const balance = balances[member.id] ?? 0;
            return (
              <View key={member.id} style={[common.row, index === members.length - 1 && common.rowLast]}>
                <Text style={common.rowTitle}>{nameOf(member.id)}</Text>
                <Text style={[styles.balanceText, { color: balanceColor(balance) }]}>
                  {describeBalance(balance, group.currency, member.id === myId)}
                </Text>
              </View>
            );
          })}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={[common.sectionTitle, { marginBottom: 0 }]}>Recent Expenses</Text>
          {expenses.length > 0 && (
            <TouchableOpacity onPress={() => router.push('/(tabs)/expenses')}>
              <Text style={styles.link}>See all</Text>
            </TouchableOpacity>
          )}
        </View>

        {expenses.length > 0 ? (
          <View style={common.card}>
            {expenses.slice(0, 5).map((expense, index, shown) => (
              <TouchableOpacity
                key={expense.id}
                style={[common.row, index === shown.length - 1 && common.rowLast]}
                onPress={() => router.push({ pathname: '/expense/[id]', params: { id: expense.id } })}
              >
                <View style={{ flex: 1 }}>
                  <Text style={common.rowTitle}>{expense.title}</Text>
                  <Text style={common.rowSubtitle}>
                    {nameOf(expense.paid_by)} paid · {formatDate(expense.spent_on)}
                  </Text>
                </View>
                <Text style={common.rowValue}>{formatCurrency(expense.total_amount, group.currency)}</Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          <Text style={common.emptyText}>
            No expenses yet.{members.length < 2 ? ' Add members first, then' : ''} Tap Add to create one.
          </Text>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  twoColumn: {
    flexDirection: 'row',
    gap: 12,
  },
  column: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textMuted,
    marginBottom: 6,
  },
  cardValue: {
    lineHeight: 30,
    fontWeight: 'bold',
    color: colors.text,
  },
  cardSubtitle: {
    fontSize: 12,
    color: colors.textFaint,
    marginTop: 4,
  },
  balanceText: {
    flexShrink: 0,
    textAlign: 'right',
    fontSize: 15,
    fontWeight: '600',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 12,
  },
  link: {
    fontSize: 15,
    color: colors.primary,
    fontWeight: '600',
  },
});
