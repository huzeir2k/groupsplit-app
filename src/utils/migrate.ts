import { Expense, Split, Transaction } from '../types';
import { calculateEqualSplits, getGroupMembers } from './calculations';
import { SavedData } from './changes';
import { getDecimals } from './currencies';
import { toDateOnly } from './dates';

/**
 * Round shares to whole units so they add up to exactly `total`.
 * Leftover units go to the shares that lost the most by rounding down.
 */
function roundShares(shares: number[], total: number): number[] {
  const rounded = shares.map(Math.floor);
  const order = shares
    .map((share, index) => ({ index, lost: share - Math.floor(share) }))
    .sort((a, b) => b.lost - a.lost || a.index - b.index);
  let left = total - rounded.reduce((sum, n) => sum + n, 0);
  for (let i = 0; left > 0 && order.length > 0; i++, left--) {
    rounded[order[i % order.length].index] += 1;
  }
  return rounded;
}

/**
 * Bring data saved by older versions up to date. Returns the same object when
 * there is nothing to do, so running it again is harmless.
 */
export function migrateData(data: SavedData): SavedData {
  let changed = false;
  const users = { ...data.users };
  const expenses: Record<string, Expense> = {};
  const splits: Record<string, Split> = { ...data.splits };
  const transactions: Record<string, Transaction> = {};

  // The first version never added the current user to the users collection
  if (data.currentUser && !users[data.currentUser.id]) {
    users[data.currentUser.id] = data.currentUser;
    changed = true;
  }

  const splitsByExpense: Record<string, Split[]> = {};
  Object.values(data.splits).forEach(split => {
    (splitsByExpense[split.expense_id] ??= []).push(split);
  });

  for (const [id, saved] of Object.entries(data.expenses)) {
    const decimals = getDecimals(data.groups[saved.group_id]?.currency);
    const expense: Expense = { ...saved };

    if (!saved.paid_by || !saved.split_type) {
      expense.paid_by = saved.paid_by ?? saved.created_by;
      expense.split_type = saved.split_type ?? 'equal';
      changed = true;
    }

    if (!saved.spent_on) {
      expense.spent_on = toDateOnly(new Date(saved.created_at));
      changed = true;
    }

    const wholeUnits = decimals === 0;
    if (wholeUnits && !Number.isInteger(saved.total_amount)) {
      expense.total_amount = Math.max(1, Math.round(saved.total_amount));
      changed = true;
    }

    const own = splitsByExpense[id] ?? [];
    if (own.length === 0) {
      // The first version saved expenses without recording who shared them
      const memberIds = getGroupMembers(data.memberships, saved.group_id);
      const shares = calculateEqualSplits(expense.total_amount, memberIds, decimals);
      Object.entries(shares).forEach(([userId, share]) => {
        const splitId = `${id}-${userId}`;
        splits[splitId] = { id: splitId, expense_id: id, user_id: userId, share_amount: share };
        changed = true;
      });
    } else if (
      wholeUnits &&
      (expense.total_amount !== saved.total_amount || own.some(s => !Number.isInteger(s.share_amount)))
    ) {
      const rounded = roundShares(own.map(s => s.share_amount), expense.total_amount);
      own.forEach((split, i) => {
        splits[split.id] = { ...split, share_amount: rounded[i] };
      });
      changed = true;
    }

    expenses[id] = expense;
  }

  for (const [id, saved] of Object.entries(data.transactions)) {
    const decimals = getDecimals(data.groups[saved.group_id]?.currency);
    if (decimals === 0 && !Number.isInteger(saved.amount)) {
      transactions[id] = { ...saved, amount: Math.round(saved.amount) };
      changed = true;
    } else {
      transactions[id] = saved;
    }
  }

  return changed ? { ...data, users, expenses, splits, transactions } : data;
}
