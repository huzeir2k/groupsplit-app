import React, { createContext, useCallback, useContext, useEffect, useReducer } from 'react';
import { storageService } from '../services/storage';
import { AppState, Expense, Group, Membership, Split, Transaction, User } from '../types';
import { showAlert } from '../utils/alerts';
import { applyChange, Change, SavedData } from '../utils/changes';

type Action =
  | { type: 'LOAD_STARTED' }
  | { type: 'LOADED'; payload: SavedData }
  | { type: 'LOAD_FAILED'; payload: string }
  | { type: 'CHANGED'; payload: Change };

const initialState: AppState = {
  currentUser: null,
  currentGroupId: null,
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

  const save = async (change: Change): Promise<boolean> => {
    try {
      await storageService.save(change);
    } catch (error) {
      console.warn('Saving failed', error);
      showAlert("Couldn't save", 'Your change was not saved. Please try again.');
      return false;
    }
    dispatch({ type: 'CHANGED', payload: change });
    return true;
  };

  const value: AppContextType = {
    state,
    loadAllData,
    saveCurrentUser: user => save({ currentUser: user, put: { users: [user] } }),
    setCurrentGroup: groupId => save({ currentGroupId: groupId }),
    createGroup: (group, ownerMembership) =>
      save({
        put: { groups: [group], memberships: [ownerMembership] },
        currentGroupId: group.id,
      }),
    updateGroup: group => save({ put: { groups: [group] } }),
    deleteGroup: (groupId, nextGroupId) =>
      save({ deleteGroup: groupId, currentGroupId: nextGroupId }),
    addMember: (user, membership) => save({ put: { users: [user], memberships: [membership] } }),
    removeMembership: membershipId => save({ remove: { memberships: [membershipId] } }),
    saveExpenseWithSplits: (expense, splits) =>
      save({ clearSplitsOf: [expense.id], put: { expenses: [expense], splits } }),
    deleteExpense: expenseId =>
      save({ clearSplitsOf: [expenseId], remove: { expenses: [expenseId] } }),
    addTransaction: transaction => save({ put: { transactions: [transaction] } }),
    deleteTransaction: transactionId => save({ remove: { transactions: [transactionId] } }),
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
