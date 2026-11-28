import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { api } from './api';

let supabaseClient: SupabaseClient | null = null;
let initPromise: Promise<SupabaseClient | null> | null = null;

function createConfiguredClient(url: string, anonKey: string): SupabaseClient {
  return createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
}

export async function initSupabaseClient(): Promise<SupabaseClient | null> {
  if (supabaseClient) return supabaseClient;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const envUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
    const envAnon = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();
    if (envUrl && envAnon) {
      supabaseClient = createConfiguredClient(envUrl, envAnon);
      return supabaseClient;
    }

    try {
      const cfg = await api.getAuthConfig();
      if (cfg.supabase_enabled && cfg.supabase_url && cfg.supabase_anon_key) {
        supabaseClient = createConfiguredClient(cfg.supabase_url, cfg.supabase_anon_key);
        return supabaseClient;
      }
    } catch {
      // Fall back cleanly if config endpoint is unreachable
    }
    return null;
  })();

  return initPromise;
}

export function getSupabaseClient(): SupabaseClient | null {
  return supabaseClient;
}

export async function signOutSupabase(): Promise<void> {
  const client = supabaseClient ?? (await initSupabaseClient());
  if (client) {
    await client.auth.signOut().catch(() => {});
  }
}
