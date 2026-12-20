import { Account, AppState, Expense, Group, Membership, Split, Transaction, User } from '../types';

export const COLLECTIONS = [
  'users',
  'groups',
  'memberships',
  'expenses',
  'splits',
  'transactions',
] as const;

export type CollectionName = (typeof COLLECTIONS)[number];
export type Collections = Pick<AppState, CollectionName>;
export type SavedData = Collections &
  Pick<AppState, 'currentUser' | 'currentGroupId' | 'account' | 'outbox'>;

/** An edit to collections. Also sent as is to the server, see apply_change(). */
export interface DataChange {
  /** Drop every existing split of these expenses before adding `put.splits` */
  clearSplitsOf?: string[];
  remove?: Partial<Record<CollectionName, string[]>>;
  put?: { [K in CollectionName]?: Collections[K][string][] };
}

export interface OutboxItem {
  id: string;
  groupId: string;
  change: DataChange;
  /** Why the server refused it. Refused items wait for Retry or Discard. */
  error?: string;
}

/** Everything in one shared group, as the server has it */
export interface GroupSnapshot {
  group: Group;
  users: User[];
  memberships: Membership[];
  expenses: Expense[];
  splits: Split[];
  transactions: Transaction[];
}

/**
 * One all-or-nothing edit. Storage and screen state both apply the same change,
 * so they can't drift apart.
 */
export interface Change extends DataChange {
  currentUser?: User;
  currentGroupId?: string | null;
  account?: Account | null;
  /** Delete a group and everything that belongs to it */
  deleteGroup?: string;
  /** Unsent edits to add. Ones for groups that aren't shared are ignored. */
  queue?: OutboxItem[];
  /** Outbox items that are finished with */
  dequeue?: string[];
  setOutboxError?: { id: string; error?: string };
  /** Undo sharing a group that was never uploaded */
  makeLocal?: string;
  /** All of this account's groups from the server; replaces the local copies */
  snapshots?: { accountId: string; groups: GroupSnapshot[] };
}

/** Whether this is the first upload of a whole group, as opposed to a later edit */
export function isUpload(item: OutboxItem): boolean {
  return !!item.change.put?.groups && !!item.change.put.memberships;
}

function applyDataChange<T extends Collections>(data: T, change: DataChange): T {
  const next: Collections = { ...data };

  if (change.clearSplitsOf) {
    const expenseIds = new Set(change.clearSplitsOf);
    next.splits = Object.fromEntries(
      Object.entries(next.splits).filter(([, s]) => !expenseIds.has(s.expense_id))
    );
  }

  for (const name of COLLECTIONS) {
    const removed = change.remove?.[name];
    const added = change.put?.[name];
    if (!removed && !added) continue;
    const collection: Record<string, { id: string }> = { ...next[name] };
    removed?.forEach(id => delete collection[id]);
    added?.forEach(item => {
      collection[item.id] = item;
    });
    (next as unknown as Record<string, unknown>)[name] = collection;
  }

  return { ...data, ...next };
}

function removeGroups<T extends SavedData>(data: T, groupIds: Set<string>): T {
  if (groupIds.size === 0) return data;
  const keep = <V>(items: Record<string, V>, test: (item: V) => boolean) =>
    Object.fromEntries(Object.entries(items).filter(([, item]) => test(item)));
  const memberships = keep(data.memberships, m => !groupIds.has(m.group_id));
  const stillMembers = new Set(Object.values(memberships).map(m => m.user_id));
  return {
    ...data,
    memberships,
    groups: keep(data.groups, g => !groupIds.has(g.id)),
    expenses: keep(data.expenses, e => !groupIds.has(e.group_id)),
    transactions: keep(data.transactions, t => !groupIds.has(t.group_id)),
    splits: keep(data.splits, s => !groupIds.has(data.expenses[s.expense_id]?.group_id)),
    users: keep(data.users, u => u.id === data.currentUser?.id || stillMembers.has(u.id)),
  };
}

function makeLocal<T extends SavedData>(data: T, groupId: string): T {
  const group = data.groups[groupId];
  if (!group) return data;
  return {
    ...data,
    groups: { ...data.groups, [groupId]: { ...group, shared: undefined } },
    outbox: data.outbox.filter(i => i.groupId !== groupId),
  };
}

