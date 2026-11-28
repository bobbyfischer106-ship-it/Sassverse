import type {
  AvatarConfig,
  Community,
  Conversation,
  Message,
  Profile,
  UserSettings,
} from '../shared/types';
import type { AuthResponse } from './api';

const STORAGE_KEY_USER = 'sassverse_local_profile';
const STORAGE_KEY_SETTINGS = 'sassverse_local_settings';
const STORAGE_KEY_CONVS = 'sassverse_local_conversations';
const STORAGE_KEY_MSGS_PREFIX = 'sassverse_local_msgs_';

export const DEFAULT_AVATAR: AvatarConfig = {
  archetype: 'orb',
  primaryColor: '#8b5cf6',
  accentColor: '#22d3ee',
  accessory: 'halo',
  glowIntensity: 0.9,
};

export const DEFAULT_COMMUNITIES: Community[] = [
  {
    id: 'comm-roast',
    slug: 'nebula-roasting-club',
    name: 'Nebula Roasting Club',
    tagline: 'Where stars burn and comets get humbled.',
    description: 'High-energy witty banters, creative roasts, and observational cosmos comedy.',
    category: 'Roast',
    visibility: 'public',
    planet_color: '#ec4899',
    accent_color: '#f43f5e',
    orbit_radius: 7.2,
    orbit_speed: 0.12,
    planet_size: 1.1,
    owner_id: 'user-nova',
    created_at: new Date(Date.now() - 864000000).toISOString(),
    member_count: 24,
    online_count: 8,
    is_member: true,
    my_role: 'member',
  },
  {
    id: 'comm-dry',
    slug: 'dry-wit-syndicate',
    name: 'Dry Wit Syndicate',
    tagline: 'British comedy meets deep-space minimalism.',
    description: 'Understated irony, quiet burns, and sophisticated interstellar deadpan.',
    category: 'Humor',
    visibility: 'public',
    planet_color: '#3b82f6',
    accent_color: '#06b6d4',
    orbit_radius: 11.4,
    orbit_speed: 0.08,
    planet_size: 1.25,
    owner_id: 'user-kaia',
    created_at: new Date(Date.now() - 864000000).toISOString(),
    member_count: 18,
    online_count: 6,
    is_member: true,
    my_role: 'member',
  },
  {
    id: 'comm-chaotic',
    slug: 'chaos-engineers',
    name: 'Chaos Engineers',
    tagline: 'Breaking staging on purpose since Tuesday.',
    description: 'Nocturnal debuggers turning production postmortems into stand-up sets.',
    category: 'Tech',
    visibility: 'public',
    planet_color: '#f59e0b',
    accent_color: '#8b5cf6',
    orbit_radius: 15.2,
    orbit_speed: 0.05,
    planet_size: 1.0,
    owner_id: 'user-vex',
    created_at: new Date(Date.now() - 864000000).toISOString(),
    member_count: 32,
    online_count: 12,
    is_member: true,
    my_role: 'member',
  },
];

export function getClientSettings(): UserSettings {
  if (typeof window === 'undefined') {
    return {
      user_id: 'local-user',
      theme_mode: 'dark',
      reduced_motion: false,
      low_power_3d: false,
      push_enabled: true,
      sound_enabled: true,
      read_receipts_enabled: true,
      show_online_status: true,
      ai_replies_enabled: true,
    };
  }
  const raw = localStorage.getItem(STORAGE_KEY_SETTINGS);
  if (raw) {
    try {
      return JSON.parse(raw) as UserSettings;
    } catch {}
  }
  const defaults: UserSettings = {
    user_id: 'local-user',
    theme_mode: 'dark',
    reduced_motion: false,
    low_power_3d: false,
    push_enabled: true,
    sound_enabled: true,
    read_receipts_enabled: true,
    show_online_status: true,
    ai_replies_enabled: true,
  };
  localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(defaults));
  return defaults;
}

export function saveClientSettings(settings: UserSettings): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
  }
}

export function getClientProfile(): Profile | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem(STORAGE_KEY_USER);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Profile;
  } catch {
    return null;
  }
}

export function saveClientProfile(profile: Profile): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(profile));
  }
}

export function clientSignup(data: {
  email: string;
  username: string;
  display_name: string;
}): AuthResponse {
  const cleanUser = data.username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_') || 'explorer';
  const profile: Profile = {
    id: `local-${cleanUser}`,
    username: cleanUser,
    display_name: data.display_name.trim() || cleanUser,
    bio: 'Orbit explorer in SASSVERSE.',
    avatar_url: null,
    avatar_config: DEFAULT_AVATAR,
    status_text: 'Calibrating orbit',
    presence: 'online',
    sarcasm_default: 'playful',
    platform_role: 'member',
    onboarding_completed: true,
    email_verified: true,
    created_at: new Date().toISOString(),
  };

  const settings = getClientSettings();
  settings.user_id = profile.id;
  saveClientProfile(profile);
  saveClientSettings(settings);

  return {
    token: `local-token-${profile.id}`,
    profile,
    settings,
    auth_provider: 'local',
  };
}

