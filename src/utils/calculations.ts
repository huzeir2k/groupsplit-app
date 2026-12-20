import { Expense, Membership, SettlementDetail, Split, Transaction } from '../types';

/**
 * Money math is done in integer cents to avoid floating point drift.
 */
export function toCents(amount: number): number {
  return Math.round(amount * 100);
}

export function fromCents(cents: number): number {
  return cents / 100;
}

/**
 * Generate a unique 6-character alphanumeric invite code
 */
export function generateInviteCode(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export interface SplitResult {
  splits: Record<string, number>;
  error?: string;
}

/**
 * Split an amount equally. Leftover cents go to the first members so the
 * shares always add up to exactly the total.
 */
export function calculateEqualSplits(
  expenseAmount: number,
  memberIds: string[]
): Record<string, number> {
  const splits: Record<string, number> = {};
  if (memberIds.length === 0) return splits;

  const totalCents = toCents(expenseAmount);
  const base = Math.floor(totalCents / memberIds.length);
  let remainder = totalCents - base * memberIds.length;

  memberIds.forEach(memberId => {
    const extra = remainder > 0 ? 1 : 0;
    remainder -= extra;
    splits[memberId] = fromCents(base + extra);
  });

  return splits;
}

/**
 * Validate exact per-member amounts against the expense total.
 */
export function calculateExactSplits(
  expenseAmount: number,
  amounts: Record<string, number>
): SplitResult {
  const splits: Record<string, number> = {};
  let sumCents = 0;

  for (const [memberId, amount] of Object.entries(amounts)) {
    if (isNaN(amount) || amount < 0) {
      return { splits: {}, error: 'Amounts must be zero or more' };
    }
    const cents = toCents(amount);
    sumCents += cents;
    splits[memberId] = fromCents(cents);
  }

  const diff = toCents(expenseAmount) - sumCents;
  if (diff !== 0) {
    const label = diff > 0 ? 'left to assign' : 'over the total';
    return { splits, error: `${fromCents(Math.abs(diff)).toFixed(2)} ${label}` };
  }
  return { splits };
}

/**
 * Convert per-member percentages into amounts. Percentages must add up to 100.
 * Rounding leftovers go to the first members so the shares add up to the total.
 */
export function calculatePercentSplits(
  expenseAmount: number,
  percents: Record<string, number>
): SplitResult {
  const entries = Object.entries(percents);
  // Work in hundredths of a percent to compare exactly
  let sumBasis = 0;
  for (const [, pct] of entries) {
    if (isNaN(pct) || pct < 0) {
      return { splits: {}, error: 'Percentages must be zero or more' };
    }
    sumBasis += Math.round(pct * 100);
  }

  if (sumBasis !== 10000) {
    const diff = (10000 - sumBasis) / 100;
    const label = diff > 0 ? 'left to assign' : 'over 100%';
    return { splits: {}, error: `${Math.abs(diff)}% ${label}` };
  }

  const totalCents = toCents(expenseAmount);
  const centsById: Record<string, number> = {};
  let assigned = 0;
  for (const [memberId, pct] of entries) {
    const cents = Math.floor((totalCents * Math.round(pct * 100)) / 10000);
    centsById[memberId] = cents;
    assigned += cents;
  }

  let remainder = totalCents - assigned;
  for (const [memberId, pct] of entries) {
    if (remainder <= 0) break;
    if (pct > 0) {
      centsById[memberId] += 1;
      remainder -= 1;
    }
  }

  const splits: Record<string, number> = {};
  for (const [memberId, cents] of Object.entries(centsById)) {
    splits[memberId] = fromCents(cents);
  }
  return { splits };
}

/**
 * Net balance per member: positive = they are owed money, negative = they owe.
 */
export function calculateBalances(
  expenses: Expense[],
  splits: Split[],
  transactions: Transaction[],
  memberIds: string[]
): Record<string, number> {
  const cents: Record<string, number> = {};
  memberIds.forEach(id => {
    cents[id] = 0;
  });

  const add = (id: string, amount: number) => {
    cents[id] = (cents[id] ?? 0) + amount;
  };

  const expenseIds = new Set(expenses.map(e => e.id));

  expenses.forEach(expense => add(expense.paid_by, toCents(expense.total_amount)));

  splits.forEach(split => {
    if (expenseIds.has(split.expense_id)) {
      add(split.user_id, -toCents(split.share_amount));
    }
  });

  transactions.forEach(tx => {
    add(tx.user_id, toCents(tx.amount));
    add(tx.to_user_id, -toCents(tx.amount));
  });

  const balances: Record<string, number> = {};
  for (const [id, value] of Object.entries(cents)) {
    balances[id] = fromCents(value);
  }
  return balances;
}

/**
 * Work out who should pay whom to settle all balances (greedy matching).
 */
export function calculateSettlements(
  balances: Record<string, number>
): SettlementDetail[] {
  const debtors = Object.entries(balances)
    .map(([id, amount]) => ({ id, cents: toCents(amount) }))
    .filter(b => b.cents < 0)
    .sort((a, b) => a.cents - b.cents);

  const creditors = Object.entries(balances)
    .map(([id, amount]) => ({ id, cents: toCents(amount) }))
    .filter(b => b.cents > 0)
    .sort((a, b) => b.cents - a.cents);

  const settlements: SettlementDetail[] = [];
  let debtorIdx = 0;
  let creditorIdx = 0;

  while (debtorIdx < debtors.length && creditorIdx < creditors.length) {
    const debtor = debtors[debtorIdx];
    const creditor = creditors[creditorIdx];
    const settle = Math.min(-debtor.cents, creditor.cents);

    settlements.push({
      from_user_id: debtor.id,
      to_user_id: creditor.id,
      amount: fromCents(settle),
    });

    debtor.cents += settle;
    creditor.cents -= settle;

    if (debtor.cents === 0) debtorIdx++;
    if (creditor.cents === 0) creditorIdx++;
  }

  return settlements;
}

/**
 * Get group expenses for a specific group, newest first
 */
export function getGroupExpenses(
  allExpenses: Record<string, Expense>,
  groupId: string
): Expense[] {
  return Object.values(allExpenses)
    .filter(expense => expense.group_id === groupId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/**
 * Get group member user IDs for a specific group
 */
export function getGroupMembers(
  allMemberships: Record<string, Membership>,
  groupId: string
): string[] {
  return Object.values(allMemberships)
    .filter(m => m.group_id === groupId)
    .sort((a, b) => a.joined_at.localeCompare(b.joined_at))
    .map(m => m.user_id);
}

/**
 * Format currency amount
 */
export function formatCurrency(
  amount: number,
  currency: string = 'USD'
): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
  }).format(amount);
}

/**
 * Format date to readable string
 */
export function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Generate a UUID v4
 */
export function generateId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
