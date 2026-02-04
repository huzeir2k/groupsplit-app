import { useApp, useCurrentGroup, useCurrentUser, useGroupMembers } from '@/src/hooks';
import { Expense, Split } from '@/src/types';
import { calculateEqualSplits, generateId } from '@/src/utils/calculations';
import React, { useEffect, useState } from 'react';
import {
    Alert,
    FlatList,
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  JPY: '¥',
  AUD: 'A$',
  CAD: 'C$',
  CHF: 'CHF',
  CNY: '¥',
  INR: '₹',
  MXN: '$',
};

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
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: 'white',
  },
  content: {
    padding: 20,
    gap: 16,
  },
  formGroup: {
    gap: 12,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: '#1f2937',
    backgroundColor: 'white',
  },
  currencyInput: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
  },
  currencySymbol: {
    paddingHorizontal: 12,
    fontSize: 16,
    fontWeight: '600',
    color: '#6b7280',
  },
  currencyField: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: '#1f2937',
  },
  selectButton: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: 'white',
    justifyContent: 'center',
  },
  selectButtonText: {
    fontSize: 16,
    color: '#1f2937',
  },
  button: {
    backgroundColor: '#3b82f6',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 24,
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  buttonDisabled: {
    backgroundColor: '#9ca3af',
  },
  card: {
    backgroundColor: 'white',
    borderRadius: 8,
    padding: 12,
    marginTop: 12,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6b7280',
    marginBottom: 8,
  },
  splitInfo: {
    fontSize: 12,
    color: '#9ca3af',
    lineHeight: 18,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: 'white',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    maxHeight: '80%',
  },
  modalHeader: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
  },
  modalItem: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  modalItemText: {
    fontSize: 16,
    color: '#1f2937',
  },
  modalItemSelected: {
    backgroundColor: '#dbeafe',
  },
});

export default function AddExpenseScreen() {
  const { addExpense, addSplit } = useApp();
  const group = useCurrentGroup();
  const members = useGroupMembers();
  const currentUser = useCurrentUser();

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState(currentUser?.id || members[0]?.id || '');
  const [loading, setLoading] = useState(false);
  const [showMemberPicker, setShowMemberPicker] = useState(false);

  // Build list of people who can pay: current user first, then all group members
  const payerslist = currentUser 
    ? [
        currentUser,
        ...members.filter(m => m.id !== currentUser.id),
      ]
    : members;

  // Update paidBy when members change or current user changes
  useEffect(() => {
    const allPayers = currentUser 
      ? [currentUser, ...members.filter(m => m.id !== currentUser.id)]
      : members;
    
    if (allPayers.length > 0 && !allPayers.find(p => p.id === paidBy)) {
      setPaidBy(allPayers[0].id);
    }
  }, [members, currentUser]);

  const handleAddExpense = async () => {
    if (!title.trim() || !amount.trim() || !group) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    const expenseAmount = parseFloat(amount);
    if (isNaN(expenseAmount) || expenseAmount <= 0) {
      Alert.alert('Error', 'Please enter a valid amount');
      return;
    }

    setLoading(true);
    try {
      const expenseId = generateId();

      // Create expense
      const expense: Expense = {
        id: expenseId,
        group_id: group.id,
        title: title.trim(),
        total_amount: expenseAmount,
        due_date: new Date().toISOString(),
        created_by: paidBy,
        created_at: new Date().toISOString(),
      };

      // Calculate equal splits
      const splitAmounts = calculateEqualSplits(
        expenseAmount,
        members.map(m => m.id)
      );

      // Add expense
      await addExpense(expense);

      // Add splits
      for (const memberId in splitAmounts) {
        const split: Split = {
          id: generateId(),
          expense_id: expenseId,
          user_id: memberId,
          share_amount: splitAmounts[memberId],
          paid_amount: memberId === paidBy ? expenseAmount : 0,
          status: memberId === paidBy ? 'paid' : 'owed',
        };
        await addSplit(split);
      }

      Alert.alert('Success', 'Expense added!');
      setTitle('');
      setAmount('');
    } catch (error) {
      Alert.alert('Error', 'Failed to add expense. Please try again.');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  if (!group) {
    return (
      <View style={styles.container}>
        <Text style={{ textAlign: 'center', padding: 20 }}>No group selected</Text>
      </View>
    );
  }

  const expenseAmount = parseFloat(amount) || 0;
  const perPersonShare = members.length > 0 ? expenseAmount / members.length : 0;
  const currencySymbol = CURRENCY_SYMBOLS[group.currency] || group.currency;
  const paidByMember = paidBy === currentUser?.id 
    ? currentUser 
    : members.find(m => m.id === paidBy);

  return (
    <ScrollView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Add Expense</Text>
      </View>

      <ScrollView style={{ padding: 20 }} scrollEnabled={false}>
        {/* Form */}
        <View style={styles.formGroup}>
          <View>
            <Text style={styles.label}>Expense Title</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Rent, Groceries, Utilities"
              value={title}
              onChangeText={setTitle}
              editable={!loading}
            />
          </View>

          <View>
            <Text style={styles.label}>Amount ({group.currency})</Text>
            <View style={styles.currencyInput}>
              <Text style={styles.currencySymbol}>{currencySymbol}</Text>
              <TextInput
                style={styles.currencyField}
                placeholder="0.00"
                value={amount}
                onChangeText={setAmount}
                keyboardType="decimal-pad"
                editable={!loading}
              />
            </View>
          </View>

          <View>
            <Text style={styles.label}>Paid By</Text>
            <TouchableOpacity
              style={styles.selectButton}
              onPress={() => setShowMemberPicker(true)}
              disabled={loading}
            >
              <Text style={styles.selectButtonText}>
                {paidByMember?.name || 'Select a member'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Split Preview */}
        {expenseAmount > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Split Preview</Text>
            <Text style={styles.splitInfo}>
              Total: {currencySymbol}{expenseAmount.toFixed(2)}{'\n'}
              Members: {members.length}{'\n'}
              Per person: {currencySymbol}{perPersonShare.toFixed(2)}{'\n\n'}
              Everyone will owe {perPersonShare.toFixed(2)} {group.currency}
            </Text>
          </View>
        )}

        {/* Add Button */}
        <TouchableOpacity
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={handleAddExpense}
          disabled={loading}
        >
          <Text style={styles.buttonText}>{loading ? 'Adding...' : 'Add Expense'}</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Member Picker Modal */}
      <Modal
        visible={showMemberPicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowMemberPicker(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select who paid</Text>
            </View>
            <FlatList
              data={payerslist}
              keyExtractor={item => item.id}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.modalItem,
                    paidBy === item.id && styles.modalItemSelected,
                  ]}
                  onPress={() => {
                    setPaidBy(item.id);
                    setShowMemberPicker(false);
                  }}
                >
                  <Text style={styles.modalItemText}>{item.name}</Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}
