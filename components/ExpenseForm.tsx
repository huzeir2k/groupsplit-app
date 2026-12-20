import PickerModal from '@/components/PickerModal';
import { useCurrentUser } from '@/src/hooks';
import { colors, common } from '@/src/theme';
import { Expense, Group, Split, SplitType, User } from '@/src/types';
import {
  calculateEqualSplits,
  calculateExactSplits,
  calculatePercentSplits,
  generateId,
  SplitResult,
} from '@/src/utils/calculations';
import { getCurrencySymbol } from '@/src/utils/currencies';
import { showAlert } from '@/src/utils/alerts';
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

interface ExpenseFormProps {
  group: Group;
  members: User[];
  initialExpense?: Expense;
  initialSplits?: Split[];
  submitLabel: string;
  onSubmit: (expense: Expense, splits: Split[]) => Promise<void>;
}

const SPLIT_TYPES: { value: SplitType; label: string }[] = [
  { value: 'equal', label: 'Equal' },
  { value: 'exact', label: 'Exact' },
  { value: 'percent', label: '%' },
];

function parseAmount(text: string): number {
  return parseFloat(text.replace(',', '.'));
}

export default function ExpenseForm({
  group,
  members,
  initialExpense,
  initialSplits,
  submitLabel,
  onSubmit,
}: ExpenseFormProps) {
  const currentUser = useCurrentUser();
  const isEditing = !!initialExpense;

  const initialIncluded = () => {
    if (initialSplits && initialSplits.length > 0) {
      return new Set(initialSplits.map(s => s.user_id));
    }
    return new Set(members.map(m => m.id));
  };

  const initialValues = () => {
    const values: Record<string, string> = {};
    initialSplits?.forEach(s => {
      values[s.user_id] =
        initialExpense?.split_type === 'percent'
          ? String(s.percent ?? '')
          : String(s.share_amount);
    });
    return values;
  };

  const [title, setTitle] = useState(initialExpense?.title ?? '');
  const [amount, setAmount] = useState(initialExpense ? String(initialExpense.total_amount) : '');
  const [paidBy, setPaidBy] = useState(initialExpense?.paid_by ?? currentUser?.id ?? members[0]?.id ?? '');
  const [splitType, setSplitType] = useState<SplitType>(initialExpense?.split_type ?? 'equal');
  const [included, setIncluded] = useState<Set<string>>(initialIncluded);
  const [values, setValues] = useState<Record<string, string>>(initialValues);
  const [showPayerPicker, setShowPayerPicker] = useState(false);
  const [loading, setLoading] = useState(false);

  const symbol = getCurrencySymbol(group.currency);
  const expenseAmount = parseAmount(amount);
  const amountValid = !isNaN(expenseAmount) && expenseAmount > 0;
  const includedIds = members.filter(m => included.has(m.id)).map(m => m.id);
  const payer = members.find(m => m.id === paidBy);

  const result: SplitResult = useMemo(() => {
    if (!amountValid) return { splits: {}, error: 'Enter an amount' };
    if (includedIds.length === 0) return { splits: {}, error: 'Choose at least one person' };

    if (splitType === 'equal') {
      return { splits: calculateEqualSplits(expenseAmount, includedIds) };
    }
    const parsed: Record<string, number> = {};
    includedIds.forEach(id => {
      parsed[id] = values[id]?.trim() ? parseAmount(values[id]) : 0;
    });
    return splitType === 'exact'
      ? calculateExactSplits(expenseAmount, parsed)
      : calculatePercentSplits(expenseAmount, parsed);
    // includedIds is derived from `included` and `members`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [amountValid, expenseAmount, splitType, values, included, members]);

  const canSubmit = title.trim().length > 0 && amountValid && !!payer && !result.error && !loading;

  const toggleMember = (id: string) => {
    setIncluded(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSubmit = async () => {
    if (!canSubmit || !currentUser) return;

    setLoading(true);
    try {
      const now = new Date().toISOString();
      const expenseId = initialExpense?.id ?? generateId();
      const expense: Expense = {
        ...initialExpense,
        id: expenseId,
        group_id: group.id,
        title: title.trim(),
        total_amount: Math.round(expenseAmount * 100) / 100,
        due_date: initialExpense?.due_date ?? now,
        paid_by: paidBy,
        split_type: splitType,
        created_by: initialExpense?.created_by ?? currentUser.id,
        created_at: initialExpense?.created_at ?? now,
      };

      const splits: Split[] = Object.entries(result.splits).map(([userId, share]) => ({
        id: generateId(),
        expense_id: expenseId,
        user_id: userId,
        share_amount: share,
        ...(splitType === 'percent' ? { percent: parseAmount(values[userId] ?? '0') } : {}),
      }));

      await onSubmit(expense, splits);

      if (!isEditing) {
        setTitle('');
        setAmount('');
        setValues({});
        setSplitType('equal');
        setIncluded(new Set(members.map(m => m.id)));
      }
    } catch (error) {
      showAlert('Error', 'Failed to save expense. Please try again.');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.form}>
      <View>
        <Text style={common.label}>Expense Title</Text>
        <TextInput
          style={common.input}
          placeholder="e.g., Rent, Groceries, Utilities"
          placeholderTextColor={colors.textFaint}
          value={title}
          onChangeText={setTitle}
          editable={!loading}
        />
      </View>

      <View>
        <Text style={common.label}>Amount ({group.currency})</Text>
        <View style={styles.currencyInput}>
          <Text style={styles.currencySymbol}>{symbol}</Text>
          <TextInput
            style={styles.currencyField}
            placeholder="0.00"
            placeholderTextColor={colors.textFaint}
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            editable={!loading}
          />
        </View>
      </View>

      <View>
        <Text style={common.label}>Paid By</Text>
        <TouchableOpacity
          style={styles.selector}
          onPress={() => setShowPayerPicker(true)}
          disabled={loading}
        >
          <Text style={styles.selectorText}>
            {payer ? (payer.id === currentUser?.id ? `${payer.name} (you)` : payer.name) : 'Select a member'}
          </Text>
          <Text style={{ fontSize: 14, color: colors.textFaint }}>▼</Text>
        </TouchableOpacity>
      </View>

      <View>
        <Text style={common.label}>Split</Text>
        <View style={styles.segmented}>
          {SPLIT_TYPES.map(t => (
            <TouchableOpacity
              key={t.value}
              style={[styles.segment, splitType === t.value && styles.segmentActive]}
              onPress={() => setSplitType(t.value)}
              disabled={loading}
            >
              <Text style={[styles.segmentText, splitType === t.value && styles.segmentTextActive]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={common.card}>
        {members.map((member, index) => {
          const isIncluded = included.has(member.id);
          const share = result.splits[member.id];
          return (
            <View
              key={member.id}
              style={[common.row, index === members.length - 1 && common.rowLast]}
            >
              <TouchableOpacity
                style={styles.memberToggle}
                onPress={() => toggleMember(member.id)}
                disabled={loading}
              >
                <View style={[styles.checkbox, isIncluded && styles.checkboxChecked]}>
                  {isIncluded && <Text style={styles.checkmark}>✓</Text>}
                </View>
                <Text style={[common.rowTitle, !isIncluded && { color: colors.textFaint }]}>
                  {member.id === currentUser?.id ? `${member.name} (you)` : member.name}
                </Text>
              </TouchableOpacity>

              {isIncluded && splitType !== 'equal' ? (
                <View style={styles.valueInputWrap}>
                  {splitType === 'exact' && <Text style={styles.valueAffix}>{symbol}</Text>}
                  <TextInput
                    style={styles.valueInput}
                    placeholder="0"
                    placeholderTextColor={colors.textFaint}
                    value={values[member.id] ?? ''}
                    onChangeText={text => setValues(prev => ({ ...prev, [member.id]: text }))}
                    keyboardType="decimal-pad"
                    editable={!loading}
                  />
                  {splitType === 'percent' && <Text style={styles.valueAffix}>%</Text>}
                </View>
              ) : (
                <Text style={[common.rowValue, !isIncluded && { color: colors.textFaint }]}>
                  {isIncluded && share !== undefined ? `${symbol}${share.toFixed(2)}` : '—'}
                </Text>
              )}
            </View>
          );
        })}
        {result.error && amountValid ? (
          <Text style={styles.splitError}>{result.error}</Text>
        ) : null}
      </View>

      <TouchableOpacity
        style={[common.button, !canSubmit && common.buttonDisabled]}
        onPress={handleSubmit}
        disabled={!canSubmit}
      >
        <Text style={common.buttonText}>{loading ? 'Saving...' : submitLabel}</Text>
      </TouchableOpacity>

      <PickerModal<User>
        visible={showPayerPicker}
        title="Who paid?"
        items={members}
        keyOf={m => m.id}
        labelOf={m => (m.id === currentUser?.id ? `${m.name} (you)` : m.name)}
        selectedKey={paidBy}
        onSelect={m => setPaidBy(m.id)}
        onClose={() => setShowPayerPicker(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 16,
  },
  currencyInput: {
    ...StyleSheet.flatten(common.input),
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 0,
  },
  currencySymbol: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textMuted,
    marginRight: 6,
  },
  currencyField: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 16,
    color: colors.text,
  },
  selector: {
    ...StyleSheet.flatten(common.input),
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  selectorText: {
    fontSize: 16,
    color: colors.text,
  },
  segmented: {
    flexDirection: 'row',
    backgroundColor: '#f3f4f6',
    borderRadius: 8,
    padding: 4,
    gap: 4,
  },
  segment: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
  },
  segmentActive: {
    backgroundColor: colors.surface,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textMuted,
  },
  segmentTextActive: {
    color: colors.primary,
  },
  memberToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.inputBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  checkmark: {
    color: 'white',
    fontSize: 13,
    fontWeight: 'bold',
  },
  valueInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: 6,
    paddingHorizontal: 8,
    minWidth: 100,
  },
  valueAffix: {
    fontSize: 15,
    color: colors.textMuted,
  },
  valueInput: {
    flex: 1,
    paddingVertical: 6,
    paddingHorizontal: 4,
    fontSize: 15,
    textAlign: 'right',
    color: colors.text,
  },
  splitError: {
    marginTop: 8,
    fontSize: 14,
    color: colors.negative,
    textAlign: 'right',
  },
});
