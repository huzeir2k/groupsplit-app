import { applyChange, SavedData } from '../changes';

it('deleteGroup removes everything in the group and nothing else', () => {
  const at = '2026-01-01T00:00:00.000Z';
  const data = {
    currentUser: { id: 'me' },
    currentGroupId: 'g1',
    account: null,
    outbox: [],
    users: { me: { id: 'me' }, sam: { id: 'sam', is_offline: true }, jo: { id: 'jo', is_offline: true } },
    groups: { g1: { id: 'g1' }, g2: { id: 'g2' } },
    memberships: {
      a: { id: 'a', group_id: 'g1', user_id: 'me' }, b: { id: 'b', group_id: 'g1', user_id: 'sam' },
      c: { id: 'c', group_id: 'g2', user_id: 'me' }, d: { id: 'd', group_id: 'g2', user_id: 'jo' },
    },
    expenses: { e1: { id: 'e1', group_id: 'g1' }, e2: { id: 'e2', group_id: 'g2' } },
    splits: { s1: { id: 's1', expense_id: 'e1' }, s2: { id: 's2', expense_id: 'e2' } },
    transactions: { t1: { id: 't1', group_id: 'g1', created_at: at }, t2: { id: 't2', group_id: 'g2', created_at: at } },
  } as unknown as SavedData;
  const after = applyChange(data, { deleteGroup: 'g1', currentGroupId: 'g2' });
  expect({
    current: after.currentGroupId, users: Object.keys(after.users), groups: Object.keys(after.groups),
    memberships: Object.keys(after.memberships), expenses: Object.keys(after.expenses),
    splits: Object.keys(after.splits), transactions: Object.keys(after.transactions),
  }).toEqual({
    current: 'g2', users: ['me', 'jo'], groups: ['g2'], memberships: ['c', 'd'],
    expenses: ['e2'], splits: ['s2'], transactions: ['t2'],
  });
});
