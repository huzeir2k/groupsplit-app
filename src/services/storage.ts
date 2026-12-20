import AsyncStorage from '@react-native-async-storage/async-storage';
import { Expense, Group, Invite, Membership, Settlement, Split, Transaction, User } from '../types';

const KEYS = {
  CURRENT_USER: '@groupsplit/current_user',
  CURRENT_GROUP: '@groupsplit/current_group',
  USERS: '@groupsplit/users',
  GROUPS: '@groupsplit/groups',
  MEMBERSHIPS: '@groupsplit/memberships',
  EXPENSES: '@groupsplit/expenses',
  SPLITS: '@groupsplit/splits',
  TRANSACTIONS: '@groupsplit/transactions',
  SETTLEMENTS: '@groupsplit/settlements',
  INVITES: '@groupsplit/invites',
};

/**
 * Storage service for managing app data persistence
 */
export const storageService = {
  // User operations
  async setCurrentUser(user: User | null) {
    if (!user) {
      await AsyncStorage.removeItem(KEYS.CURRENT_USER);
    } else {
      await AsyncStorage.setItem(KEYS.CURRENT_USER, JSON.stringify(user));
    }
  },

  async getCurrentUser(): Promise<User | null> {
    const data = await AsyncStorage.getItem(KEYS.CURRENT_USER);
    return data ? JSON.parse(data) : null;
  },

  // Group operations
  async setCurrentGroup(groupId: string | null) {
    if (!groupId) {
      await AsyncStorage.removeItem(KEYS.CURRENT_GROUP);
    } else {
      await AsyncStorage.setItem(KEYS.CURRENT_GROUP, groupId);
    }
  },

  async getCurrentGroup(): Promise<string | null> {
    return await AsyncStorage.getItem(KEYS.CURRENT_GROUP);
  },

  // Generic operations for collections
  async getCollectionData<T>(key: string): Promise<Record<string, T>> {
    const data = await AsyncStorage.getItem(key);
    return data ? JSON.parse(data) : {};
  },

  async setCollectionData<T>(key: string, data: Record<string, T>) {
    await AsyncStorage.setItem(key, JSON.stringify(data));
  },

  async addToCollection<T extends { id: string }>(key: string, item: T) {
    const collection = await this.getCollectionData<T>(key);
    collection[item.id] = item;
    await this.setCollectionData(key, collection);
  },

  async updateInCollection<T extends { id: string }>(key: string, item: T) {
    const collection = await this.getCollectionData<T>(key);
    collection[item.id] = item;
    await this.setCollectionData(key, collection);
  },

  async removeFromCollection(key: string, id: string) {
    const collection = await this.getCollectionData(key);
    delete collection[id];
    await this.setCollectionData(key, collection);
  },

  async getFromCollection<T>(key: string, id: string): Promise<T | null> {
    const collection = await this.getCollectionData<T>(key);
    return collection[id] || null;
  },

  // Specific collection operations
  async getAllUsers(): Promise<Record<string, User>> {
    return this.getCollectionData(KEYS.USERS);
  },

  async saveUser(user: User) {
    return this.addToCollection(KEYS.USERS, user);
  },

  async getAllGroups(): Promise<Record<string, Group>> {
    return this.getCollectionData(KEYS.GROUPS);
  },

  async saveGroup(group: Group) {
    return this.addToCollection(KEYS.GROUPS, group);
  },

  async getAllMemberships(): Promise<Record<string, Membership>> {
    return this.getCollectionData(KEYS.MEMBERSHIPS);
  },

  async saveMembership(membership: Membership) {
    return this.addToCollection(KEYS.MEMBERSHIPS, membership);
  },

  async getAllExpenses(): Promise<Record<string, Expense>> {
    return this.getCollectionData(KEYS.EXPENSES);
  },

  async saveExpense(expense: Expense) {
    return this.addToCollection(KEYS.EXPENSES, expense);
  },

  async getAllSplits(): Promise<Record<string, Split>> {
    return this.getCollectionData(KEYS.SPLITS);
  },

  async saveSplit(split: Split) {
    return this.addToCollection(KEYS.SPLITS, split);
  },

  /**
   * Save an expense and replace all of its splits in one write per collection.
   */
  async saveExpenseWithSplits(expense: Expense, splits: Split[]) {
    const [expenses, allSplits] = await Promise.all([
      this.getCollectionData<Expense>(KEYS.EXPENSES),
      this.getCollectionData<Split>(KEYS.SPLITS),
    ]);
    expenses[expense.id] = expense;
    const kept = Object.fromEntries(
      Object.entries(allSplits).filter(([, s]) => s.expense_id !== expense.id)
    );
    splits.forEach(split => {
      kept[split.id] = split;
    });
    await Promise.all([
      this.setCollectionData(KEYS.EXPENSES, expenses),
      this.setCollectionData(KEYS.SPLITS, kept),
    ]);
  },

  /**
   * Delete an expense together with its splits.
   */
  async deleteExpenseWithSplits(expenseId: string) {
    const [expenses, allSplits] = await Promise.all([
      this.getCollectionData<Expense>(KEYS.EXPENSES),
      this.getCollectionData<Split>(KEYS.SPLITS),
    ]);
    delete expenses[expenseId];
    const kept = Object.fromEntries(
      Object.entries(allSplits).filter(([, s]) => s.expense_id !== expenseId)
    );
    await Promise.all([
      this.setCollectionData(KEYS.EXPENSES, expenses),
      this.setCollectionData(KEYS.SPLITS, kept),
    ]);
  },

  async removeMembership(membershipId: string) {
    return this.removeFromCollection(KEYS.MEMBERSHIPS, membershipId);
  },

  async getAllTransactions(): Promise<Record<string, Transaction>> {
    return this.getCollectionData(KEYS.TRANSACTIONS);
  },

  async saveTransaction(transaction: Transaction) {
    return this.addToCollection(KEYS.TRANSACTIONS, transaction);
  },

  async getAllSettlements(): Promise<Record<string, Settlement>> {
    return this.getCollectionData(KEYS.SETTLEMENTS);
  },

  async saveSettlement(settlement: Settlement) {
    return this.addToCollection(KEYS.SETTLEMENTS, settlement);
  },

  // Invite operations
  async getAllInvites(): Promise<Record<string, Invite>> {
    return this.getCollectionData(KEYS.INVITES);
  },

  async saveInvite(invite: Invite) {
    return this.addToCollection(KEYS.INVITES, invite);
  },

  async getInviteByCode(code: string): Promise<Invite | null> {
    const invites = await this.getAllInvites();
    for (const invite of Object.values(invites)) {
      if (invite.code === code) {
        return invite;
      }
    }
    return null;
  },

  async getInvitesByGroup(groupId: string): Promise<Invite[]> {
    const invites = await this.getAllInvites();
    return Object.values(invites).filter(inv => inv.group_id === groupId);
  },

  // Clear all data (useful for logout or reset)
  async clearAllData() {
    await AsyncStorage.multiRemove(Object.values(KEYS));
  },
};
