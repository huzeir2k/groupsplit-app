import { Expense } from '../../types';
import { applyChange, Change, GroupSnapshot, OutboxItem, SavedData } from '../../utils/changes';
import type { Reply } from '../supabase';
import { syncOnce } from '../sync';

const at = '2026-01-01T00:00:00.000Z';
const me = { id: 'me', name: 'Alex', email: 'alex@example.com', created_at: at };
const group = { id: 'g', name: 'Flat', currency: 'USD', owner_id: 'me', created_at: at, shared: true };
const membership = { id: 'm', user_id: 'me', group_id: 'g', role: 'owner' as const, joined_at: at, is_me: true };
const expense = (id: string, total = 10): Expense => ({
  id, group_id: 'g', title: id, total_amount: total, spent_on: '2026-01-01', paid_by: 'me',
  split_type: 'equal', created_by: 'me', created_at: at,
});
const snapshot = (expenses: Expense[]): GroupSnapshot => ({
  group, users: [{ id: 'me', name: 'Alex', created_at: at }], memberships: [membership], expenses, splits: [], transactions: [],
});
const item = (id: string, change: OutboxItem['change'], groupId = 'g'): OutboxItem => ({ id, groupId, change });
const upload = item('up', { put: { groups: [group], memberships: [membership] } });

const base = (overrides: Partial<SavedData> = {}): SavedData => ({
  currentUser: me, currentGroupId: 'g', account: { id: 'acc', email: 'a@b.c' }, outbox: [],
  users: { me }, groups: { g: group }, memberships: { m: membership }, expenses: {}, splits: {}, transactions: {},
  ...overrides,
});
const fromServer = (groups: GroupSnapshot[], accountId = 'acc'): Change => ({ snapshots: { accountId, groups } });

describe('snapshots', () => {
  it('keep unsent edits on top of the server copy', () => {
    const outbox = [item('1', { put: { expenses: [expense('new')] } }), item('2', { remove: { expenses: ['old'] } })];
    const after = applyChange(base({ outbox }), fromServer([snapshot([expense('old'), expense('other')])]));
    expect(Object.keys(after.expenses).sort()).toEqual(['new', 'other']);
  });

  it('keep a group that is still waiting to be uploaded', () => {
    const after = applyChange(base({ outbox: [upload] }), fromServer([]));
    expect(after.groups.g).toBeDefined();
    expect(after.outbox).toHaveLength(1);
  });

  it('remove a shared group that is gone, and its unsent edits, but never a local group', () => {
    const local = { ...group, id: 'l', shared: undefined };
    const after = applyChange(
      base({
        groups: { g: group, l: local },
        memberships: { m: membership, l: { ...membership, id: 'l', group_id: 'l' } },
        outbox: [item('1', { put: { groups: [{ ...group, name: 'Renamed' }] } })],
      }),
      fromServer([])
    );
    expect(Object.keys(after.groups)).toEqual(['l']);
    expect(after.outbox).toEqual([]);
    expect(after.currentGroupId).toBe('l');
  });

  it('are ignored once signed out or signed in as someone else', () => {
    expect(applyChange(base({ account: null, groups: {} }), fromServer([snapshot([])])).groups).toEqual({});
    expect(applyChange(base({ groups: {} }), fromServer([snapshot([])], 'other')).groups).toEqual({});
  });

  it('change nothing when the server has nothing new', () => {
    const first = applyChange(base(), fromServer([snapshot([expense('a')])]));
    const second = applyChange(first, fromServer([snapshot([expense('a')])]));
    expect(second.expenses).toBe(first.expenses);
    expect(second.groups).toBe(first.groups);
  });
});

it('signing out keeps a group that was never uploaded, as a local one', () => {
  const after = applyChange(base({ outbox: [upload] }), { account: null });
  expect(after.groups.g.shared).toBeUndefined();
  expect(after.outbox).toEqual([]);
  expect(applyChange(base(), { account: null }).groups).toEqual({});
});

it('queues edits for shared groups only', () => {
  const queue = [item('1', { put: { expenses: [expense('a')] } })];
  expect(applyChange(base(), { queue }).outbox).toHaveLength(1);
  expect(applyChange(base({ groups: { g: { ...group, shared: undefined } } }), { queue }).outbox).toEqual([]);
});

describe('syncOnce', () => {
  function setup(outbox: OutboxItem[], replies: Record<string, Reply<unknown>>) {
    let data = base({ outbox });
    const sent: string[] = [];
    const run = () =>
      syncOnce({
        accountId: 'acc',
        read: async () => data,
        apply: async change => {
          data = applyChange(data, change);
        },
        call: async <T>(name: string, args?: Record<string, unknown>) => {
          if (name === 'get_my_groups') return { kind: 'ok', data: [snapshot([])] } as Reply<T>;
          const id = args?.p_change_id as string;
          sent.push(id);
          return (replies[id] ?? { kind: 'ok', data: null }) as Reply<T>;
        },
      });
    return { run, sent, outbox: () => data.outbox };
  }
  const edit = (id: string) => item(id, { put: { expenses: [expense(id)] } });

  it('sends in order and empties the outbox', async () => {
    const t = setup([edit('1'), edit('2')], {});
    expect(await t.run()).toBe('synced');
    expect(t.sent).toEqual(['1', '2']);
    expect(t.outbox()).toEqual([]);
  });

  it('stops at the first unreachable reply and keeps the rest in order', async () => {
    const t = setup([edit('1'), edit('2'), edit('3')], { '2': { kind: 'unreachable' } });
    expect(await t.run()).toBe('unreachable');
    expect(t.sent).toEqual(['1', '2']);
    expect(t.outbox().map(i => i.id)).toEqual(['2', '3']);
  });

  it('keeps a refused change with its reason, sends the rest, and does not resend it', async () => {
    const t = setup([edit('1'), edit('2')], { '1': { kind: 'refused', message: 'No' } });
    expect(await t.run()).toBe('synced');
    expect(t.outbox()).toMatchObject([{ id: '1', error: 'No' }]);
    await t.run();
    expect(t.sent).toEqual(['1', '2']);
  });
});
