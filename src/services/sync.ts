import { Change, GroupSnapshot, SavedData } from '../utils/changes';
import type { Reply } from './supabase';

export type SyncResult = 'synced' | 'unreachable' | 'signed_out';

interface SyncTools {
  accountId: string;
  read: () => Promise<SavedData>;
  apply: (change: Change) => Promise<void>;
  call: <T>(name: string, args?: Record<string, unknown>) => Promise<Reply<T>>;
}

/**
 * Send waiting changes, oldest first, then fetch every shared group. Stopping
 * anywhere is safe: a change leaves the outbox only after the server confirms it,
 * and the server ignores a change ID it has already applied.
 */
export async function syncOnce({ accountId, read, apply, call }: SyncTools): Promise<SyncResult> {
  const tried = new Set<string>();
  for (;;) {
    const { account, outbox } = await read();
    if (account?.id !== accountId) return 'signed_out';
    const item = outbox.find(i => !i.error && !tried.has(i.id));
    if (!item) break;
    tried.add(item.id);

    const reply = await call('apply_change', {
      p_change_id: item.id,
      p_group_id: item.groupId,
      p_change: item.change,
    });
    if (reply.kind === 'ok') await apply({ dequeue: [item.id] });
    else if (reply.kind === 'refused') await apply({ setOutboxError: { id: item.id, error: reply.message } });
    else return reply.kind;
  }

  const reply = await call<GroupSnapshot[]>('get_my_groups');
  if (reply.kind === 'ok') {
    await apply({ snapshots: { accountId, groups: reply.data } });
    return 'synced';
  }
  return reply.kind === 'signed_out' ? 'signed_out' : 'unreachable';
}
