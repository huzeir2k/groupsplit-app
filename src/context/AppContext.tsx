import React, { createContext, useContext, useEffect, useReducer } from 'react';
import { storageService } from '../services/storage';
import { AppState, Expense, Group, Invite, Membership, Split, Transaction, User } from '../types';

type Action =
  | { type: 'SET_CURRENT_USER'; payload: User | null }
  | { type: 'SET_CURRENT_GROUP'; payload: string | null }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null }
  | { type: 'ADD_GROUP'; payload: Group }
  | { type: 'UPDATE_GROUP'; payload: Group }
  | { type: 'ADD_EXPENSE'; payload: Expense }
  | { type: 'UPDATE_EXPENSE'; payload: Expense }
  | { type: 'DELETE_EXPENSE'; payload: string }
  | { type: 'ADD_SPLIT'; payload: Split }
  | { type: 'UPDATE_SPLIT'; payload: Split }
  | { type: 'ADD_MEMBERSHIP'; payload: Membership }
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
  isLoading: false,
  error: null,
};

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
    case 'ADD_GROUP':
      return {
        ...state,
        groups: { ...state.groups, [action.payload.id]: action.payload },
      };
    case 'UPDATE_GROUP':
      return {
        ...state,
        groups: { ...state.groups, [action.payload.id]: action.payload },
      };
    case 'ADD_EXPENSE':
      return {
        ...state,
        expenses: { ...state.expenses, [action.payload.id]: action.payload },
      };
    case 'UPDATE_EXPENSE':
      return {
        ...state,
        expenses: { ...state.expenses, [action.payload.id]: action.payload },
      };
    case 'DELETE_EXPENSE':
      return {
        ...state,
        expenses: Object.fromEntries(
          Object.entries(state.expenses).filter(([id]) => id !== action.payload)
        ),
      };
    case 'ADD_SPLIT':
      return {
        ...state,
        splits: { ...state.splits, [action.payload.id]: action.payload },
      };
    case 'UPDATE_SPLIT':
      return {
        ...state,
        splits: { ...state.splits, [action.payload.id]: action.payload },
      };
    case 'ADD_MEMBERSHIP':
      return {
        ...state,
        memberships: { ...state.memberships, [action.payload.id]: action.payload },
      };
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
      return initialState;
    default:
      return state;
  }
}

interface AppContextType {
  state: AppState;
  dispatch: React.Dispatch<Action>;
  // User actions
  setCurrentUser: (user: User | null) => Promise<void>;
  saveUser: (user: User) => Promise<void>;
  // Group actions
  setCurrentGroup: (groupId: string | null) => Promise<void>;
  addGroup: (group: Group) => Promise<void>;
  updateGroup: (group: Group) => Promise<void>;
  // Expense actions
  addExpense: (expense: Expense) => Promise<void>;
  updateExpense: (expense: Expense) => Promise<void>;
  deleteExpense: (expenseId: string) => Promise<void>;
  // Split actions
  addSplit: (split: Split) => Promise<void>;
  updateSplit: (split: Split) => Promise<void>;
  // Membership actions
  addMembership: (membership: Membership) => Promise<void>;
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

  // Load all data on mount
  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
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
      dispatch({
        type: 'LOAD_ALL_DATA',
        payload: {
          currentUser,
          currentGroupId,
          users,
          groups,
          memberships,
          expenses,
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
  };

  const setCurrentUser = async (user: User | null) => {
    dispatch({ type: 'SET_CURRENT_USER', payload: user });
    await storageService.setCurrentUser(user);
  };

  const saveUser = async (user: User) => {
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

  const addExpense = async (expense: Expense) => {
    dispatch({ type: 'ADD_EXPENSE', payload: expense });
    await storageService.saveExpense(expense);
  };

  const updateExpense = async (expense: Expense) => {
    dispatch({ type: 'UPDATE_EXPENSE', payload: expense });
    await storageService.saveExpense(expense);
  };

  const deleteExpense = async (expenseId: string) => {
    dispatch({ type: 'DELETE_EXPENSE', payload: expenseId });
    await storageService.removeFromCollection('@groupsplit/expenses', expenseId);
  };

  const addSplit = async (split: Split) => {
    dispatch({ type: 'ADD_SPLIT', payload: split });
    await storageService.saveSplit(split);
  };

  const updateSplit = async (split: Split) => {
    dispatch({ type: 'UPDATE_SPLIT', payload: split });
    await storageService.saveSplit(split);
  };

  const addMembership = async (membership: Membership) => {
    dispatch({ type: 'ADD_MEMBERSHIP', payload: membership });
    await storageService.saveMembership(membership);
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
        dispatch,
        setCurrentUser,
        saveUser,
        setCurrentGroup,
        addGroup,
        updateGroup,
        addExpense,
        updateExpense,
        deleteExpense,
        addSplit,
        updateSplit,
        addMembership,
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
