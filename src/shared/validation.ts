import { z } from 'zod';

export const sarcasmModeSchema = z.enum(['off', 'playful', 'dry', 'sarcastic', 'chaotic']);
export const presenceSchema = z.enum(['online', 'idle', 'dnd', 'offline']);
export const chatThemeSchema = z.enum([
  'obsidian',
  'nebula',
  'cyber_cyan',
  'velvet_rose',
  'solar_amber',
  'daylight',
]);
export const avatarArchetypeSchema = z.enum(['orb', 'prism', 'saturn', 'crystal', 'monolith']);
export const avatarAccessorySchema = z.enum(['none', 'halo', 'wings', 'orbiters', 'crown']);

const hexColorRegex = /^#[0-9a-fA-F]{6}$/;

export const avatarConfigSchema = z.object({
  archetype: avatarArchetypeSchema,
  primaryColor: z.string().regex(hexColorRegex, 'Use a 6-digit hex color'),
  accentColor: z.string().regex(hexColorRegex, 'Use a 6-digit hex color'),
  accessory: avatarAccessorySchema,
  glowIntensity: z.number().min(0.1).max(1.5),
});

export const signupSchema = z.object({
  email: z.string().trim().email('Valid email required').max(180),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'Username must be at least 3 characters')
    .max(24, 'Username max 24 characters')
    .regex(/^[a-z0-9_]+$/, 'Letters, numbers, and underscores only'),
  display_name: z.string().trim().min(2, 'Display name required').max(48),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(2, 'Email or username required').max(180),
  password: z.string().min(1, 'Password required').max(128),
});

export const onboardingSchema = z.object({
  display_name: z.string().trim().min(2).max(48),
  bio: z.string().trim().max(240),
  status_text: z.string().trim().max(80),
  sarcasm_default: sarcasmModeSchema,
  avatar_config: avatarConfigSchema,
  community_ids: z.array(z.string().min(1)).max(12),
});

export const profileUpdateSchema = z.object({
  display_name: z.string().trim().min(2, 'Display name must be at least 2 characters').max(48).optional(),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'Username must be at least 3 characters')
    .max(24, 'Username max 24 characters')
    .regex(/^[a-z0-9_]+$/, 'Letters, numbers, and underscores only')
    .optional(),
  bio: z.string().trim().max(240).optional(),
  status_text: z.string().trim().max(80).optional(),
  presence: presenceSchema.optional(),
  sarcasm_default: sarcasmModeSchema.optional(),
  avatar_config: avatarConfigSchema.optional(),
});

export const settingsUpdateSchema = z.object({
  theme_mode: z.enum(['dark', 'light']).optional(),
  reduced_motion: z.boolean().optional(),
  low_power_3d: z.boolean().optional(),
  push_enabled: z.boolean().optional(),
  sound_enabled: z.boolean().optional(),
  read_receipts_enabled: z.boolean().optional(),
  show_online_status: z.boolean().optional(),
  ai_replies_enabled: z.boolean().optional(),
});

export const createConversationSchema = z.object({
  type: z.enum(['direct', 'group']),
  title: z.string().trim().min(2).max(60).optional().nullable(),
  member_ids: z.array(z.string().min(1)).min(1, 'Select at least one person').max(25),
  sarcasm_mode: sarcasmModeSchema.optional(),
  chat_theme: chatThemeSchema.optional(),
});

export const updateConversationSchema = z.object({
  title: z.string().trim().min(2).max(60).optional(),
  sarcasm_mode: sarcasmModeSchema.optional(),
  chat_theme: chatThemeSchema.optional(),
  pinned_message_id: z.string().nullable().optional(),
});

export const messageMetadataSchema = z
  .object({
    duration_ms: z.number().min(0).max(600_000).optional(),
    waveform: z.array(z.number().min(0).max(1)).max(64).optional(),
    sticker_id: z.string().trim().min(1).max(64).optional(),
    call_mode: z.enum(['audio', 'video']).optional(),
    call_status: z.enum(['started', 'ended', 'missed']).optional(),
  })
  .nullable()
  .optional();

export const messageCreateSchema = z.object({
  body: z.string().trim().max(4000),
  message_type: z.enum(['text', 'voice', 'sticker', 'call']).optional(),
  metadata: messageMetadataSchema,
  reply_to_id: z.string().nullable().optional(),
  client_nonce: z.string().trim().max(80).nullable().optional(),
  attachment_ids: z.array(z.string().min(1)).max(4).optional(),
});

export const messageEditSchema = z.object({
  body: z.string().trim().min(1, 'Message cannot be empty').max(4000),
});

export const reactionToggleSchema = z.object({
  emoji: z.string().trim().min(1).max(32),
});

export const communityCreateSchema = z.object({
  name: z.string().trim().min(3).max(48),
  tagline: z.string().trim().min(4).max(100),
  description: z.string().trim().min(10).max(500),
  category: z.string().trim().min(2).max(32),
  visibility: z.enum(['public', 'invite_only']),
  planet_color: z.string().regex(hexColorRegex),
  accent_color: z.string().regex(hexColorRegex),
});

export const announcementCreateSchema = z.object({
  title: z.string().trim().min(3).max(120),
  body: z.string().trim().min(4).max(1500),
  pinned: z.boolean().optional(),
});

export const reportCreateSchema = z.object({
  target_type: z.enum(['message', 'user', 'community']),
  target_id: z.string().min(1),
  reason: z.string().trim().min(3).max(80),
  details: z.string().trim().max(1000).optional(),
});

export const reportResolveSchema = z.object({
  status: z.enum(['resolved', 'dismissed']),
  resolution_note: z.string().trim().min(2).max(400),
  delete_target_message: z.boolean().optional(),
});

export const wittyReplyRequestSchema = z.object({
  conversation_id: z.string().min(1),
  sarcasm_mode: sarcasmModeSchema,
  draft_hint: z.string().trim().max(300).optional(),
});
