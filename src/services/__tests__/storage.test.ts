import AsyncStorage from '@react-native-async-storage/async-storage';
import { Transaction } from '../../types';
import { storageService } from '../storage';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const payment = (id: string): Transaction => ({
  id, group_id: 'g', user_id: 'a', to_user_id: 'b', amount: 5, method: 'cash', created_at: '2026-01-01T00:00:00.000Z',
});

beforeEach(() => AsyncStorage.clear());

describe('storageService', () => {
  it('keeps both of two simultaneous saves', async () => {
    await Promise.all([
      storageService.save({ put: { transactions: [payment('1')] } }),
      storageService.save({ put: { transactions: [payment('2')] } }),
    ]);
    expect(Object.keys((await storageService.load()).transactions)).toEqual(['1', '2']);
  });

  it('keeps working after a failed save', async () => {
    (AsyncStorage.multiSet as jest.Mock).mockRejectedValueOnce(new Error('disk full'));
    await expect(storageService.save({ put: { transactions: [payment('1')] } })).rejects.toThrow('disk full');
    await storageService.save({ put: { transactions: [payment('2')] } });
    expect(Object.keys((await storageService.load()).transactions)).toEqual(['2']);
  });

  it('rejects instead of returning empty data when saved data is unreadable', async () => {
    await AsyncStorage.setItem('@groupsplit/expenses', '{broken');
    await expect(storageService.load()).rejects.toThrow();
    expect(await AsyncStorage.getItem('@groupsplit/expenses')).toBe('{broken');
  });

  it('replaces the old splits when an expense is saved again', async () => {
    const split = (id: string) => ({ id, expense_id: 'e', user_id: 'a', share_amount: 1 });
    await storageService.save({ put: { splits: [split('old'), { ...split('other'), expense_id: 'x' }] } });
    await storageService.save({ clearSplitsOf: ['e'], put: { splits: [split('new')] } });
    expect(Object.keys((await storageService.load()).splits)).toEqual(['other', 'new']);
  });
});
