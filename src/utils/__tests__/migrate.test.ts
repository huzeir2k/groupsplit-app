import { Expense } from '../../types';
import { calculateBalances } from '../calculations';
import { SavedData } from '../changes';
import { migrateData } from '../migrate';

const at = '2026-01-01T00:00:00.000Z';

function savedData(currency: string, overrides: Partial<SavedData> = {}): SavedData {
  const me = { id: 'me', name: 'Alex', created_at: at };
  const membership = (id: string) => ({
    id: `m-${id}`, user_id: id, group_id: 'g', role: 'member' as const, joined_at: at,
  });
  return {
    currentUser: me,
    currentGroupId: 'g',
    account: null,
    outbox: [],
    users: { me, sam: { ...me, id: 'sam' }, jo: { ...me, id: 'jo' } },
    groups: { g: { id: 'g', name: 'Flat', currency, owner_id: 'me', created_at: at } },
    memberships: { 'm-me': membership('me'), 'm-sam': membership('sam'), 'm-jo': membership('jo') },
    expenses: {},
    splits: {},
    transactions: {},
    ...overrides,
  };
}

const expense = (extra: Partial<Expense>) =>
  ({ id: 'e', group_id: 'g', title: 'Rent', total_amount: 100, due_date: at, created_by: 'me', created_at: at, ...extra }) as Expense;

const balanceSum = (data: SavedData, decimals: number) =>
  Object.values(
    calculateBalances(
      Object.values(data.expenses), Object.values(data.splits), Object.values(data.transactions),
      ['me', 'sam', 'jo'], decimals
    )
  ).reduce((sum, b) => sum + Math.round(b * 100), 0);

describe('migrateData', () => {
  it('divides old expenses without splits among the members', () => {
    const migrated = migrateData(savedData('USD', { expenses: { e: expense({}) } }));
    expect(Object.values(migrated.splits).map(s => s.share_amount)).toEqual([33.34, 33.33, 33.33]);
    expect(migrated.expenses.e).toMatchObject({ paid_by: 'me', split_type: 'equal' });
    expect(balanceSum(migrated, 2)).toBe(0);
    expect(migrateData(migrated)).toBe(migrated);
  });

  it('rounds yen and keeps shares equal to the total', () => {
    const split = (id: string, share: number) => ({ id, expense_id: 'e', user_id: id, share_amount: share });
    const migrated = migrateData(
      savedData('JPY', {
        expenses: { e: expense({ paid_by: 'me', split_type: 'equal' }) },
        splits: { me: split('me', 33.34), sam: split('sam', 33.33), jo: split('jo', 33.33) },
        transactions: {
          t: { id: 't', group_id: 'g', user_id: 'sam', to_user_id: 'me', amount: 33.33, method: 'cash', created_at: at },
        },
      })
    );
    expect(Object.values(migrated.splits).map(s => s.share_amount)).toEqual([34, 33, 33]);
    expect(migrated.transactions.t.amount).toBe(33);
    expect(balanceSum(migrated, 0)).toBe(0);
    expect(migrateData(migrated)).toBe(migrated);
  });

  it('adds a missing current user to the users collection', () => {
    expect(migrateData(savedData('USD', { users: {} })).users.me.name).toBe('Alex');
  });

  it('leaves up-to-date data alone', () => {
    const data = savedData('USD');
    expect(migrateData(data)).toBe(data);
  });
});
