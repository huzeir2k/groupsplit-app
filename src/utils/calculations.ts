import { Expense, SettlementDetail, Split } from '../types';

/**
 * Generate a unique 6-character alphanumeric invite code
 */
export function generateInviteCode(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

/**
 * Calculate equal splits for an expense among group members
 */
export function calculateEqualSplits(
  expenseAmount: number,
  memberIds: string[]
): Record<string, number> {
  const splits: Record<string, number> = {};
  const perPersonAmount = expenseAmount / memberIds.length;
  
  memberIds.forEach(memberId => {
    splits[memberId] = parseFloat(perPersonAmount.toFixed(2));
  });
  
  return splits;
}

/**
 * Calculate total owed by a user across all expenses in a group
 */
export function calculateUserTotalOwed(
  splits: Split[],
  userId: string
): number {
  return splits
    .filter(split => split.user_id === userId && split.status === 'owed')
    .reduce((sum, split) => sum + (split.share_amount - split.paid_amount), 0);
}

/**
 * Calculate settlement details - who owes whom
 */
export function calculateSettlements(
  splits: Split[],
  members: string[]
): SettlementDetail[] {
  const balances: Record<string, number> = {};
  
  // Initialize balances
  members.forEach(memberId => {
    balances[memberId] = 0;
  });
  
  // Calculate net balance for each member
  splits.forEach(split => {
    const amountOwed = split.share_amount - split.paid_amount;
    if (split.status === 'owed') {
      balances[split.user_id] -= amountOwed;
    }
  });
  
  // Generate settlement details (simple greedy algorithm)
  const settlements: SettlementDetail[] = [];
  const debtors = Object.entries(balances)
    .filter(([_, amount]) => amount < 0)
    .map(([id, amount]) => ({ id, amount }))
    .sort((a, b) => a.amount - b.amount);
  
  const creditors = Object.entries(balances)
    .filter(([_, amount]) => amount > 0)
    .map(([id, amount]) => ({ id, amount }))
    .sort((a, b) => b.amount - a.amount);
  
  let debtorIdx = 0;
  let creditorIdx = 0;
  
  while (debtorIdx < debtors.length && creditorIdx < creditors.length) {
    const debtor = debtors[debtorIdx];
    const creditor = creditors[creditorIdx];
    
    const amountToSettle = Math.min(
      Math.abs(debtor.amount),
      creditor.amount
    );
    
    settlements.push({
      from_user_id: debtor.id,
      to_user_id: creditor.id,
      amount: parseFloat(amountToSettle.toFixed(2)),
    });
    
    debtor.amount += amountToSettle;
    creditor.amount -= amountToSettle;
    
    if (debtor.amount === 0) debtorIdx++;
    if (creditor.amount === 0) creditorIdx++;
  }
  
  return settlements;
}

/**
 * Get group expenses for a specific group
 */
export function getGroupExpenses(
  allExpenses: Record<string, Expense>,
  groupId: string
): Expense[] {
  return Object.values(allExpenses).filter(
    expense => expense.group_id === groupId
  );
}

/**
 * Get group members for a specific group
 */
export function getGroupMembers(
  allMemberships: Record<string, any>,
  groupId: string
): string[] {
  return Object.values(allMemberships)
    .filter((m: any) => m.group_id === groupId)
    .map((m: any) => m.user_id);
}

/**
 * Format currency amount
 */
export function formatCurrency(
  amount: number,
  currency: string = 'USD'
): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
  }).format(amount);
}

/**
 * Format date to readable string
 */
export function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Generate UUID (simple implementation)
 */
export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}
