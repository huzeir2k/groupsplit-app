import { useCurrentGroup, useGroupExpenses, useGroupMembers } from '@/src/hooks';
import { formatCurrency } from '@/src/utils/calculations';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  header: {
    backgroundColor: '#3b82f6',
    paddingTop: 40,
    paddingBottom: 20,
    paddingHorizontal: 20,
  },
  groupName: {
    fontSize: 28,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 8,
  },
  groupSubtitle: {
    fontSize: 14,
    color: '#93c5fd',
  },
  content: {
    padding: 20,
    gap: 20,
  },
  card: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6b7280',
    marginBottom: 8,
  },
  cardValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  cardSubtitle: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 4,
  },
  twoColumnContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  twoColumnCard: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 12,
    marginTop: 8,
  },
  memberItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  memberName: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1f2937',
  },
  memberBalance: {
    fontSize: 14,
    fontWeight: '600',
    color: '#10b981',
  },
  memberBalanceOwed: {
    color: '#ef4444',
  },
  emptyText: {
    fontSize: 14,
    color: '#9ca3af',
    textAlign: 'center',
    paddingVertical: 20,
  },
  button: {
    backgroundColor: '#3b82f6',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 16,
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default function DashboardScreen() {
  const group = useCurrentGroup();
  const members = useGroupMembers();
  const expenses = useGroupExpenses();

  const totalExpenses = expenses.reduce((sum, exp) => sum + exp.total_amount, 0);
  const perPersonShare = members.length > 0 ? totalExpenses / members.length : 0;

  if (!group) {
    return (
      <View style={styles.container}>
        <Text style={styles.emptyText}>No group selected</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.groupName}>{group.name}</Text>
        <Text style={styles.groupSubtitle}>
          {members.length} {members.length === 1 ? 'member' : 'members'}
        </Text>
      </View>

      <ScrollView style={styles.content} scrollEnabled={false}>
        {/* Total Pool */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Total Pool</Text>
          <Text style={styles.cardValue}>{formatCurrency(totalExpenses, group.currency)}</Text>
          <Text style={styles.cardSubtitle}>Across {expenses.length} expenses</Text>
        </View>

        {/* Per Person Share */}
        <View style={styles.twoColumnContainer}>
          <View style={[styles.card, styles.twoColumnCard]}>
            <Text style={styles.cardTitle}>Per Person Share</Text>
            <Text style={styles.cardValue}>{formatCurrency(perPersonShare, group.currency)}</Text>
          </View>

          <View style={[styles.card, styles.twoColumnCard]}>
            <Text style={styles.cardTitle}>Members</Text>
            <Text style={styles.cardValue}>{members.length}</Text>
          </View>
        </View>

        {/* Members Balances */}
        {members.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Member Balances</Text>
            <View style={styles.card}>
              {members.map(member => (
                <View key={member.id} style={styles.memberItem}>
                  <Text style={styles.memberName}>{member.name}</Text>
                  <Text style={[styles.memberBalance, { color: '#9ca3af' }]}>
                    {formatCurrency(perPersonShare, group.currency)}
                  </Text>
                </View>
              ))}
            </View>
          </>
        )}

        {/* Recent Expenses */}
        {expenses.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Recent Expenses</Text>
            <View style={styles.card}>
              {expenses.slice(-5).reverse().map(expense => (
                <View key={expense.id} style={styles.memberItem}>
                  <View>
                    <Text style={styles.memberName}>{expense.title}</Text>
                    <Text style={[styles.memberBalance, { color: '#6b7280', fontWeight: '400' }]}>
                      By {expense.created_by}
                    </Text>
                  </View>
                  <Text style={styles.memberBalance}>{formatCurrency(expense.total_amount, group.currency)}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        {expenses.length === 0 && (
          <Text style={styles.emptyText}>No expenses yet. Create one to get started!</Text>
        )}
      </ScrollView>
    </ScrollView>
  );
}