export function clientLogin(identifier: string): AuthResponse {
  const existing = getClientProfile();
  const clean = identifier.trim().toLowerCase();
  if (existing && existing.username === clean) {
    return {
      token: `local-token-${existing.id}`,
      profile: existing,
      settings: getClientSettings(),
      auth_provider: 'local',
    };
  }

  const username = clean.includes('@') ? clean.split('@')[0] : clean;
  return clientSignup({
    email: clean.includes('@') ? clean : `${clean}@sassverse.orbit`,
    username,
    display_name: username.charAt(0).toUpperCase() + username.slice(1),
  });
}

export function getClientConversations(profile: Profile): Conversation[] {
  if (typeof window === 'undefined') return [];
  const raw = localStorage.getItem(STORAGE_KEY_CONVS);
  if (raw) {
    try {
      return JSON.parse(raw) as Conversation[];
    } catch {}
  }

  const seeded: Conversation[] = [
    {
      id: 'conv-comm-roast',
      type: 'community_channel',
      title: 'Nebula Roasting Club · Main Deck',
      community_id: 'comm-roast',
      chat_theme: 'nebula',
      sarcasm_mode: 'sarcastic',
      created_by: 'user-nova',
      pinned_message_id: null,
      created_at: new Date(Date.now() - 3600000).toISOString(),
      updated_at: new Date().toISOString(),
      unread_count: 0,
      last_message: {
        id: 'msg-init-1',
        conversation_id: 'conv-comm-roast',
        sender_id: 'user-nova',
        sender_username: 'nova',
        sender_display_name: 'Nova Vance',
        sender_avatar_config: DEFAULT_AVATAR,
        body: 'Welcome to SASSVERSE orbit! Calibration active.',
        message_type: 'text',
        metadata: null,
        reply_to_id: null,
        reply_preview: null,
        client_nonce: null,
        is_pinned: false,
        created_at: new Date(Date.now() - 1800000).toISOString(),
        edited_at: null,
        deleted_at: null,
        reactions: [],
        attachments: [],
      },
      members: [
        {
          user_id: profile.id,
          username: profile.username,
          display_name: profile.display_name,
          avatar_config: profile.avatar_config,
          role: 'member',
          last_read_at: new Date().toISOString(),
          presence: 'online',
        },
      ],
    },
    {
      id: 'conv-comm-dry',
      type: 'community_channel',
      title: 'Dry Wit Syndicate · Main Deck',
      community_id: 'comm-dry',
      chat_theme: 'cyber_cyan',
      sarcasm_mode: 'dry',
      created_by: 'user-kaia',
      pinned_message_id: null,
      created_at: new Date(Date.now() - 3600000).toISOString(),
      updated_at: new Date().toISOString(),
      unread_count: 0,
      last_message: null,
      members: [
        {
          user_id: profile.id,
          username: profile.username,
          display_name: profile.display_name,
          avatar_config: profile.avatar_config,
          role: 'member',
          last_read_at: new Date().toISOString(),
          presence: 'online',
        },
      ],
    },
  ];

  localStorage.setItem(STORAGE_KEY_CONVS, JSON.stringify(seeded));
  return seeded;
}

export function getClientMessages(conversationId: string): Message[] {
  if (typeof window === 'undefined') return [];
  const raw = localStorage.getItem(`${STORAGE_KEY_MSGS_PREFIX}${conversationId}`);
  if (raw) {
    try {
      return JSON.parse(raw) as Message[];
    } catch {}
  }

  const initial: Message[] = [
    {
      id: `msg-${conversationId}-1`,
      conversation_id: conversationId,
      sender_id: 'user-nova',
      sender_username: 'nova',
      sender_display_name: 'Nova Vance',
      sender_avatar_config: DEFAULT_AVATAR,
      body: 'Welcome to this orbit channel! Say hi or test out a witty roast.',
      message_type: 'text',
      metadata: null,
      reply_to_id: null,
      reply_preview: null,
      client_nonce: null,
      is_pinned: false,
      created_at: new Date(Date.now() - 600000).toISOString(),
      edited_at: null,
      deleted_at: null,
      reactions: [{ emoji: '✨', count: 1, reacted_by_me: false, user_ids: ['user-nova'] }],
      attachments: [],
    },
  ];

  localStorage.setItem(`${STORAGE_KEY_MSGS_PREFIX}${conversationId}`, JSON.stringify(initial));
  return initial;
}

export function saveClientMessage(conversationId: string, msg: Message): void {
  if (typeof window === 'undefined') return;
  const current = getClientMessages(conversationId);
  current.push(msg);
  localStorage.setItem(`${STORAGE_KEY_MSGS_PREFIX}${conversationId}`, JSON.stringify(current));
}
