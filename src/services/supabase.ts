import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import 'react-native-url-polyfill/auto';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;

// Web pages are also rendered once at build time, where there is no browser storage
const isServer = Platform.OS === 'web' && typeof window === 'undefined';

/** Null when no project is set up. The app then works with local groups only. */
export const supabase: SupabaseClient | null =
  url && key && !isServer
    ? createClient(url, key, {
        auth: {
          storage: AsyncStorage,
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false,
        },
      })
    : null;

export type Reply<T> =
  | { kind: 'ok'; data: T }
  /** The server understood and said no. Sending it again won't help. */
  | { kind: 'refused'; message: string }
  /** No connection, or a problem that may go away. Worth trying again later. */
  | { kind: 'unreachable' }
  | { kind: 'signed_out' };

const REFUSED_BY_FUNCTION = 'P0001';

export async function callServer<T>(name: string, args: Record<string, unknown> = {}): Promise<Reply<T>> {
  if (!supabase) return { kind: 'unreachable' };
  try {
    const { data: auth } = await supabase.auth.getSession();
    if (!auth.session) return { kind: 'signed_out' };
    const { data, error, status } = await supabase.rpc(name, args);
    if (!error) return { kind: 'ok', data: data as T };
    if (status === 401) return { kind: 'signed_out' };
    if (error.code === REFUSED_BY_FUNCTION) return { kind: 'refused', message: error.message };
    console.warn(`${name} failed`, error.code, error.message);
    // Postgres classes 22 and 23: the data itself is not acceptable
    if (/^2[23]/.test(error.code)) {
      return { kind: 'refused', message: "The server didn't accept this change." };
    }
    return { kind: 'unreachable' };
  } catch {
    return { kind: 'unreachable' };
  }
}
