import React, { createContext, useCallback, useContext, useEffect, useReducer } from 'react';
import { storageService } from '../services/storage';
import { AppState, Expense, Group, Invite, Membership, Split, Transaction, User } from '../types';

type Action =
  | { type: 'SET_CURRENT_USER'; payload: User | null }
  | { type: 'SET_CURRENT_GROUP'; payload: string | null }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null }
  | { type: 'ADD_USER'; payload: User }
  | { type: 'ADD_GROUP'; payload: Group }
  | { type: 'UPDATE_GROUP'; payload: Group }
  | { type: 'SAVE_EXPENSE_WITH_SPLITS'; payload: { expense: Expense; splits: Split[] } }
  | { type: 'DELETE_EXPENSE'; payload: string }
  | { type: 'ADD_MEMBERSHIP'; payload: Membership }
  | { type: 'REMOVE_MEMBERSHIP'; payload: string }
  | { type: 'ADD_TRANSACTION'; payload: Transaction }
  | { type: 'ADD_INVITE'; payload: Invite }
  | { type: 'LOAD_ALL_DATA'; payload: Partial<AppState> }
  | { type: 'CLEAR_DATA' };

const initialState: AppState = {
  currentUser: null,
  currentGroupId: null,
  users: {},
  groups: {},
  memberships: {},
  expenses: {},
  splits: {},
  transactions: {},
  settlements: {},
  invites: {},
  isLoading: true,
  error: null,
};

function withoutSplitsFor(splits: Record<string, Split>, expenseId: string) {
  return Object.fromEntries(
    Object.entries(splits).filter(([, s]) => s.expense_id !== expenseId)
  );
}

function appReducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'SET_CURRENT_USER':
      return { ...state, currentUser: action.payload };
    case 'SET_CURRENT_GROUP':
      return { ...state, currentGroupId: action.payload };
    case 'SET_LOADING':
      return { ...state, isLoading: action.payload };
    case 'SET_ERROR':
      return { ...state, error: action.payload };
    case 'ADD_USER':
      return {
        ...state,
        users: { ...state.users, [action.payload.id]: action.payload },
      };
    case 'ADD_GROUP':
    case 'UPDATE_GROUP':
      return {
        ...state,
        groups: { ...state.groups, [action.payload.id]: action.payload },
      };
    case 'SAVE_EXPENSE_WITH_SPLITS': {
      const { expense, splits } = action.payload;
      const nextSplits = withoutSplitsFor(state.splits, expense.id);
      splits.forEach(split => {
        nextSplits[split.id] = split;
      });
      return {
        ...state,
        expenses: { ...state.expenses, [expense.id]: expense },
        splits: nextSplits,
      };
    }
    case 'DELETE_EXPENSE': {
      const { [action.payload]: _removed, ...expenses } = state.expenses;
      return {
        ...state,
        expenses,
        splits: withoutSplitsFor(state.splits, action.payload),
      };
    }
    case 'ADD_MEMBERSHIP':
      return {
        ...state,
        memberships: { ...state.memberships, [action.payload.id]: action.payload },
      };
    case 'REMOVE_MEMBERSHIP': {
      const { [action.payload]: _removed, ...memberships } = state.memberships;
      return { ...state, memberships };
    }
    case 'ADD_TRANSACTION':
      return {
        ...state,
        transactions: { ...state.transactions, [action.payload.id]: action.payload },
      };
    case 'ADD_INVITE':
      return {
        ...state,
        invites: { ...state.invites, [action.payload.id]: action.payload },
      };
    case 'LOAD_ALL_DATA':
      return { ...state, ...action.payload };
    case 'CLEAR_DATA':
      return { ...initialState, isLoading: false };
    default:
      return state;
  }
}

/**
 * Fill in fields added after data may already have been saved on a device.
 */
function migrateExpenses(expenses: Record<string, Expense>): Record<string, Expense> {
  const migrated: Record<string, Expense> = {};
  for (const [id, expense] of Object.entries(expenses)) {
    migrated[id] = {
      ...expense,
      paid_by: expense.paid_by ?? expense.created_by,
      split_type: expense.split_type ?? 'equal',
    };
  }
  return migrated;
}

