import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword } from './auth.ts';
import type {
  AuditLogEntry,
  AvatarConfig,
  Community,
  CommunityAnnouncement,
  CommunityRole,
  ContentReport,
  Conversation,
  ConversationMember,
  FriendRecord,
  Message,
  MessageAttachment,
  MessageMetadata,
  MessageReaction,
  MessageType,
  NotificationItem,
  PlatformRole,
  PresenceStatus,
  Profile,
  SarcasmMode,
  UserSettings,
} from '../shared/types.ts';

export function newId(): string {
  return crypto.randomUUID();
}

export function nowIso(): string {
  return new Date().toISOString();
}

const DEFAULT_AVATAR: AvatarConfig = {
  archetype: 'orb',
  primaryColor: '#8b5cf6',
  accentColor: '#22d3ee',
  accessory: 'halo',
  glowIntensity: 0.9,
};

let singletonDb: DatabaseSync | null = null;

export function openDatabase(dbPath?: string): DatabaseSync {
  if (!dbPath && singletonDb) {
    return singletonDb;
  }
  const isServerless = Boolean(
    process.env.VERCEL ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.LAMBDA_TASK_ROOT
  );
  const defaultDir = isServerless ? '/tmp' : path.resolve(process.cwd(), '.data');
  const target = dbPath ?? path.resolve(defaultDir, 'sassverse.db');
  if (target !== ':memory:') {
    try {
      fs.mkdirSync(path.dirname(target), { recursive: true });
    } catch {
      // directory already exists
    }
  }
  const db = new DatabaseSync(target);
  db.exec('PRAGMA foreign_keys = ON;');
  if (target !== ':memory:') {
    try {
      db.exec('PRAGMA journal_mode = WAL;');
    } catch {
      // ignore WAL pragma failure on ephemeral filesystem
    }
  }
  initSchema(db);
  seedUniverseIfEmpty(db);
  if (!dbPath) {
    singletonDb = db;
  }
  return db;
}

