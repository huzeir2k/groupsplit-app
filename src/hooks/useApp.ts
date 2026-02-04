import { useApp } from '../context/AppContext';
import { Expense, Group, User } from '../types';
import { getGroupExpenses, getGroupMembers } from '../utils/calculations';

/**
 * Hook to get the current group
 */
export function useCurrentGroup(): Group | null {
  const { state } = useApp();
  if (!state.currentGroupId) return null;
  return state.groups[state.currentGroupId] || null;
}

/**
 * Hook to get all members in the current group
 */
export function useGroupMembers(): User[] {
  const { state } = useApp();
  const groupId = state.currentGroupId;
  if (!groupId) return [];
  
  const memberIds = getGroupMembers(state.memberships, groupId);
  return memberIds
    .map(id => state.users[id])
    .filter((user): user is User => user !== undefined);
}

/**
 * Hook to get all expenses in the current group
 */
export function useGroupExpenses(): Expense[] {
  const { state } = useApp();
  const groupId = state.currentGroupId;
  if (!groupId) return [];
  
  return getGroupExpenses(state.expenses, groupId);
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
  if (!currentUser) return [];
  
  const userMemberships = Object.values(state.memberships).filter(
    m => m.user_id === currentUser.id
  );
  
  return userMemberships
    .map(m => state.groups[m.group_id])
    .filter((group): group is Group => group !== undefined);
}

/**
 * Hook to get loading and error states
 */
export function useAppState() {
  const { state } = useApp();
  return {
    isLoading: state.isLoading,
    error: state.error,
  };
}