interface AppContextType {
  state: AppState;
  // User actions
  setCurrentUser: (user: User | null) => Promise<void>;
  saveUser: (user: User) => Promise<void>;
  // Group actions
  setCurrentGroup: (groupId: string | null) => Promise<void>;
  addGroup: (group: Group) => Promise<void>;
  updateGroup: (group: Group) => Promise<void>;
  // Expense actions
  saveExpenseWithSplits: (expense: Expense, splits: Split[]) => Promise<void>;
  deleteExpense: (expenseId: string) => Promise<void>;
  // Membership actions
  addMembership: (membership: Membership) => Promise<void>;
  removeMembership: (membershipId: string) => Promise<void>;
  // Transaction actions
  addTransaction: (transaction: Transaction) => Promise<void>;
  // Invite actions
  addInvite: (invite: Invite) => Promise<void>;
  // Data loading
  loadAllData: () => Promise<void>;
  clearAllData: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(appReducer, initialState);

  const loadAllData = useCallback(async () => {
    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      const [currentUser, currentGroupId, users, groups, memberships, expenses, splits, transactions, settlements, invites] = await Promise.all([
        storageService.getCurrentUser(),
        storageService.getCurrentGroup(),
        storageService.getAllUsers(),
        storageService.getAllGroups(),
        storageService.getAllMemberships(),
        storageService.getAllExpenses(),
        storageService.getAllSplits(),
        storageService.getAllTransactions(),
        storageService.getAllSettlements(),
        storageService.getAllInvites(),
      ]);

      // Older builds never saved the current user into the users collection
      const allUsers = { ...users };
      if (currentUser && !allUsers[currentUser.id]) {
        allUsers[currentUser.id] = currentUser;
        await storageService.saveUser(currentUser);
      }

      dispatch({
        type: 'LOAD_ALL_DATA',
        payload: {
          currentUser,
          currentGroupId,
          users: allUsers,
          groups,
          memberships,
          expenses: migrateExpenses(expenses),
          splits,
          transactions,
          settlements,
          invites,
        },
      });
    } catch (error) {
      dispatch({ type: 'SET_ERROR', payload: (error as Error).message });
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, []);

  // Load all data on mount
  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const setCurrentUser = async (user: User | null) => {
    dispatch({ type: 'SET_CURRENT_USER', payload: user });
    await storageService.setCurrentUser(user);
  };

  const saveUser = async (user: User) => {
    dispatch({ type: 'ADD_USER', payload: user });
    await storageService.saveUser(user);
  };

  const setCurrentGroup = async (groupId: string | null) => {
    dispatch({ type: 'SET_CURRENT_GROUP', payload: groupId });
    await storageService.setCurrentGroup(groupId);
  };

  const addGroup = async (group: Group) => {
    dispatch({ type: 'ADD_GROUP', payload: group });
    await storageService.saveGroup(group);
  };

  const updateGroup = async (group: Group) => {
    dispatch({ type: 'UPDATE_GROUP', payload: group });
    await storageService.saveGroup(group);
  };

  const saveExpenseWithSplits = async (expense: Expense, splits: Split[]) => {
    dispatch({ type: 'SAVE_EXPENSE_WITH_SPLITS', payload: { expense, splits } });
    await storageService.saveExpenseWithSplits(expense, splits);
  };

  const deleteExpense = async (expenseId: string) => {
    dispatch({ type: 'DELETE_EXPENSE', payload: expenseId });
    await storageService.deleteExpenseWithSplits(expenseId);
  };

  const addMembership = async (membership: Membership) => {
    dispatch({ type: 'ADD_MEMBERSHIP', payload: membership });
    await storageService.saveMembership(membership);
  };

  const removeMembership = async (membershipId: string) => {
    dispatch({ type: 'REMOVE_MEMBERSHIP', payload: membershipId });
    await storageService.removeMembership(membershipId);
  };

  const addTransaction = async (transaction: Transaction) => {
    dispatch({ type: 'ADD_TRANSACTION', payload: transaction });
    await storageService.saveTransaction(transaction);
  };

  const addInvite = async (invite: Invite) => {
    dispatch({ type: 'ADD_INVITE', payload: invite });
    await storageService.saveInvite(invite);
  };

  const clearAllData = async () => {
    dispatch({ type: 'CLEAR_DATA' });
    await storageService.clearAllData();
  };

  return (
    <AppContext.Provider
      value={{
        state,
        setCurrentUser,
        saveUser,
        setCurrentGroup,
        addGroup,
        updateGroup,
        saveExpenseWithSplits,
        deleteExpense,
        addMembership,
        removeMembership,
        addTransaction,
        addInvite,
        loadAllData,
        clearAllData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextType {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within AppProvider');
  }
  return context;
}