export function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      bio TEXT NOT NULL DEFAULT '',
      avatar_url TEXT,
      avatar_config_json TEXT NOT NULL,
      status_text TEXT NOT NULL DEFAULT '',
      presence TEXT NOT NULL DEFAULT 'online',
      sarcasm_default TEXT NOT NULL DEFAULT 'playful',
      platform_role TEXT NOT NULL DEFAULT 'member',
      onboarding_completed INTEGER NOT NULL DEFAULT 0,
      email_verified INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_settings (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      theme_mode TEXT NOT NULL DEFAULT 'dark',
      reduced_motion INTEGER NOT NULL DEFAULT 0,
      low_power_3d INTEGER NOT NULL DEFAULT 0,
      push_enabled INTEGER NOT NULL DEFAULT 1,
      sound_enabled INTEGER NOT NULL DEFAULT 1,
      read_receipts_enabled INTEGER NOT NULL DEFAULT 1,
      show_online_status INTEGER NOT NULL DEFAULT 1,
      ai_replies_enabled INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS communities (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      visibility TEXT NOT NULL DEFAULT 'public',
      planet_color TEXT NOT NULL,
      accent_color TEXT NOT NULL,
      orbit_radius REAL NOT NULL,
      orbit_speed REAL NOT NULL,
      planet_size REAL NOT NULL,
      owner_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS community_members (
      community_id TEXT NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL DEFAULT 'member',
      joined_at TEXT NOT NULL,
      PRIMARY KEY (community_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS community_announcements (
      id TEXT PRIMARY KEY,
      community_id TEXT NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
      author_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      pinned INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      title TEXT,
      community_id TEXT REFERENCES communities(id) ON DELETE CASCADE,
      chat_theme TEXT NOT NULL DEFAULT 'obsidian',
      sarcasm_mode TEXT NOT NULL DEFAULT 'playful',
      pinned_message_id TEXT,
      created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS conversation_members (
      conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL DEFAULT 'member',
      last_read_at TEXT NOT NULL,
      joined_at TEXT NOT NULL,
      PRIMARY KEY (conversation_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      message_type TEXT NOT NULL DEFAULT 'text',
      metadata_json TEXT,
      reply_to_id TEXT REFERENCES messages(id) ON DELETE SET NULL,
      client_nonce TEXT,
      edited_at TEXT,
      deleted_at TEXT,
      is_pinned INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_messages_nonce
      ON messages(conversation_id, sender_id, client_nonce)
      WHERE client_nonce IS NOT NULL;

    CREATE INDEX IF NOT EXISTS idx_messages_conv_created
      ON messages(conversation_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS message_reactions (
      message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      emoji TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (message_id, user_id, emoji)
    );

    CREATE TABLE IF NOT EXISTS message_attachments (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      message_id TEXT REFERENCES messages(id) ON DELETE CASCADE,
      uploader_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      file_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      data_base64 TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS friend_requests (
      id TEXT PRIMARY KEY,
      from_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      to_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL,
      UNIQUE(from_user_id, to_user_id)
    );

    CREATE TABLE IF NOT EXISTS user_blocks (
      blocker_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      blocked_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (blocker_id, blocked_id)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      link_path TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS content_reports (
      id TEXT PRIMARY KEY,
      reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      reason TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open',
      resolved_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      resolution_note TEXT,
      created_at TEXT NOT NULL,
      resolved_at TEXT
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      metadata_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  const msgColumns = db.prepare('PRAGMA table_info(messages)').all() as Array<{ name: string }>;
  const colNames = new Set(msgColumns.map((c) => c.name));
  if (!colNames.has('message_type')) {
    db.exec("ALTER TABLE messages ADD COLUMN message_type TEXT NOT NULL DEFAULT 'text';");
  }
  if (!colNames.has('metadata_json')) {
    db.exec('ALTER TABLE messages ADD COLUMN metadata_json TEXT;');
  }
}

function parseAvatarConfig(json: string): AvatarConfig {
  try {
    return JSON.parse(json) as AvatarConfig;
  } catch {
    return DEFAULT_AVATAR;
  }
}

export function rowToProfile(row: Record<string, unknown>): Profile {
  return {
    id: String(row.id),
    username: String(row.username),
    display_name: String(row.display_name),
    bio: String(row.bio ?? ''),
    avatar_url: row.avatar_url ? String(row.avatar_url) : null,
    avatar_config: parseAvatarConfig(String(row.avatar_config_json ?? '{}')),
    status_text: String(row.status_text ?? ''),
    presence: String(row.presence ?? 'online') as PresenceStatus,
    sarcasm_default: String(row.sarcasm_default ?? 'playful') as SarcasmMode,
    platform_role: String(row.platform_role ?? 'member') as PlatformRole,
    onboarding_completed: Boolean(row.onboarding_completed),
    email_verified: Boolean(row.email_verified),
    created_at: String(row.created_at),
  };
}

export function getUserSettings(db: DatabaseSync, userId: string): UserSettings {
  const row = db.prepare('SELECT * FROM user_settings WHERE user_id = ?').get(userId) as
    | Record<string, unknown>
    | undefined;
  if (!row) {
    db.prepare('INSERT OR IGNORE INTO user_settings (user_id) VALUES (?)').run(userId);
    return {
      user_id: userId,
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
  return {
    user_id: String(row.user_id),
    theme_mode: (row.theme_mode === 'light' ? 'light' : 'dark'),
    reduced_motion: Boolean(row.reduced_motion),
    low_power_3d: Boolean(row.low_power_3d),
    push_enabled: Boolean(row.push_enabled),
    sound_enabled: Boolean(row.sound_enabled),
    read_receipts_enabled: Boolean(row.read_receipts_enabled),
    show_online_status: Boolean(row.show_online_status),
    ai_replies_enabled: Boolean(row.ai_replies_enabled),
  };
}

export function isBlockedBetween(db: DatabaseSync, userA: string, userB: string): boolean {
  const row = db
    .prepare(
      `SELECT 1 AS found FROM user_blocks
       WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)
       LIMIT 1`,
    )
    .get(userA, userB, userB, userA);
  return Boolean(row);
}

export function getCommunityRole(
  db: DatabaseSync,
  communityId: string,
  userId: string,
): CommunityRole | null {
  const row = db
    .prepare('SELECT role FROM community_members WHERE community_id = ? AND user_id = ?')
    .get(communityId, userId) as { role?: string } | undefined;
  return (row?.role as CommunityRole) ?? null;
}

export function listCommunitiesForUser(db: DatabaseSync, viewerId: string | null): Community[] {
  const rows = db
    .prepare(
      `SELECT c.*,
              (SELECT COUNT(*) FROM community_members cm WHERE cm.community_id = c.id) AS member_count,
              (SELECT COUNT(*) FROM community_members cm2
               JOIN users u ON u.id = cm2.user_id
               WHERE cm2.community_id = c.id AND u.presence != 'offline') AS online_count,
              (SELECT cv.id FROM conversations cv
               WHERE cv.community_id = c.id AND cv.type = 'community_channel'
               ORDER BY cv.created_at ASC LIMIT 1) AS default_conversation_id
       FROM communities c
       ORDER BY c.orbit_radius ASC`,
    )
    .all() as Array<Record<string, unknown>>;

  return rows.map((row) => {
    const id = String(row.id);
    const role = viewerId ? getCommunityRole(db, id, viewerId) : null;
    return {
      id,
      slug: String(row.slug),
      name: String(row.name),
      tagline: String(row.tagline),
      description: String(row.description),
      category: String(row.category),
      visibility: row.visibility === 'invite_only' ? 'invite_only' : 'public',
      planet_color: String(row.planet_color),
      accent_color: String(row.accent_color),
      orbit_radius: Number(row.orbit_radius),
      orbit_speed: Number(row.orbit_speed),
      planet_size: Number(row.planet_size),
      member_count: Number(row.member_count ?? 0),
      online_count: Number(row.online_count ?? 0),
      owner_id: row.owner_id ? String(row.owner_id) : 'system',
      is_member: Boolean(role),
      my_role: role,
      default_conversation_id: row.default_conversation_id ? String(row.default_conversation_id) : null,
      created_at: String(row.created_at),
    };
  });
}

function parseMessageMetadata(json: unknown): MessageMetadata | null {
  if (typeof json !== 'string' || !json) return null;
  try {
    return JSON.parse(json) as MessageMetadata;
  } catch {
    return null;
  }
}

export function hydrateMessage(
  db: DatabaseSync,
  msgRow: Record<string, unknown>,
  viewerId: string,
): Message {
  const id = String(msgRow.id);
  const deletedAt = msgRow.deleted_at ? String(msgRow.deleted_at) : null;
  const messageType = (String(msgRow.message_type ?? 'text') || 'text') as MessageType;
  const metadata = deletedAt ? null : parseMessageMetadata(msgRow.metadata_json);

  let replyPreview: Message['reply_preview'] = null;
  if (msgRow.reply_to_id) {
    const rRow = db
      .prepare(
        `SELECT m.id, m.body, m.message_type, m.deleted_at, u.display_name
         FROM messages m JOIN users u ON u.id = m.sender_id
         WHERE m.id = ?`,
      )
      .get(String(msgRow.reply_to_id)) as Record<string, unknown> | undefined;
    if (rRow) {
      const rType = String(rRow.message_type ?? 'text');
      const previewBody = rRow.deleted_at
        ? '[Message deleted]'
        : rType === 'voice'
          ? 'Voice note'
          : rType === 'sticker'
            ? `Sticker: ${String(rRow.body).slice(0, 48)}`
            : String(rRow.body).slice(0, 96);
      replyPreview = {
        id: String(rRow.id),
        sender_display_name: String(rRow.display_name),
        body: previewBody,
      };
    }
  }

  const reactRows = db
    .prepare('SELECT emoji, user_id FROM message_reactions WHERE message_id = ?')
    .all(id) as Array<{ emoji: string; user_id: string }>;

  const reactMap = new Map<string, string[]>();
  for (const r of reactRows) {
    const arr = reactMap.get(r.emoji) ?? [];
    arr.push(r.user_id);
    reactMap.set(r.emoji, arr);
  }
  const reactions: MessageReaction[] = Array.from(reactMap.entries()).map(([emoji, userIds]) => ({
    emoji,
    count: userIds.length,
    reacted_by_me: userIds.includes(viewerId),
    user_ids: userIds,
  }));

  const attRows = deletedAt
    ? []
    : (db
        .prepare('SELECT id, message_id, file_name, mime_type, size_bytes FROM message_attachments WHERE message_id = ?')
        .all(id) as Array<Record<string, unknown>>);

  const attachments: MessageAttachment[] = attRows.map((a) => ({
    id: String(a.id),
    message_id: String(a.message_id),
    file_name: String(a.file_name),
    mime_type: String(a.mime_type),
    size_bytes: Number(a.size_bytes),
    url: `/api/attachments/${String(a.id)}`,
  }));

  return {
    id,
    conversation_id: String(msgRow.conversation_id),
    sender_id: String(msgRow.sender_id),
    sender_username: String(msgRow.sender_username),
    sender_display_name: String(msgRow.sender_display_name),
    sender_avatar_config: parseAvatarConfig(String(msgRow.sender_avatar_config_json ?? '{}')),
    body: deletedAt ? '[Message removed by author]' : String(msgRow.body),
    message_type: deletedAt ? 'text' : messageType,
    metadata,
    reply_to_id: msgRow.reply_to_id ? String(msgRow.reply_to_id) : null,
    reply_preview: replyPreview,
    client_nonce: msgRow.client_nonce ? String(msgRow.client_nonce) : null,
    edited_at: msgRow.edited_at ? String(msgRow.edited_at) : null,
    deleted_at: deletedAt,
    is_pinned: Boolean(msgRow.is_pinned),
    created_at: String(msgRow.created_at),
    reactions,
    attachments,
  };
}

export function getConversationForUser(
  db: DatabaseSync,
  conversationId: string,
  viewerId: string,
): Conversation | null {
  const row = db
    .prepare(
      `SELECT c.*, cm.last_read_at AS my_last_read_at, com.name AS community_name
       FROM conversations c
       JOIN conversation_members cm ON cm.conversation_id = c.id AND cm.user_id = ?
       LEFT JOIN communities com ON com.id = c.community_id
       WHERE c.id = ?`,
    )
    .get(viewerId, conversationId) as Record<string, unknown> | undefined;

  if (!row) return null;

  const memberRows = db
    .prepare(
      `SELECT cm.user_id, cm.role, cm.last_read_at, u.username, u.display_name, u.presence, u.avatar_config_json
       FROM conversation_members cm
       JOIN users u ON u.id = cm.user_id
       WHERE cm.conversation_id = ?`,
    )
    .all(conversationId) as Array<Record<string, unknown>>;

  const members: ConversationMember[] = memberRows.map((m) => ({
    user_id: String(m.user_id),
    username: String(m.username),
    display_name: String(m.display_name),
    presence: String(m.presence) as PresenceStatus,
    avatar_config: parseAvatarConfig(String(m.avatar_config_json)),
    role: String(m.role) as ConversationMember['role'],
    last_read_at: String(m.last_read_at),
  }));

  const unreadRow = db
    .prepare(
      `SELECT COUNT(*) AS cnt FROM messages
       WHERE conversation_id = ? AND created_at > ? AND sender_id != ? AND deleted_at IS NULL`,
    )
    .get(conversationId, String(row.my_last_read_at), viewerId) as { cnt: number };

  const lastMsgRow = db
    .prepare(
      `SELECT m.*, u.username AS sender_username, u.display_name AS sender_display_name,
              u.avatar_config_json AS sender_avatar_config_json
       FROM messages m
       JOIN users u ON u.id = m.sender_id
       WHERE m.conversation_id = ?
       ORDER BY m.created_at DESC LIMIT 1`,
    )
    .get(conversationId) as Record<string, unknown> | undefined;

  return {
    id: String(row.id),
    type: String(row.type) as Conversation['type'],
    title: row.title ? String(row.title) : null,
    community_id: row.community_id ? String(row.community_id) : null,
    community_name: row.community_name ? String(row.community_name) : null,
    chat_theme: String(row.chat_theme) as Conversation['chat_theme'],
    sarcasm_mode: String(row.sarcasm_mode) as SarcasmMode,
    pinned_message_id: row.pinned_message_id ? String(row.pinned_message_id) : null,
    created_by: String(row.created_by),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    unread_count: Number(unreadRow?.cnt ?? 0),
    members,
    last_message: lastMsgRow ? hydrateMessage(db, lastMsgRow, viewerId) : null,
  };
}

export function listConversationsForUser(db: DatabaseSync, viewerId: string): Conversation[] {
  const rows = db
    .prepare(
      `SELECT c.id FROM conversations c
       JOIN conversation_members cm ON cm.conversation_id = c.id
       WHERE cm.user_id = ?
       ORDER BY c.updated_at DESC`,
    )
    .all(viewerId) as Array<{ id: string }>;

  const result: Conversation[] = [];
  for (const r of rows) {
    const conv = getConversationForUser(db, r.id, viewerId);
    if (!conv) continue;
    if (conv.type === 'direct') {
      const other = conv.members.find((m) => m.user_id !== viewerId);
      if (other && isBlockedBetween(db, viewerId, other.user_id)) continue;
    }
    result.push(conv);
  }
  return result;
}

export function listFriendsForUser(db: DatabaseSync, viewerId: string): FriendRecord[] {
  const users = db
    .prepare('SELECT * FROM users WHERE id != ? ORDER BY display_name ASC')
    .all(viewerId) as Array<Record<string, unknown>>;

  const reqs = db
    .prepare('SELECT * FROM friend_requests WHERE from_user_id = ? OR to_user_id = ?')
    .all(viewerId, viewerId) as Array<Record<string, unknown>>;

  const result: FriendRecord[] = [];
  for (const u of users) {
    const uid = String(u.id);
    if (isBlockedBetween(db, viewerId, uid)) continue;
    const rel = reqs.find(
      (r) =>
        (r.from_user_id === viewerId && r.to_user_id === uid) ||
        (r.to_user_id === viewerId && r.from_user_id === uid),
    );
    let relation: FriendRecord['relation'] = 'none';
    if (rel) {
      if (rel.status === 'accepted') relation = 'friend';
      else if (rel.status === 'pending') {
        relation = rel.from_user_id === viewerId ? 'outgoing' : 'incoming';
      }
    }
    const profile = rowToProfile(u);
    result.push({
      user_id: profile.id,
      username: profile.username,
      display_name: profile.display_name,
      bio: profile.bio,
      status_text: profile.status_text,
      presence: profile.presence,
      avatar_config: profile.avatar_config,
      sarcasm_default: profile.sarcasm_default,
      relation,
      request_id: rel ? String(rel.id) : undefined,
    });
  }
  return result;
}

export function listNotificationsForUser(db: DatabaseSync, userId: string): NotificationItem[] {
  const rows = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50')
    .all(userId) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    user_id: String(r.user_id),
    type: String(r.type) as NotificationItem['type'],
    title: String(r.title),
    body: String(r.body),
    link_path: String(r.link_path),
    is_read: Boolean(r.is_read),
    created_at: String(r.created_at),
  }));
}

export function listCommunityAnnouncements(
  db: DatabaseSync,
  communityId: string,
): CommunityAnnouncement[] {
  const rows = db
    .prepare(
      `SELECT a.*, u.username AS author_username, u.display_name AS author_display_name
       FROM community_announcements a
       JOIN users u ON u.id = a.author_id
       WHERE a.community_id = ?
       ORDER BY a.pinned DESC, a.created_at DESC`,
    )
    .all(communityId) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    community_id: String(r.community_id),
    author_id: String(r.author_id),
    author_username: String(r.author_username),
    author_display_name: String(r.author_display_name),
    title: String(r.title),
    body: String(r.body),
    pinned: Boolean(r.pinned),
    created_at: String(r.created_at),
  }));
}

export function listOpenReports(db: DatabaseSync): ContentReport[] {
  const rows = db
    .prepare(
      `SELECT r.*, u.username AS reporter_username
       FROM content_reports r
       JOIN users u ON u.id = r.reporter_id
       ORDER BY CASE WHEN r.status = 'open' THEN 0 ELSE 1 END, r.created_at DESC`,
    )
    .all() as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    reporter_id: String(r.reporter_id),
    reporter_username: String(r.reporter_username),
    target_type: String(r.target_type) as ContentReport['target_type'],
    target_id: String(r.target_id),
    reason: String(r.reason),
    details: String(r.details ?? ''),
    status: String(r.status) as ContentReport['status'],
    resolved_by: r.resolved_by ? String(r.resolved_by) : null,
    resolution_note: r.resolution_note ? String(r.resolution_note) : null,
    created_at: String(r.created_at),
    resolved_at: r.resolved_at ? String(r.resolved_at) : null,
  }));
}

export function listAuditLogs(db: DatabaseSync): AuditLogEntry[] {
  const rows = db
    .prepare(
      `SELECT l.*, u.username AS actor_username
       FROM audit_logs l
       JOIN users u ON u.id = l.actor_id
       ORDER BY l.created_at DESC LIMIT 80`,
    )
    .all() as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    actor_id: String(r.actor_id),
    actor_username: String(r.actor_username),
    action: String(r.action),
    target_type: String(r.target_type),
    target_id: String(r.target_id),
    metadata_json: String(r.metadata_json),
    created_at: String(r.created_at),
  }));
}

