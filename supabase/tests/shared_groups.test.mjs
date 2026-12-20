import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { createAccount, createDb, queryAs, rpc } from './db.mjs';

const at = '2026-01-01T00:00:00.000Z';
let db, alex, bo, eve, n;

const expense = (id, total, extra = {}) => ({
  id, group_id: 'g', title: id, total_amount: total, spent_on: '2026-03-05', paid_by: 'alex',
  split_type: 'equal', created_by: 'alex', created_at: at, ...extra,
});
const splits = (id, shares) =>
  Object.entries(shares).map(([user_id, share_amount]) => ({ expense_id: id, user_id, share_amount }));
const change = (who, c, id = `c${++n}`) =>
  rpc(db, who, 'apply_change', { p_change_id: id, p_group_id: 'g', p_change: c });
const groupFor = async who => (await rpc(db, who, 'get_my_groups'))[0];
const invite = async () => (await rpc(db, alex, 'create_invite', { p_group_id: 'g' })).code;

const people = ['alex', 'sam', 'jo'];
const wholeGroup = {
  put: {
    groups: [{ id: 'g', name: 'Flat', currency: 'USD', owner_id: 'alex', created_at: at }],
    users: people.map(id => ({ id, name: id })),
    memberships: people.map(id => ({ id: `m-${id}`, user_id: id, group_id: 'g', role: 'member', joined_at: at })),
    expenses: [expense('rent', 90)],
    splits: splits('rent', { alex: 30, sam: 30, jo: 30 }),
    transactions: [{ id: 'p1', group_id: 'g', user_id: 'sam', to_user_id: 'alex', amount: 5, method: 'cash', created_at: at }],
  },
};

beforeEach(async () => {
  n = 0;
  db = await createDb();
  [alex, bo, eve] = await Promise.all(['alex', 'bo', 'eve'].map(x => createAccount(db, `${x}@example.com`)));
  await change(alex, wholeGroup);
});

test('sharing uploads the whole group and links the owner', async () => {
  const g = await groupFor(alex);
  assert.deepEqual([g.users.length, g.expenses.length, g.splits.length, g.transactions.length], [3, 1, 3, 1]);
  assert.equal(g.memberships.find(m => m.is_me).user_id, 'alex');
  assert.equal(g.expenses[0].spent_on, '2026-03-05');
  assert.equal(g.expenses[0].created_at, at);
});

test('outsiders can neither read nor change a group', async () => {
  assert.deepEqual(await rpc(db, eve, 'get_my_groups'), []);
  assert.deepEqual(await queryAs(db, eve, 'select * from public.groups'), []);
  await assert.rejects(change(eve, { remove: { expenses: ['rent'] } }), /no longer have access/);
  await assert.rejects(change(eve, wholeGroup), /no longer have access/);
  for (const name of ['delete_group', 'leave_group', 'create_invite', 'revoke_invite']) {
    await assert.rejects(rpc(db, eve, name, { p_group_id: 'g' }), /no longer have access/);
  }
  await assert.rejects(rpc(db, eve, 'remove_access', { p_group_id: 'g', p_user_id: 'sam' }), /no longer have access/);
});

test('tables and internal functions are closed, even to members', async () => {
  for (const table of ['members', 'expenses', 'splits', 'payments', 'invites', 'applied_changes', 'failed_invite_attempts']) {
    await assert.rejects(queryAs(db, alex, `select * from public.${table}`), /permission denied/);
  }
  await assert.rejects(queryAs(db, alex, "update public.groups set name = 'x'"), /permission denied/);
  await assert.rejects(queryAs(db, alex, "select public.check_invite('x')"), /permission denied/);
  await assert.rejects(queryAs(db, alex, "select public.member_balance('g', 'sam')"), /permission denied/);
  await assert.rejects(rpc(db, null, 'get_my_groups'), /permission denied/);
  await assert.rejects(rpc(db, null, 'preview_invite', { p_code: 'x' }), /permission denied/);
});

test('joining as an existing person keeps their history', async () => {
  const code = await invite();
  assert.match(code, /^[A-HJ-NP-Z2-9]{8}$/);
  const preview = await rpc(db, bo, 'preview_invite', { p_code: code.toLowerCase() });
  assert.deepEqual([preview.name, preview.members.map(m => m.user_id).sort()], ['Flat', ['jo', 'sam']]);
  assert.deepEqual(await rpc(db, bo, 'join_group', { p_code: code, p_user_id: 'sam' }), { group_id: 'g' });
  assert.equal((await groupFor(bo)).memberships.find(m => m.is_me).user_id, 'sam');
  const taken = await rpc(db, eve, 'join_group', { p_code: code, p_user_id: 'sam' });
  assert.match(taken.error, /already joined/);
  const owner = await rpc(db, eve, 'join_group', { p_code: code, p_user_id: 'alex' });
  assert.match(owner.error, /already joined/);
});

test('joining as someone new adds them', async () => {
  await rpc(db, bo, 'join_group', { p_code: await invite(), p_name: 'Bo' });
  assert.equal((await groupFor(alex)).users.length, 4);
});

