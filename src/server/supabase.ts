import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { nowIso } from './db.ts';
import type { AvatarConfig, Profile, UserSettings } from '../shared/types.ts';

export interface PublicSupabaseConfig {
  enabled: boolean;
  url: string | null;
  anonKey: string | null;
}

export interface VerifiedSupabaseUser {
  id: string;
  email: string;
  emailConfirmed: boolean;
  userMetadata: Record<string, unknown>;
}

let cachedAnonClient: { key: string; client: SupabaseClient } | null = null;
let cachedAdminClient: { key: string; client: SupabaseClient } | null = null;

export function getPublicSupabaseConfig(): PublicSupabaseConfig {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const anonKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  if (
    !url ||
    !anonKey ||
    url.includes('placeholder') ||
    url.includes('your-supabase') ||
    !url.startsWith('http')
  ) {
    return { enabled: false, url: null, anonKey: null };
  }
  return { enabled: true, url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  return getPublicSupabaseConfig().enabled;
}

export function getSupabasePublicClient(): SupabaseClient | null {
  const cfg = getPublicSupabaseConfig();
  if (!cfg.enabled || !cfg.url || !cfg.anonKey) return null;
  const cacheKey = `${cfg.url}|${cfg.anonKey}`;
  if (!cachedAnonClient || cachedAnonClient.key !== cacheKey) {
    cachedAnonClient = {
      key: cacheKey,
      client: createClient(cfg.url, cfg.anonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      }),
    };
  }
  return cachedAnonClient.client;
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  const cfg = getPublicSupabaseConfig();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!cfg.url || !serviceKey) return null;
  const cacheKey = `${cfg.url}|${serviceKey}`;
  if (!cachedAdminClient || cachedAdminClient.key !== cacheKey) {
    cachedAdminClient = {
      key: cacheKey,
      client: createClient(cfg.url, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      }),
    };
  }
  return cachedAdminClient.client;
}

function getVerificationClient(): SupabaseClient | null {
  return getSupabaseAdminClient() ?? getSupabasePublicClient();
}

export async function verifySupabaseAccessToken(
  token: string,
): Promise<VerifiedSupabaseUser | null> {
  const client = getVerificationClient();
  if (!client || !token) return null;
  try {
    const { data, error } = await client.auth.getUser(token);
    if (error || !data?.user?.id || !data.user.email) {
      return null;
    }
    return toVerifiedUser(data.user);
  } catch {
    return null;
  }
}

export function toVerifiedUser(user: User): VerifiedSupabaseUser {
  return {
    id: user.id,
    email: user.email ?? '',
    emailConfirmed: Boolean(user.email_confirmed_at || user.confirmed_at),
    userMetadata: (user.user_metadata ?? {}) as Record<string, unknown>,
  };
}

function sanitizeUsernameCandidate(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (cleaned.length >= 3) {
    return cleaned.slice(0, 24);
  }
  return `orbit_${cleaned || 'user'}`.slice(0, 24);
}

function resolveUniqueUsername(db: DatabaseSync, preferred: string, email: string): string {
  const base = sanitizeUsernameCandidate(preferred || email.split('@')[0] || 'orbit_user');
  const existing = db.prepare('SELECT id FROM users WHERE LOWER(username) = ?').get(base);
  if (!existing) return base;

  for (let i = 0; i < 6; i++) {
    const suffix = crypto.randomBytes(2).toString('hex');
    const candidate = `${base.slice(0, 19)}_${suffix}`;
    if (!db.prepare('SELECT id FROM users WHERE LOWER(username) = ?').get(candidate)) {
      return candidate;
    }
  }
  return `u_${crypto.randomBytes(4).toString('hex')}`;
}

const DEFAULT_AVATAR: AvatarConfig = {
  archetype: 'orb',
  primaryColor: '#8b5cf6',
  accentColor: '#22d3ee',
  accessory: 'halo',
  glowIntensity: 0.9,
};