export function seedUniverseIfEmpty(db: DatabaseSync): void {
  // Purge any dummy seeded users and orphaned dummy records from prior database runs
  try {
    db.prepare(`
      DELETE FROM users WHERE id IN (
        'user-nova', 'user-vex', 'user-kaia', 'user-orion', 'user-lyra', 'user-juno', 'user-milo',
        '00000000-0000-0000-0000-000000000001'
      ) OR email LIKE '%@sassverse.app' OR username IN ('nova', 'vex', 'kaia', 'orion', 'lyra', 'juno', 'milo')
    `).run();

    db.prepare(`
      DELETE FROM community_members WHERE user_id IN (
        'user-nova', 'user-vex', 'user-kaia', 'user-orion', 'user-lyra', 'user-juno', 'user-milo'
      )
    `).run();

    db.prepare(`
      DELETE FROM conversation_members WHERE user_id IN (
        'user-nova', 'user-vex', 'user-kaia', 'user-orion', 'user-lyra', 'user-juno', 'user-milo'
      )
    `).run();

    db.prepare(`
      DELETE FROM conversations WHERE created_by IN (
        'user-nova', 'user-vex', 'user-kaia', 'user-orion', 'user-lyra', 'user-juno', 'user-milo'
      ) AND type IN ('direct', 'group')
    `).run();

    db.prepare(`
      UPDATE communities SET owner_id = NULL WHERE owner_id IN (
        'user-nova', 'user-vex', 'user-kaia', 'user-orion', 'user-lyra', 'user-juno', 'user-milo'
      )
    `).run();
  } catch {
    // best-effort cleanup
  }

  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM communities').get() as { cnt: number };
  if (countRow.cnt > 0) return;

  const baseTime = Date.now() - 1000 * 60 * 60 * 6;
  const isoAt = (offsetMin: number) => new Date(baseTime + offsetMin * 60_000).toISOString();

  // 5 Public Cosmic Starter Orbits with NO dummy users
  const communities = [
    {
      id: 'comm-roast',
      slug: 'nebula-roasting-club',
      name: 'Nebula Roasting Club',
      tagline: 'Consensual banter, sharp timing, zero weak comebacks.',
      description:
        'Our flagship orbit for playful roasting, overly confident predictions, and witty banter.',
      category: 'Banter',
      planet_color: '#8b5cf6',
      accent_color: '#22d3ee',
      orbit_radius: 5.4,
      orbit_speed: 0.14,
      planet_size: 1.05,
      theme: 'nebula',
      sarcasm: 'sarcastic',
    },
    {
      id: 'comm-dry',
      slug: 'dry-wit-syndicate',
      name: 'Dry Wit Syndicate',
      tagline: 'Exclamation marks strictly rationed.',
      description:
        'A serene refuge for deadpan observation, understated comedy, and calm cosmic irony.',
      category: 'Humor',
      planet_color: '#60a5fa',
      accent_color: '#a78bfa',
      orbit_radius: 7.8,
      orbit_speed: 0.1,
      planet_size: 0.92,
      theme: 'obsidian',
      sarcasm: 'dry',
    },
    {
      id: 'comm-synth',
      slug: 'midnight-synth-lab',
      name: 'Midnight Synth Lab',
      tagline: 'Analog warmth, orbital basslines, 2 AM demos.',
      description:
        'Late-night sound designers, producers, and ambient builders trading stems and audio craft.',
      category: 'Music',
      planet_color: '#f472b6',
      accent_color: '#f59e0b',
      orbit_radius: 10.3,
      orbit_speed: 0.08,
      planet_size: 1.15,
      theme: 'velvet_rose',
      sarcasm: 'playful',
    },
    {
      id: 'comm-design',
      slug: 'design-crit-orbit',
      name: 'Design Crit Orbit',
      tagline: 'Honest pixel critiques without corporate fluff.',
      description:
        'Builders, motion nerds, and UI craftspeople reviewing typography, 3D shaders, and micro-interactions.',
      category: 'Craft',
      planet_color: '#22d3ee',
      accent_color: '#60a5fa',
      orbit_radius: 12.8,
      orbit_speed: 0.065,
      planet_size: 0.96,
      theme: 'cyber_cyan',
      sarcasm: 'playful',
    },
    {
      id: 'comm-chaos',
      slug: 'chaos-engineers',
      name: 'Chaos Engineers',
      tagline: 'Breaking staging on purpose since Tuesday.',
      description:
        'Systems thinkers, WebGL tinkerers, and nocturnal debuggers turning bugs into cosmic comedy.',
      category: 'Tech',
      planet_color: '#f59e0b',
      accent_color: '#8b5cf6',
      orbit_radius: 15.2,
      orbit_speed: 0.05,
      planet_size: 1.0,
      theme: 'solar_amber',
      sarcasm: 'chaotic',
    },
  ];

  const insertComm = db.prepare(`
    INSERT INTO communities (
      id, slug, name, tagline, description, category, visibility,
      planet_color, accent_color, orbit_radius, orbit_speed, planet_size, owner_id, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'public', ?, ?, ?, ?, ?, NULL, ?)
  `);

  const insertConv = db.prepare(`
    INSERT INTO conversations (
      id, type, title, community_id, chat_theme, sarcasm_mode, created_by, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?)
  `);

  for (const c of communities) {
    insertComm.run(
      c.id,
      c.slug,
      c.name,
      c.tagline,
      c.description,
      c.category,
      c.planet_color,
      c.accent_color,
      c.orbit_radius,
      c.orbit_speed,
      c.planet_size,
      isoAt(10),
    );
    const channelId = `conv-${c.id}`;
    insertConv.run(
      channelId,
      'community_channel',
      `${c.name} · Main Deck`,
      c.id,
      c.theme,
      c.sarcasm,
      isoAt(10),
      isoAt(120),
    );
  }
}
