import { Expense, Split, Transaction } from '../../types';
import {
  calculateBalances,
  calculateEqualSplits,
  calculateExactSplits,
  calculatePercentSplits,
  calculateSettlements,
  generateId,
  toCents,
} from '../calculations';

const sumCents = (values: Record<string, number>) =>
  Object.values(values).reduce((sum, v) => sum + toCents(v), 0);

function makeExpense(id: string, paidBy: string, amount: number): Expense {
  return {
    id,
    group_id: 'g1',
    title: id,
    total_amount: amount,
    due_date: '2026-01-01T00:00:00.000Z',
    spent_on: '2026-01-01',
    paid_by: paidBy,
    split_type: 'equal',
    created_by: paidBy,
    created_at: '2026-01-01T00:00:00.000Z',
  };
}

function makeSplits(expenseId: string, shares: Record<string, number>): Split[] {
  return Object.entries(shares).map(([userId, share]) => ({
    id: `${expenseId}-${userId}`,
    expense_id: expenseId,
    user_id: userId,
    share_amount: share,
  }));
}

function makePayment(from: string, to: string, amount: number): Transaction {
  return {
    id: `${from}-${to}-${amount}`,
    group_id: 'g1',
    user_id: from,
    to_user_id: to,
    amount,
    method: 'cash',
    created_at: '2026-01-02T00:00:00.000Z',
  };
}

describe('calculateEqualSplits', () => {
  it('gives remainder cents to the first members', () => {
    const splits = calculateEqualSplits(100, ['a', 'b', 'c']);
    expect(splits).toEqual({ a: 33.34, b: 33.33, c: 33.33 });
    expect(sumCents(splits)).toBe(10000);
  });

  it('always adds up to the total', () => {
    for (const amount of [0.01, 0.1, 1, 7.77, 19.99, 1234.56]) {
      for (const count of [1, 2, 3, 4, 6, 7]) {
        const ids = Array.from({ length: count }, (_, i) => `m${i}`);
        expect(sumCents(calculateEqualSplits(amount, ids))).toBe(toCents(amount));
      }
    }
  });

  it('splits yen into whole yen', () => {
    expect(calculateEqualSplits(100, ['a', 'b', 'c'], 0)).toEqual({ a: 34, b: 33, c: 33 });
  });

  it('returns nothing when there are no members', () => {
    expect(calculateEqualSplits(10, [])).toEqual({});
  });
});

describe('calculateExactSplits', () => {
  it('accepts amounts that match the total', () => {
    const result = calculateExactSplits(50, { a: 20, b: 30 });
    expect(result.error).toBeUndefined();
    expect(result.splits).toEqual({ a: 20, b: 30 });
  });

  it('reports money left to assign', () => {
    expect(calculateExactSplits(50, { a: 20, b: 20 }).error).toBe('10.00 left to assign');
  });

  it('reports going over the total', () => {
    expect(calculateExactSplits(50, { a: 40, b: 20 }).error).toBe('10.00 over the total');
  });

  it('rejects negative amounts', () => {
    expect(calculateExactSplits(50, { a: 60, b: -10 }).error).toBeDefined();
  });
});

describe('calculatePercentSplits', () => {
  it('converts percentages into amounts', () => {
    const result = calculatePercentSplits(200, { a: 25, b: 75 });
    expect(result.error).toBeUndefined();
    expect(result.splits).toEqual({ a: 50, b: 150 });
  });

  it('keeps the total exact when percentages do not divide evenly', () => {
    const result = calculatePercentSplits(10, { a: 33.33, b: 33.33, c: 33.34 });
    expect(result.error).toBeUndefined();
    expect(sumCents(result.splits)).toBe(1000);
  });

  it('requires percentages to add up to 100', () => {
    expect(calculatePercentSplits(10, { a: 50, b: 40 }).error).toBe('10% left to assign');
    expect(calculatePercentSplits(10, { a: 60, b: 50 }).error).toBe('10% over 100%');
  });
});

describe('calculateBalances', () => {
  it('credits the payer and debits each share', () => {
    const expense = makeExpense('e1', 'a', 100);
    const splits = makeSplits('e1', calculateEqualSplits(100, ['a', 'b', 'c']));
    const balances = calculateBalances([expense], splits, [], ['a', 'b', 'c']);
    expect(balances).toEqual({ a: 66.66, b: -33.33, c: -33.33 });
    expect(sumCents(balances)).toBe(0);
  });

  it('ignores splits that belong to other groups or deleted expenses', () => {
    const expense = makeExpense('e1', 'a', 10);
    const splits = [
      ...makeSplits('e1', { a: 5, b: 5 }),
      ...makeSplits('other', { a: 100, b: 100 }),
    ];
    expect(calculateBalances([expense], splits, [], ['a', 'b'])).toEqual({ a: 5, b: -5 });
  });

  it('a payment moves money from the debtor to the creditor', () => {
    const expense = makeExpense('e1', 'a', 20);
    const splits = makeSplits('e1', { a: 10, b: 10 });
    const balances = calculateBalances([expense], splits, [makePayment('b', 'a', 10)], ['a', 'b']);
    expect(balances).toEqual({ a: 0, b: 0 });
  });
});

describe('calculateSettlements', () => {
  it('settles two members', () => {
    expect(calculateSettlements({ a: 15, b: -15 })).toEqual([
      { from_user_id: 'b', to_user_id: 'a', amount: 15 },
    ]);
  });

  it('settles three members with cents', () => {
    const settlements = calculateSettlements({ a: 66.66, b: -33.33, c: -33.33 });
    expect(settlements).toHaveLength(2);
    expect(settlements.every(s => s.to_user_id === 'a')).toBe(true);
    expect(settlements.reduce((sum, s) => sum + toCents(s.amount), 0)).toBe(6666);
  });

  it('settles four members and zeroes every balance', () => {
    const balances = { a: 40, b: 10, c: -20, d: -30 };
    const settlements = calculateSettlements(balances);
    const after: Record<string, number> = { ...balances };
    settlements.forEach(s => {
      after[s.from_user_id] += s.amount;
      after[s.to_user_id] -= s.amount;
    });
    Object.values(after).forEach(v => expect(toCents(v)).toBe(0));
    expect(settlements.length).toBeLessThanOrEqual(3);
  });

  it('returns nothing when everyone is settled', () => {
    expect(calculateSettlements({ a: 0, b: 0 })).toEqual([]);
  });

  it('end to end: recording every suggested payment zeroes all balances', () => {
    const ids = ['a', 'b', 'c', 'd'];
    const expenses = [makeExpense('e1', 'a', 100), makeExpense('e2', 'b', 45.5)];
    const splits = [
      ...makeSplits('e1', calculateEqualSplits(100, ids)),
      ...makeSplits('e2', calculateEqualSplits(45.5, ['b', 'c', 'd'])),
    ];
    const before = calculateBalances(expenses, splits, [], ids);
    const payments = calculateSettlements(before).map(s =>
      makePayment(s.from_user_id, s.to_user_id, s.amount)
    );
    const after = calculateBalances(expenses, splits, payments, ids);
    Object.values(after).forEach(v => expect(v).toBe(0));
  });
});

describe('generateId', () => {
  it('produces unique UUID v4 strings', () => {
    const ids = new Set(Array.from({ length: 1000 }, generateId));
    expect(ids.size).toBe(1000);
    ids.forEach(id =>
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    );
  });
});
