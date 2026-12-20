import { AppState, User } from '../types';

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
export type SavedData = Collections & Pick<AppState, 'currentUser' | 'currentGroupId'>;

/**
 * One all-or-nothing edit. Storage and screen state both apply the same change,
 * so they can't drift apart.
 */
export interface Change {
  /** Drop every existing split of these expenses before adding `put.splits` */
  clearSplitsOf?: string[];
  /** Delete a group and everything that belongs to it */
  deleteGroup?: string;
  remove?: Partial<Record<CollectionName, string[]>>;
  put?: { [K in CollectionName]?: Collections[K][string][] };
  currentUser?: User;
  currentGroupId?: string | null;
}

export function applyChange<T extends SavedData>(data: T, change: Change): T {
  const next: SavedData = { ...data };

  if (change.deleteGroup) {
    const groupId = change.deleteGroup;
    const keep = <V>(items: Record<string, V>, test: (item: V) => boolean) =>
      Object.fromEntries(Object.entries(items).filter(([, item]) => test(item)));
    next.groups = keep(next.groups, g => g.id !== groupId);
    next.memberships = keep(next.memberships, m => m.group_id !== groupId);
    next.expenses = keep(next.expenses, e => e.group_id !== groupId);
    next.transactions = keep(next.transactions, t => t.group_id !== groupId);
    next.splits = keep(next.splits, s => data.expenses[s.expense_id]?.group_id !== groupId);
    // People added by name exist only for their groups
    const stillMembers = new Set(Object.values(next.memberships).map(m => m.user_id));
    next.users = keep(next.users, u => !u.is_offline || stillMembers.has(u.id));
  }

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

  if (change.currentUser) next.currentUser = change.currentUser;
  if (change.currentGroupId !== undefined) next.currentGroupId = change.currentGroupId;
  return { ...data, ...next };
}
