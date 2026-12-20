import React, { createContext, useCallback, useContext, useEffect, useReducer } from 'react';
import { storageService } from '../services/storage';
import { AppState, Expense, Group, Membership, Split, Transaction, User } from '../types';
import { showAlert } from '../utils/alerts';
import { generateId } from '../utils/calculations';
import { applyChange, Change, DataChange, OutboxItem, SavedData } from '../utils/changes';

type Action =
  | { type: 'LOAD_STARTED' }
  | { type: 'LOADED'; payload: SavedData }
  | { type: 'LOAD_FAILED'; payload: string }
  | { type: 'CHANGED'; payload: Change };

const initialState: AppState = {
  currentUser: null,
  currentGroupId: null,
  account: null,
  outbox: [],
  users: {},
  groups: {},
  memberships: {},
  expenses: {},
  splits: {},
  transactions: {},
  isLoading: true,
  error: null,
};

function appReducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'LOAD_STARTED':
      return { ...state, isLoading: true, error: null };
    case 'LOADED':
      return { ...state, ...action.payload, isLoading: false, error: null };
    case 'LOAD_FAILED':
      return { ...state, isLoading: false, error: action.payload };
    case 'CHANGED':
      return applyChange(state, action.payload);
    default:
      return state;
  }
}

/**
 * Every save resolves to true, or to false after telling the user it failed.
 * The screen state only changes once the save has succeeded.
 */
interface AppContextType {
  state: AppState;
  loadAllData: () => Promise<void>;
  /** For the sync code: apply a change and throw, rather than alert, if saving fails */
  applyQuietly: (change: Change) => Promise<void>;
  /** Create or update the person using this device */
  saveCurrentUser: (user: User) => Promise<boolean>;
  setCurrentGroup: (groupId: string) => Promise<boolean>;
  /** Create a group and switch to it */
  createGroup: (group: Group, ownerMembership: Membership) => Promise<boolean>;
  updateGroup: (group: Group) => Promise<boolean>;
  /** Delete a group with all its data, then switch to `nextGroupId` */
  deleteGroup: (groupId: string, nextGroupId: string | null) => Promise<boolean>;
  addMember: (user: User, membership: Membership) => Promise<boolean>;
  removeMembership: (membershipId: string) => Promise<boolean>;
  saveExpenseWithSplits: (expense: Expense, splits: Split[]) => Promise<boolean>;
  deleteExpense: (expenseId: string) => Promise<boolean>;
  addTransaction: (transaction: Transaction) => Promise<boolean>;
  deleteTransaction: (transactionId: string) => Promise<boolean>;
  /** Turn a local group into a shared one. It is uploaded by the next sync. */
  shareGroup: (groupId: string) => Promise<boolean>;
}

/** What other people in a shared group may see. Leaves out the email address. */
function publicUser({ id, name, is_offline, created_at }: User): User {
  return { id, name, is_offline, created_at };
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(appReducer, initialState);

  const loadAllData = useCallback(async () => {
    dispatch({ type: 'LOAD_STARTED' });
    try {
      dispatch({ type: 'LOADED', payload: await storageService.load() });
    } catch (error) {
      console.warn('Loading saved data failed', error);
      dispatch({ type: 'LOAD_FAILED', payload: (error as Error).message });
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const applyQuietly = useCallback(async (change: Change) => {
    await storageService.save(change);
    dispatch({ type: 'CHANGED', payload: change });
  }, []);

  const save = async (change: Change): Promise<boolean> => {
    try {
      await applyQuietly(change);
      return true;
    } catch (error) {
      console.warn('Saving failed', error);
      showAlert("Couldn't save", 'Your change was not saved. Please try again.');
      return false;
    }
  };

  const outboxItem = (groupId: string, change: DataChange): OutboxItem => ({
    id: generateId(),
    groupId,
    change,
  });

  /** Save an edit and, if the group is shared, queue it for the server in the same write */
  const saveInGroup = (groupId: string | undefined, change: DataChange) =>
    save({ ...change, queue: groupId ? [outboxItem(groupId, change)] : [] });

  const saveCurrentUser = (user: User) => {
    // In a group joined by invite, you can be listed under a different user ID
    const mine = Object.values(state.memberships).filter(
      m => m.is_me && state.groups[m.group_id]?.shared && state.users[m.user_id]
    );
    const renamed = mine.map(m => ({ ...publicUser(state.users[m.user_id]), name: user.name }));
    return save({
      currentUser: user,
      put: { users: [...renamed, user] },
      queue: mine.map((m, i) => outboxItem(m.group_id, { put: { users: [renamed[i]] } })),
    });
  };

  const shareGroup = (groupId: string) => {
    const inGroup = <T extends { group_id: string }>(items: Record<string, T>) =>
      Object.values(items).filter(item => item.group_id === groupId);
    const memberships = inGroup(state.memberships).map(m =>
      m.user_id === state.currentUser?.id ? { ...m, is_me: true, claimed: true } : m
    );
    const expenses = inGroup(state.expenses);
    const expenseIds = new Set(expenses.map(e => e.id));
    return saveInGroup(groupId, {
      clearSplitsOf: [...expenseIds],
      put: {
        groups: [{ ...state.groups[groupId], shared: true }],
        users: memberships.map(m => publicUser(state.users[m.user_id])),
        memberships,
        expenses,
        splits: Object.values(state.splits).filter(s => expenseIds.has(s.expense_id)),
        transactions: inGroup(state.transactions),
      },
    });
  };

  const value: AppContextType = {
    state,
    loadAllData,
    applyQuietly,
    saveCurrentUser,
    shareGroup,
    setCurrentGroup: groupId => save({ currentGroupId: groupId }),
    createGroup: (group, ownerMembership) =>
      save({
        put: { groups: [group], memberships: [ownerMembership] },
        currentGroupId: group.id,
      }),
    updateGroup: group => saveInGroup(group.id, { put: { groups: [group] } }),
    deleteGroup: (groupId, nextGroupId) =>
      save({ deleteGroup: groupId, currentGroupId: nextGroupId }),
    addMember: (user, membership) =>
      saveInGroup(membership.group_id, { put: { users: [user], memberships: [membership] } }),
    removeMembership: membershipId =>
      saveInGroup(state.memberships[membershipId]?.group_id, {
        remove: { memberships: [membershipId] },
      }),
    saveExpenseWithSplits: (expense, splits) =>
      saveInGroup(expense.group_id, {
        clearSplitsOf: [expense.id],
        put: { expenses: [expense], splits },
      }),
    deleteExpense: expenseId =>
      saveInGroup(state.expenses[expenseId]?.group_id, {
        clearSplitsOf: [expenseId],
        remove: { expenses: [expenseId] },
      }),
    addTransaction: transaction =>
      saveInGroup(transaction.group_id, { put: { transactions: [transaction] } }),
    deleteTransaction: transactionId =>
      saveInGroup(state.transactions[transactionId]?.group_id, {
        remove: { transactions: [transactionId] },
      }),
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextType {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within AppProvider');
  }
  return context;
}
