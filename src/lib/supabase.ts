import type { SupabaseClient } from '@supabase/supabase-js';

export async function initSupabaseClient(): Promise<SupabaseClient | null> {
  return null;
}

export function getSupabaseClient(): SupabaseClient | null {
  return null;
}

export async function signOutSupabase(): Promise<void> {
  // Local auth session clear
}
