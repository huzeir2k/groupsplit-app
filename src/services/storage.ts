import AsyncStorage from '@react-native-async-storage/async-storage';
import { applyChange, Change, CollectionName, COLLECTIONS, SavedData } from '../utils/changes';
import { migrateData } from '../utils/migrate';

const CURRENT_USER = '@groupsplit/current_user';
const CURRENT_GROUP = '@groupsplit/current_group';
const ACCOUNT = '@groupsplit/account';
const OUTBOX = '@groupsplit/outbox';
const keyOf = (name: CollectionName) => `@groupsplit/${name}`;

/**
 * Every save reads, edits and rewrites whole collections, so saves run one at a
 * time. Otherwise two quick saves would each write back a copy without the other.
 */
let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}

async function readAll(): Promise<SavedData> {
  const rows = await AsyncStorage.multiGet([
    CURRENT_USER,
    CURRENT_GROUP,
    ACCOUNT,
    OUTBOX,
    ...COLLECTIONS.map(keyOf),
  ]);
  const raw = Object.fromEntries(rows);
  const data = {
    currentUser: raw[CURRENT_USER] ? JSON.parse(raw[CURRENT_USER]) : null,
    currentGroupId: raw[CURRENT_GROUP] ?? null,
    account: raw[ACCOUNT] ? JSON.parse(raw[ACCOUNT]) : null,
    outbox: raw[OUTBOX] ? JSON.parse(raw[OUTBOX]) : [],
  } as SavedData;
  COLLECTIONS.forEach(name => {
    const value = raw[keyOf(name)];
    data[name] = value ? JSON.parse(value) : {};
  });
  return data;
}

/** Write only what differs, in a single multiSet. */
async function writeDiff(before: SavedData, after: SavedData) {
  const rows: [string, string][] = [];
  COLLECTIONS.forEach(name => {
    if (after[name] !== before[name]) rows.push([keyOf(name), JSON.stringify(after[name])]);
  });
  if (after.account !== before.account) rows.push([ACCOUNT, JSON.stringify(after.account)]);
  if (after.outbox !== before.outbox) rows.push([OUTBOX, JSON.stringify(after.outbox)]);
  if (after.currentUser && after.currentUser !== before.currentUser) {
    rows.push([CURRENT_USER, JSON.stringify(after.currentUser)]);
  }
  if (after.currentGroupId && after.currentGroupId !== before.currentGroupId) {
    rows.push([CURRENT_GROUP, after.currentGroupId]);
  }
  if (rows.length > 0) await AsyncStorage.multiSet(rows);
  if (!after.currentGroupId && before.currentGroupId) await AsyncStorage.removeItem(CURRENT_GROUP);
}

export const storageService = {
  /** Load everything, upgrading and re-saving data from older versions. */
  load(): Promise<SavedData> {
    return enqueue(async () => {
      const saved = await readAll();
      const data = migrateData(saved);
      if (data !== saved) await writeDiff(saved, data);
      return data;
    });
  },

  read(): Promise<SavedData> {
    return enqueue(readAll);
  },

  save(change: Change): Promise<void> {
    return enqueue(async () => {
      const before = await readAll();
      await writeDiff(before, applyChange(before, change));
    });
  },
};