test('expired, revoked and replaced codes fail, and guessing is limited', async () => {
  const first = await invite();
  const second = await invite();
  assert.match((await rpc(db, bo, 'preview_invite', { p_code: first })).error, /wrong or has expired/);
  await db.query("update public.invites set expires_at = now() - interval '1 second' where code = $1", [second]);
  assert.match((await rpc(db, bo, 'join_group', { p_code: second, p_name: 'Bo' })).error, /wrong or has expired/);
  const third = await invite();
  await rpc(db, alex, 'revoke_invite', { p_group_id: 'g' });
  assert.match((await rpc(db, bo, 'preview_invite', { p_code: third })).error, /wrong or has expired/);
  const good = await invite();
  for (let i = 0; i < 10; i++) await rpc(db, eve, 'preview_invite', { p_code: `NOPE${i}` });
  assert.match((await rpc(db, eve, 'preview_invite', { p_code: good })).error, /Too many tries/);
  assert.equal((await rpc(db, bo, 'preview_invite', { p_code: good })).name, 'Flat');
});

test('the last edit wins, and a delete beats a later edit', async () => {
  await rpc(db, bo, 'join_group', { p_code: await invite(), p_user_id: 'sam' });
  await change(alex, { put: { expenses: [expense('rent', 60)], splits: splits('rent', { alex: 30, sam: 30 }) } });
  await change(bo, { put: { expenses: [expense('rent', 40)], splits: splits('rent', { sam: 40 }) } });
  let g = await groupFor(alex);
  assert.equal(g.expenses[0].total_amount, 40);
  assert.deepEqual(g.splits.map(s => [s.user_id, s.share_amount]), [['sam', 40]]);
  await change(alex, { remove: { expenses: ['rent'] } });
  await change(bo, { put: { expenses: [expense('rent', 10)], splits: splits('rent', { sam: 10 }) } });
  g = await groupFor(bo);
  assert.deepEqual([g.expenses, g.splits], [[], []]);
});

test('a repeated change applies once, and an undone payment stays undone', async () => {
  const edit = total => ({ put: { expenses: [expense('rent', total)], splits: splits('rent', { alex: total }) } });
  await change(alex, edit(50), 'same');
  await change(alex, edit(70));
  await change(alex, edit(50), 'same');
  assert.equal((await groupFor(alex)).expenses[0].total_amount, 70);
  await change(alex, { remove: { transactions: ['p1'] } });
  await change(alex, { put: { transactions: wholeGroup.put.transactions } });
  assert.deepEqual((await groupFor(alex)).transactions, []);
});

test('bad changes are refused and leave nothing behind', async () => {
  await assert.rejects(change(alex, { put: { expenses: [expense('x', 10)], splits: splits('x', { alex: 9 }) } }), /don't add up/);
  await assert.rejects(change(alex, { put: { expenses: [expense('x', 10)] } }), /don't add up/);
  await assert.rejects(change(alex, { put: { expenses: [expense('x', 10)], splits: splits('x', { ghost: 10 }) } }), /no longer in the group/);
  await assert.rejects(change(alex, { remove: { memberships: ['m-sam'] } }), /part of an expense/);
  assert.equal((await groupFor(alex)).expenses.length, 1);
});

test("an ID from another group can't be used to overwrite it", async () => {
  const mine = JSON.parse(JSON.stringify(wholeGroup).replaceAll('"g"', '"g2"').replaceAll('"m-', '"n-'));
  await assert.rejects(
    rpc(db, eve, 'apply_change', { p_change_id: 'z', p_group_id: 'g2', p_change: mine }),
    /another group/
  );
  mine.put.expenses = []; mine.put.splits = [];
  mine.put.transactions[0].amount = 999;
  await rpc(db, eve, 'apply_change', { p_change_id: 'z2', p_group_id: 'g2', p_change: mine });
  assert.equal((await groupFor(alex)).transactions[0].amount, 5);
});

test('leaving needs a zero balance; only the owner deletes or removes access', async () => {
  await rpc(db, bo, 'join_group', { p_code: await invite(), p_user_id: 'sam' });
  await assert.rejects(rpc(db, bo, 'leave_group', { p_group_id: 'g' }), /Settle your balance/);
  await assert.rejects(rpc(db, bo, 'delete_group', { p_group_id: 'g' }), /Only the owner/);
  await assert.rejects(rpc(db, bo, 'remove_access', { p_group_id: 'g', p_user_id: 'jo' }), /Only the owner/);
  await assert.rejects(rpc(db, alex, 'leave_group', { p_group_id: 'g' }), /can't leave/);
  await change(bo, { put: { transactions: [{ id: 'p2', group_id: 'g', user_id: 'sam', to_user_id: 'alex', amount: 25, method: 'cash', created_at: at }] } });
  await rpc(db, bo, 'leave_group', { p_group_id: 'g' });
  assert.deepEqual(await rpc(db, bo, 'get_my_groups'), []);
  assert.equal((await groupFor(alex)).users.length, 3);
  const code = await invite();
  await rpc(db, eve, 'join_group', { p_code: code, p_user_id: 'jo' });
  await rpc(db, alex, 'remove_access', { p_group_id: 'g', p_user_id: 'jo' });
  assert.deepEqual(await rpc(db, eve, 'get_my_groups'), []);
  assert.match((await rpc(db, eve, 'join_group', { p_code: code, p_user_id: 'jo' })).error, /wrong or has expired/);
  await rpc(db, alex, 'delete_group', { p_group_id: 'g' });
  assert.deepEqual(await rpc(db, alex, 'get_my_groups'), []);
});

test('people can rename themselves and unjoined people, not each other', async () => {
  await rpc(db, bo, 'join_group', { p_code: await invite(), p_user_id: 'sam' });
  await change(bo, { put: { users: [{ id: 'sam', name: 'Bo' }, { id: 'alex', name: 'Hacked' }] } });
  const names = (await groupFor(alex)).users.map(u => u.name).sort();
  assert.deepEqual(names, ['Bo', 'alex', 'jo']);
});
