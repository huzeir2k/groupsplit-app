import NetInfo from '@react-native-community/netinfo';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { storageService } from '../services/storage';
import { callServer, supabase } from '../services/supabase';
import { syncOnce, SyncResult } from '../services/sync';
import { isUpload, OutboxItem } from '../utils/changes';
import { useApp } from './AppContext';

const RETRY_MS = 30_000;

interface SyncContextType {
  /** False when the app was built without a Supabase project */
  available: boolean;
  /** How the last sync went, or null before the first one */
  lastResult: SyncResult | null;
  syncNow: () => Promise<SyncResult>;
  /** These resolve to an error message, or null when they worked */
  sendCode: (email: string) => Promise<string | null>;
  confirmCode: (email: string, code: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  retry: (item: OutboxItem) => Promise<void>;
  discard: (item: OutboxItem) => Promise<void>;
}

const SyncContext = createContext<SyncContextType | undefined>(undefined);

const OFFLINE_MESSAGE = "Couldn't reach the server. Check your connection and try again.";

function authMessage(error: { message: string; status?: number }): string {
  return error.status ? error.message : OFFLINE_MESSAGE;
}

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const { state, applyQuietly } = useApp();
  const accountId = state.isLoading ? undefined : state.account?.id;
  const waiting = state.outbox.filter(i => !i.error).length;
  const [lastResult, setLastResult] = useState<SyncResult | null>(null);

  // One sync at a time. Asking during a sync runs another one after it, so a
  // change made halfway through is never left behind.
  const running = useRef<Promise<SyncResult> | null>(null);
  const askedAgain = useRef(false);

  const syncNow = useCallback((): Promise<SyncResult> => {
    if (running.current) {
      askedAgain.current = true;
      return running.current;
    }
    const run = async (): Promise<SyncResult> => {
      let result: SyncResult = 'unreachable';
      do {
        askedAgain.current = false;
        try {
          // Read from storage: the caller may have signed in a moment ago
          const { account } = await storageService.read();
          if (!account) return 'signed_out';
          result = await syncOnce({
            accountId: account.id,
            read: storageService.read,
            apply: applyQuietly,
            call: callServer,
          });
        } catch (error) {
          console.warn('Sync failed', error);
          result = 'unreachable';
        }
      } while (askedAgain.current);
      setLastResult(result);
      return result;
    };
    running.current = run().finally(() => {
      running.current = null;
    });
    return running.current;
  }, [applyQuietly]);

  useEffect(() => {
    if (!supabase || !accountId) return;
    const client = supabase;
    syncNow();

    const stopNetInfo = NetInfo.addEventListener(info => {
      if (info.isConnected) syncNow();
    });
    // NetInfo misses reconnects in desktop Chrome
    const onOnline = () => syncNow();
    if (Platform.OS === 'web') window.addEventListener('online', onOnline);
    const appState = AppState.addEventListener('change', status => {
      if (status === 'active') {
        client.auth.startAutoRefresh();
        syncNow();
      } else {
        client.auth.stopAutoRefresh();
      }
    });
    // Row-level security limits these events to the account's own groups
    const channel = client
      .channel('my-groups')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'groups' }, () => {
        syncNow();
      })
      .subscribe();
    // Covers a missed event or a connection that came back unnoticed
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') syncNow();
    }, RETRY_MS);

    return () => {
      stopNetInfo();
      if (Platform.OS === 'web') window.removeEventListener('online', onOnline);
      appState.remove();
      client.removeChannel(channel);
      clearInterval(timer);
    };
  }, [accountId, syncNow]);

  useEffect(() => {
    if (supabase && accountId && waiting > 0) syncNow();
  }, [accountId, waiting, syncNow]);

  const value: SyncContextType = {
    available: !!supabase,
    lastResult,
    syncNow,

    sendCode: async email => {
      if (!supabase) return OFFLINE_MESSAGE;
      const { error } = await supabase.auth.signInWithOtp({ email });
      return error ? authMessage(error) : null;
    },

    confirmCode: async (email, code) => {
      if (!supabase) return OFFLINE_MESSAGE;
      const { data, error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' });
      if (error) return authMessage(error);
      if (!data.user) return 'Signing in failed. Please try again.';
      try {
        // Signing in as someone else must not mix two accounts' groups
        if (state.account && state.account.id !== data.user.id) await applyQuietly({ account: null });
        await applyQuietly({ account: { id: data.user.id, email } });
      } catch {
        return "Couldn't save your sign-in. Please try again.";
      }
      await syncNow();
      return null;
    },

    signOut: async () => {
      await applyQuietly({ account: null });
      setLastResult(null);
      await supabase?.auth.signOut({ scope: 'local' });
    },

    retry: async item => {
      await applyQuietly({ setOutboxError: { id: item.id } });
      await syncNow();
    },

    discard: async item => {
      // A group that never reached the server would disappear, so make it local again
      await applyQuietly(isUpload(item) ? { makeLocal: item.groupId } : { dequeue: [item.id] });
      await syncNow();
    },
  };

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync(): SyncContextType {
  const context = useContext(SyncContext);
  if (!context) throw new Error('useSync must be used within SyncProvider');
  return context;
}