const sharedGroupIds = (data: SavedData) =>
  new Set(
    Object.values(data.groups)
      .filter(g => g.shared)
      .map(g => g.id)
  );

function firstGroupId(data: SavedData): string | null {
  const groups = Object.values(data.groups).sort((a, b) => a.created_at.localeCompare(b.created_at));
  return groups[0]?.id ?? null;
}

/**
 * Replace shared groups with the server's copy, then put unsent edits back on
 * top so nothing the user did disappears while it waits to be sent.
 */
function applySnapshots<T extends SavedData>(data: T, snapshots: GroupSnapshot[]): T {
  const onServer = new Set(snapshots.map(s => s.group.id));
  // A group shared while offline isn't on the server yet: its upload is in the outbox
  const notUploaded = new Set(
    data.outbox.filter(i => isUpload(i) && !onServer.has(i.groupId)).map(i => i.groupId)
  );

  let next = removeGroups(data, sharedGroupIds(data));
  for (const s of snapshots) {
    next = applyDataChange(next, {
      put: {
        groups: [s.group],
        // Keep this device's own record, with its email
        users: s.users.map(u => (u.id === data.currentUser?.id ? { ...data.currentUser, name: u.name } : u)),
        memberships: s.memberships,
        expenses: s.expenses,
        splits: s.splits,
        transactions: s.transactions,
      },
    });
  }

  const outbox = data.outbox.filter(i => onServer.has(i.groupId) || notUploaded.has(i.groupId));
  next = { ...next, outbox: outbox.length === data.outbox.length ? data.outbox : outbox };
  for (const item of outbox) next = applyDataChange(next, item.change);
  return next;
}

/** Keep the old object where nothing really changed, to avoid needless writes */
function keepUnchanged<T extends SavedData>(before: T, after: T): T {
  const sorted = (items: object) => JSON.stringify(Object.entries(items).sort(([a], [b]) => (a < b ? -1 : 1)));
  const next = { ...after };
  for (const name of COLLECTIONS) {
    if (before[name] !== after[name] && sorted(before[name]) === sorted(after[name])) {
      (next as unknown as Record<string, unknown>)[name] = before[name];
    }
  }
  return next;
}

export function applyChange<T extends SavedData>(data: T, change: Change): T {
  let next = applyDataChange(data, change);

  if (change.deleteGroup) {
    next = removeGroups(next, new Set([change.deleteGroup]));
    next = { ...next, outbox: next.outbox.filter(i => i.groupId !== change.deleteGroup) };
  }
  if (change.currentUser) next = { ...next, currentUser: change.currentUser };
  if (change.currentGroupId !== undefined) next = { ...next, currentGroupId: change.currentGroupId };

  if (change.account !== undefined) {
    next = { ...next, account: change.account };
    if (!change.account) {
      // Shared groups belong to the account, so they leave the phone with it. One that
      // never got uploaded exists nowhere else, so it goes back to being a local group.
      for (const item of next.outbox.filter(isUpload)) next = makeLocal(next, item.groupId);
      next = { ...removeGroups(next, sharedGroupIds(next)), outbox: [] };
    }
  }

  const queued = change.queue?.filter(i => next.groups[i.groupId]?.shared);
  if (queued?.length) next = { ...next, outbox: [...next.outbox, ...queued] };
  if (change.dequeue) {
    const done = new Set(change.dequeue);
    next = { ...next, outbox: next.outbox.filter(i => !done.has(i.id)) };
  }
  if (change.setOutboxError) {
    const { id, error } = change.setOutboxError;
    next = { ...next, outbox: next.outbox.map(i => (i.id === id ? { ...i, error } : i)) };
  }
  if (change.makeLocal) next = makeLocal(next, change.makeLocal);
  // A reply that arrives after signing out must not bring the groups back
  if (change.snapshots && change.snapshots.accountId === next.account?.id) {
    next = keepUnchanged(data, applySnapshots(next, change.snapshots.groups));
  }

  // The current group can vanish (signed out, access removed), and the first can arrive
  if ((change.snapshots || change.account === null) && !next.groups[next.currentGroupId ?? '']) {
    next = { ...next, currentGroupId: firstGroupId(next) };
  }
  return next;
}
