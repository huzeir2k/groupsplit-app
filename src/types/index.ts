/**
 * User type - Represents a user in the system
 */
export interface User {
  id: string; // UUID
  email?: string; // Optional: offline members have no account
  name: string;
  avatar_url?: string;
  is_offline?: boolean; // True for members added by name only (no account)
  created_at: string;
}

/**
 * Group type - Represents a shared expense group
 */
export interface Group {
  id: string; // UUID
  name: string;
  currency: string;
  owner_id: string; // Foreign key to User
  created_at: string;
}

/**
 * Membership type - Represents a user's membership in a group
 */
export interface Membership {
  id: string; // UUID
  user_id: string; // Foreign key to User
  group_id: string; // Foreign key to Group
  role: 'owner' | 'admin' | 'member';
  joined_at: string;
}

export type SplitType = 'equal' | 'exact' | 'percent';

/**
 * Expense type - Represents a bill or expense in a group
 */
export interface Expense {
  id: string; // UUID
  group_id: string; // Foreign key to Group
  title: string;
  total_amount: number; // Decimal
  due_date: string;
  recurrence?: string | null; // Null for non-recurring, enum for recurring (e.g., 'monthly', 'weekly')
  paid_by: string; // Foreign key to User - who paid for the expense
  split_type: SplitType;
  created_by: string; // Foreign key to User - who entered the expense
  created_at: string;
  metadata?: Record<string, any>; // JSON field for additional data
}

/**
 * Split type - Represents how an expense is divided among members
 */
export interface Split {
  id: string; // UUID
  expense_id: string; // Foreign key to Expense
  user_id: string; // Foreign key to User
  share_amount: number; // Decimal - this member's share of the expense
  percent?: number; // Set when the expense uses a percent split
  // Legacy fields, no longer used for balance math
  paid_amount?: number;
  status?: 'owed' | 'paid';
}

/**
 * Transaction type - Record of contributions/payments
 */
export interface Transaction {
  id: string; // UUID
  group_id: string; // Foreign key to Group
  user_id: string; // Foreign key to User - who sent the payment
  to_user_id: string; // Foreign key to User - who received the payment
  amount: number; // Decimal
  payment_provider_id?: string; // For external payment providers
  method: string; // e.g., 'cash', 'bank_transfer', 'card'
  note?: string;
  created_at: string;
}

/**
 * Settlement type - Periodic settlement/payout record
 */
export interface Settlement {
  id: string; // UUID
  group_id: string; // Foreign key to Group
  total_amount: number; // Decimal
  payout_method: string; // e.g., 'split_equally', 'proportional'
  status: 'pending' | 'completed' | 'failed';
}

/**
 * Settlement detail - Individual settlement entry showing who owes whom
 */
export interface SettlementDetail {
  from_user_id: string;
  to_user_id: string;
  amount: number;
}

/**
 * Invite type - Group invite with unique code
 */
export interface Invite {
  id: string; // UUID
  group_id: string; // Foreign key to Group
  code: string; // Unique invite code (6 alphanumeric)
  created_by: string; // Foreign key to User (who created the invite)
  created_at: string;
  expires_at?: string | null; // Optional expiration date
}

/**
 * AppState type - Global app state
 */
export interface AppState {
  // Current user
  currentUser: User | null;
  
  // Current group being worked with
  currentGroupId: string | null;
  
  // Collections
  users: Record<string, User>;
  groups: Record<string, Group>;
  memberships: Record<string, Membership>;
  expenses: Record<string, Expense>;
  splits: Record<string, Split>;
  transactions: Record<string, Transaction>;
  settlements: Record<string, Settlement>;
  invites: Record<string, Invite>;
  
  // Loading and error states
  isLoading: boolean;
  error: string | null;
}
