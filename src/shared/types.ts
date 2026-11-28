export type SarcasmMode = 'off' | 'playful' | 'dry' | 'sarcastic' | 'chaotic';

export type PlatformRole = 'member' | 'moderator' | 'admin';

export type CommunityRole = 'owner' | 'admin' | 'moderator' | 'member';

export type PresenceStatus = 'online' | 'idle' | 'dnd' | 'offline';

export type ConversationType = 'direct' | 'group' | 'community_channel';

export type ChatThemeId = 'obsidian' | 'nebula' | 'cyber_cyan' | 'velvet_rose' | 'solar_amber' | 'daylight';

export type AvatarArchetype = 'orb' | 'prism' | 'saturn' | 'crystal' | 'monolith';

export type AvatarAccessory = 'none' | 'halo' | 'wings' | 'orbiters' | 'crown';

export interface AvatarConfig {
  archetype: AvatarArchetype;
  primaryColor: string;
  accentColor: string;
  accessory: AvatarAccessory;
  glowIntensity: number;
}

export interface Profile {
  id: string;
  username: string;
  display_name: string;
  bio: string;
  avatar_url: string | null;
  avatar_config: AvatarConfig;
  status_text: string;
  presence: PresenceStatus;
  sarcasm_default: SarcasmMode;
  platform_role: PlatformRole;
  onboarding_completed: boolean;
  email_verified: boolean;
  created_at: string;
}

export interface UserSettings {
  user_id: string;
  theme_mode: 'dark' | 'light';
  reduced_motion: boolean;
  low_power_3d: boolean;
  push_enabled: boolean;
  sound_enabled: boolean;
  read_receipts_enabled: boolean;
  show_online_status: boolean;
  ai_replies_enabled: boolean;
}

export interface Community {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  category: string;
  visibility: 'public' | 'invite_only';
  planet_color: string;
  accent_color: string;
  orbit_radius: number;
  orbit_speed: number;
  planet_size: number;
  member_count: number;
  online_count: number;
  owner_id: string;
  is_member?: boolean;
  my_role?: CommunityRole | null;
  default_conversation_id?: string | null;
  created_at: string;
}

export interface CommunityAnnouncement {
  id: string;
  community_id: string;
  author_id: string;
  author_username: string;
  author_display_name: string;
  title: string;
  body: string;
  pinned: boolean;
  created_at: string;
}

export interface ConversationMember {
  user_id: string;
  username: string;
  display_name: string;
  presence: PresenceStatus;
  avatar_config: AvatarConfig;
  role: 'owner' | 'admin' | 'moderator' | 'member';
  last_read_at: string;
}

export interface Conversation {
  id: string;
  type: ConversationType;
  title: string | null;
  community_id: string | null;
  community_name?: string | null;
  chat_theme: ChatThemeId;
  sarcasm_mode: SarcasmMode;
  pinned_message_id: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  unread_count: number;
  members: ConversationMember[];
  last_message: Message | null;
}

export interface MessageAttachment {
  id: string;
  message_id: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  url: string;
}

export interface MessageReaction {
  emoji: string;
  count: number;
  reacted_by_me: boolean;
  user_ids: string[];
}

export type MessageType = 'text' | 'voice' | 'sticker' | 'call';

export interface MessageMetadata {
  duration_ms?: number;
  waveform?: number[];
  sticker_id?: string;
  call_mode?: 'audio' | 'video';
  call_status?: 'started' | 'ended' | 'missed';
}

export type CallMode = 'audio' | 'video';

export interface CallParticipant {
  user_id: string;
  username: string;
  display_name: string;
  avatar_config: AvatarConfig;
  muted: boolean;
  video_enabled: boolean;
  joined_at: string;
}

export interface ActiveCallState {
  call_id: string;
  conversation_id: string;
  conversation_title: string;
  mode: CallMode;
  started_by: string;
  started_at: string;
  participants: CallParticipant[];
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_username: string;
  sender_display_name: string;
  sender_avatar_config: AvatarConfig;
  body: string;
  message_type: MessageType;
  metadata: MessageMetadata | null;
  reply_to_id: string | null;
  reply_preview: {
    id: string;
    sender_display_name: string;
    body: string;
  } | null;
  client_nonce: string | null;
  edited_at: string | null;
  deleted_at: string | null;
  is_pinned: boolean;
  created_at: string;
  reactions: MessageReaction[];
  attachments: MessageAttachment[];
  pending?: boolean;
}

export interface FriendRecord {
  user_id: string;
  username: string;
  display_name: string;
  bio: string;
  status_text: string;
  presence: PresenceStatus;
  avatar_config: AvatarConfig;
  sarcasm_default: SarcasmMode;
  relation: 'friend' | 'incoming' | 'outgoing' | 'none';
  request_id?: string;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  type: 'message' | 'friend_request' | 'friend_accepted' | 'community_announcement' | 'mention' | 'moderation';
  title: string;
  body: string;
  link_path: string;
  is_read: boolean;
  created_at: string;
}

export interface ContentReport {
  id: string;
  reporter_id: string;
  reporter_username: string;
  target_type: 'message' | 'user' | 'community';
  target_id: string;
  reason: string;
  details: string;
  status: 'open' | 'resolved' | 'dismissed';
  resolved_by: string | null;
  resolution_note: string | null;
  created_at: string;
  resolved_at: string | null;
}

export interface AuditLogEntry {
  id: string;
  actor_id: string;
  actor_username: string;
  action: string;
  target_type: string;
  target_id: string;
  metadata_json: string;
  created_at: string;
}

export interface WittyReplyOption {
  id: string;
  text: string;
  tone: SarcasmMode;
  rationale: string;
}

export interface WittyReplyResponse {
  suggestions: WittyReplyOption[];
  provider: 'gemini-4-hydrogen' | 'local-fallback';
  sarcasm_mode: SarcasmMode;
}

export interface SearchResults {
  users: Profile[];
  communities: Community[];
  messages: Array<{
    id: string;
    conversation_id: string;
    conversation_title: string;
    sender_display_name: string;
    body: string;
    created_at: string;
  }>;
}
