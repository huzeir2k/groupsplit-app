import { useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { Expense, Group, Membership, Split, Transaction, User } from '../types';
import { calculateBalances, getGroupExpenses, getGroupMembers } from '../utils/calculations';
import { getDecimals } from '../utils/currencies';

/**
 * Hook to get the current group
 */
export function useCurrentGroup(): Group | null {
  const { state } = useApp();
  if (!state.currentGroupId) return null;
  return state.groups[state.currentGroupId] || null;
}

/**
 * Hook to get a group's members in the order they joined (default: current group)
 */
export function useGroupMembers(forGroupId?: string): User[] {
  const { state } = useApp();
  const groupId = forGroupId ?? state.currentGroupId;
  return useMemo(() => {
    if (!groupId) return [];
    return getGroupMembers(state.memberships, groupId)
      .map(id => state.users[id])
      .filter((user): user is User => user !== undefined);
  }, [groupId, state.memberships, state.users]);
}

/**
 * Hook to get the memberships of the current group
 */
export function useGroupMemberships(): Membership[] {
  const { state } = useApp();
  const groupId = state.currentGroupId;
  return useMemo(
    () => Object.values(state.memberships).filter(m => m.group_id === groupId),
    [groupId, state.memberships]
  );
}

/**
 * Hook to get all expenses in the current group, newest first
 */
export function useGroupExpenses(): Expense[] {
  const { state } = useApp();
  const groupId = state.currentGroupId;
  return useMemo(
    () => (groupId ? getGroupExpenses(state.expenses, groupId) : []),
    [groupId, state.expenses]
  );
}

/**
 * Hook to get splits for a single expense
 */
export function useExpenseSplits(expenseId: string | undefined): Split[] {
  const { state } = useApp();
  return useMemo(
    () => Object.values(state.splits).filter(s => s.expense_id === expenseId),
    [expenseId, state.splits]
  );
}

/**
 * Hook to get all payments in the current group, newest first
 */
export function useGroupTransactions(): Transaction[] {
  const { state } = useApp();
  const groupId = state.currentGroupId;
  return useMemo(
    () =>
      Object.values(state.transactions)
        .filter(t => t.group_id === groupId)
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [groupId, state.transactions]
  );
}

/**
 * Hook to get each member's net balance in the current group.
 * Positive = owed money, negative = owes money.
 */
export function useGroupBalances(): Record<string, number> {
  const { state } = useApp();
  const members = useGroupMembers();
  const expenses = useGroupExpenses();
  const transactions = useGroupTransactions();
  const decimals = getDecimals(useCurrentGroup()?.currency);
  return useMemo(
    () =>
      calculateBalances(
        expenses,
        Object.values(state.splits),
        transactions,
        members.map(m => m.id),
        decimals
      ),
    [expenses, state.splits, transactions, members, decimals]
  );
}

/**
 * Hook to get which member you are in a group (default: current group). In a shared
 * group that is the member your account joined as, which can differ per group.
 */
export function useMyMemberId(forGroupId?: string): string | undefined {
  const { state } = useApp();
  const groupId = forGroupId ?? state.currentGroupId ?? '';
  if (!state.groups[groupId]?.shared) return state.currentUser?.id;
  return Object.values(state.memberships).find(m => m.group_id === groupId && m.is_me)?.user_id;
}

/**
 * Hook to look up a user's display name
 */
export function useUserName(): (userId: string) => string {
  const { state } = useApp();
  const myId = useMyMemberId();
  return (userId: string) => {
    if (userId === myId) return 'You';
    return state.users[userId]?.name ?? 'Unknown';
  };
}

/**
 * Hook to get the current user
 */
export function useCurrentUser(): User | null {
  const { state } = useApp();
  return state.currentUser;
}

/**
 * Hook to get all groups for current user
 */
export function useUserGroups(): Group[] {
  const { state } = useApp();
  const currentUser = state.currentUser;
  return useMemo(() => {
    if (!currentUser) return [];
    return Object.values(state.memberships)
      .filter(m =>
        state.groups[m.group_id]?.shared ? m.is_me : m.user_id === currentUser.id
      )
      .map(m => state.groups[m.group_id])
      .filter((group): group is Group => group !== undefined)
      .sort((a, b) => a.created_at.localeCompare(b.created_at));
  }, [currentUser, state.memberships, state.groups]);
}