export function syncSupabaseUserToLocalDb(
  db: DatabaseSync,
  supaUser: VerifiedSupabaseUser,
): Record<string, unknown> {
  const normEmail = supaUser.email.toLowerCase();
  const byId = db.prepare('SELECT * FROM users WHERE id = ?').get(supaUser.id) as
    | Record<string, unknown>
    | undefined;

  if (byId) {
    if (supaUser.emailConfirmed && Number(byId.email_verified) === 0) {
      db.prepare('UPDATE users SET email_verified = 1 WHERE id = ?').run(supaUser.id);
      return db.prepare('SELECT * FROM users WHERE id = ?').get(supaUser.id) as Record<
        string,
        unknown
      >;
    }
    return byId;
  }

  const byEmail = db
    .prepare('SELECT * FROM users WHERE LOWER(email) = ?')
    .get(normEmail) as Record<string, unknown> | undefined;

  if (byEmail) {
    if (supaUser.emailConfirmed && Number(byEmail.email_verified) === 0) {
      db.prepare('UPDATE users SET email_verified = 1 WHERE id = ?').run(String(byEmail.id));
      return db.prepare('SELECT * FROM users WHERE id = ?').get(String(byEmail.id)) as Record<
        string,
        unknown
      >;
    }
    return byEmail;
  }

  const metaUsername =
    typeof supaUser.userMetadata.username === 'string' ? supaUser.userMetadata.username : '';
  const metaDisplay =
    typeof supaUser.userMetadata.display_name === 'string'
      ? supaUser.userMetadata.display_name
      : typeof supaUser.userMetadata.full_name === 'string'
        ? supaUser.userMetadata.full_name
        : normEmail.split('@')[0] || 'Orbit Traveler';

  const username = resolveUniqueUsername(db, metaUsername, normEmail);
  const displayName = metaDisplay.trim().slice(0, 48) || username;
  const createdAt = nowIso();

  db.prepare(
    `INSERT INTO users (
      id, email, username, display_name, password_hash, bio, avatar_url,
      avatar_config_json, status_text, presence, sarcasm_default, platform_role,
      onboarding_completed, email_verified, created_at
    ) VALUES (?, ?, ?, ?, '!supabase-managed!', '', NULL, ?, 'Just landed in SASSVERSE', 'online', 'playful', 'member', 0, ?, ?)`,
  ).run(
    supaUser.id,
    normEmail,
    username,
    displayName,
    JSON.stringify(DEFAULT_AVATAR),
    supaUser.emailConfirmed ? 1 : 0,
    createdAt,
  );

  db.prepare('INSERT OR IGNORE INTO user_settings (user_id) VALUES (?)').run(supaUser.id);

  return db.prepare('SELECT * FROM users WHERE id = ?').get(supaUser.id) as Record<string, unknown>;
}

export async function mirrorProfileToSupabase(
  profile: Profile,
  settings?: UserSettings,
): Promise<void> {
  const admin = getSupabaseAdminClient();
  if (!admin) return;
  try {
    await admin.from('profiles').upsert({
      id: profile.id,
      username: profile.username,
      display_name: profile.display_name,
      bio: profile.bio,
      avatar_url: profile.avatar_url,
      avatar_config: profile.avatar_config,
      status_text: profile.status_text,
      presence: profile.presence,
      sarcasm_default: profile.sarcasm_default,
      platform_role: profile.platform_role,
      onboarding_completed: profile.onboarding_completed,
    });
    if (settings) {
      await admin.from('user_settings').upsert({
        user_id: profile.id,
        theme_mode: settings.theme_mode,
        reduced_motion: settings.reduced_motion,
        low_power_3d: settings.low_power_3d,
        push_enabled: settings.push_enabled,
        sound_enabled: settings.sound_enabled,
        read_receipts_enabled: settings.read_receipts_enabled,
        show_online_status: settings.show_online_status,
        ai_replies_enabled: settings.ai_replies_enabled,
      });
    }
  } catch {
    // Best-effort sync to Supabase Postgres when tables are provisioned
  }
}
