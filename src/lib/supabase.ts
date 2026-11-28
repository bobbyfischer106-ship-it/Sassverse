import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let supabaseClient: SupabaseClient | null = null;
let initPromise: Promise<SupabaseClient | null> | null = null;

export async function initSupabaseClient(): Promise<SupabaseClient | null> {
  if (supabaseClient) return supabaseClient;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    // 1. Check Vite env variables
    const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
    const envAnon = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

    let url = envUrl;
    let anonKey = envAnon;

    // 2. If not in Vite env, query backend auth config
    if (!url || !anonKey) {
      try {
        const res = await fetch('/api/auth/config');
        if (res.ok) {
          const cfg = (await res.json()) as {
            supabase_enabled?: boolean;
            supabase_url?: string | null;
            supabase_anon_key?: string | null;
          };
          if (cfg.supabase_enabled && cfg.supabase_url && cfg.supabase_anon_key) {
            url = cfg.supabase_url;
            anonKey = cfg.supabase_anon_key;
          }
        }
      } catch {
        // network or serverless error
      }
    }

    if (url && anonKey) {
      supabaseClient = createClient(url, anonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      });
      return supabaseClient;
    }

    return null;
  })();

  return initPromise;
}

export function getSupabaseClient(): SupabaseClient | null {
  return supabaseClient;
}

export async function signOutSupabase(): Promise<void> {
  if (supabaseClient) {
    try {
      await supabaseClient.auth.signOut();
    } catch {
      // ignore
    }
  }
}
