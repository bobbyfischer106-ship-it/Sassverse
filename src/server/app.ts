import http from 'node:http';
import path from 'node:path';
import express, { type NextFunction, type Response } from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import {
  createRateLimiter,
  extractBearerToken,
  hashPassword,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
  type AuthedRequest,
} from './auth.ts';
import {
  getCommunityRole,
  getConversationForUser,
  getUserSettings,
  hydrateMessage,
  isBlockedBetween,
  listAuditLogs,
  listCommunitiesForUser,
  listCommunityAnnouncements,
  listConversationsForUser,
  listFriendsForUser,
  listNotificationsForUser,
  listOpenReports,
  newId,
  nowIso,
  openDatabase,
  rowToProfile,
} from './db.ts';
import { generateWittyReplies } from './gemini.ts';
import {
  getPublicSupabaseConfig,
  getSupabasePublicClient,
  isSupabaseConfigured,
  mirrorProfileToSupabase,
  syncSupabaseUserToLocalDb,
  verifySupabaseAccessToken,
} from './supabase.ts';
import {
  canDeleteMessage,
  canModerateCommunity,
  isPlatformModerator,
} from '../shared/sarcasm.ts';
import {
  announcementCreateSchema,
  communityCreateSchema,
  createConversationSchema,
  loginSchema,
  messageCreateSchema,
  messageEditSchema,
  onboardingSchema,
  profileUpdateSchema,
  reactionToggleSchema,
  reportCreateSchema,
  reportResolveSchema,
  settingsUpdateSchema,
  signupSchema,
  updateConversationSchema,
  wittyReplyRequestSchema,
} from '../shared/validation.ts';
import type {
  ActiveCallState,
  CallMode,
  CallParticipant,
  CommunityRole,
  Message,
  PlatformRole,
  PresenceStatus,
} from '../shared/types.ts';

const ALLOWED_ATTACHMENT_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'text/plain',
  'application/pdf',
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/wav',
  'audio/aac',
  'audio/x-m4a',
]);
const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;

export interface SassverseServerHandle {
  app: express.Express;
  server: http.Server;
  wss: WebSocketServer;
  close: () => Promise<void>;
}

export function createSassverseServer(options?: { dbPath?: string }): SassverseServerHandle {
  const db = openDatabase(options?.dbPath);
  const app = express();
  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  app.use(express.json({ limit: '8mb' }));

  // Track active WebSocket connections by userId
  const userSockets = new Map<string, Set<WebSocket>>();

  // Server-authoritative active call rooms keyed by conversationId
  interface InternalCallRoom {
    call_id: string;
    conversation_id: string;
    conversation_title: string;
    mode: CallMode;
    started_by: string;
    started_at: string;
    had_multiple_participants: boolean;
    participants: Map<string, CallParticipant>;
  }
  const activeCalls = new Map<string, InternalCallRoom>();

  function serializeCallState(room: InternalCallRoom): ActiveCallState {
    return {
      call_id: room.call_id,
      conversation_id: room.conversation_id,
      conversation_title: room.conversation_title,
      mode: room.mode,
      started_by: room.started_by,
      started_at: room.started_at,
      participants: Array.from(room.participants.values()),
    };
  }

  function getCallParticipantInfo(userId: string, mode: CallMode): CallParticipant {
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown>;
    const p = rowToProfile(row);
    return {
      user_id: p.id,
      username: p.username,
      display_name: p.display_name,
      avatar_config: p.avatar_config,
      muted: false,
      video_enabled: mode === 'video',
      joined_at: nowIso(),
    };
  }

  function resolveConvDisplayTitle(conversationId: string, viewerId: string): string {
    const conv = db
      .prepare('SELECT title, type FROM conversations WHERE id = ?')
      .get(conversationId) as { title: string | null; type: string } | undefined;
    if (conv?.title) return conv.title;
    const starter = db
      .prepare('SELECT display_name FROM users WHERE id = ?')
      .get(viewerId) as { display_name: string } | undefined;
    return starter?.display_name ?? 'Orbit Call';
  }

  function recordCallLogMessage(room: InternalCallRoom, missed: boolean): void {
    const elapsedMs = Math.max(0, Date.now() - Date.parse(room.started_at));
    const totalSecs = Math.floor(elapsedMs / 1000);
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    const durationText = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    const label = room.mode === 'video' ? 'Video call' : 'Voice call';
    const body = missed ? `Missed ${label.toLowerCase()}` : `${label} · ${durationText}`;
    const msgId = newId();
    const createdAt = nowIso();
    const metadataJson = JSON.stringify({
      duration_ms: elapsedMs,
      call_mode: room.mode,
      call_status: missed ? 'missed' : 'ended',
    });

    db.prepare(
      `INSERT INTO messages (id, conversation_id, sender_id, body, message_type, metadata_json, created_at)
       VALUES (?, ?, ?, ?, 'call', ?, ?)`,
    ).run(msgId, room.conversation_id, room.started_by, body, metadataJson, createdAt);
    db.prepare('UPDATE conversations SET updated_at = ? WHERE id = ?').run(createdAt, room.conversation_id);

    const row = db
      .prepare(
        `SELECT m.*, u.username AS sender_username, u.display_name AS sender_display_name,
                u.avatar_config_json AS sender_avatar_config_json
         FROM messages m JOIN users u ON u.id = m.sender_id
         WHERE m.id = ?`,
      )
      .get(msgId) as Record<string, unknown>;
    const hydrated = hydrateMessage(db, row, room.started_by);
    broadcastToConversation(room.conversation_id, 'message:new', {
      conversation_id: room.conversation_id,
      message: hydrated,
    });
  }

  function removeUserFromCall(conversationId: string, userId: string): void {
    const room = activeCalls.get(conversationId);
    if (!room || !room.participants.has(userId)) return;
    room.participants.delete(userId);

    if (room.participants.size === 0) {
      activeCalls.delete(conversationId);
      recordCallLogMessage(room, !room.had_multiple_participants);
      broadcastToConversation(conversationId, 'call:state', {
        conversation_id: conversationId,
        call: null,
      });
    } else {
      broadcastToConversation(conversationId, 'call:state', {
        conversation_id: conversationId,
        call: serializeCallState(room),
      });
    }
  }

  function broadcastToUsers(userIds: string[], event: string, payload: unknown): void {
    const packet = JSON.stringify({ event, payload });
    for (const uid of userIds) {
      const sockets = userSockets.get(uid);
      if (!sockets) continue;
      for (const ws of sockets) {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(packet);
        }
      }
    }
  }

  function broadcastToConversation(conversationId: string, event: string, payload: unknown): void {
    const rows = db
      .prepare('SELECT user_id FROM conversation_members WHERE conversation_id = ?')
      .all(conversationId) as Array<{ user_id: string }>;
    broadcastToUsers(
      rows.map((r) => r.user_id),
      event,
      payload,
    );
  }

  async function resolveBearerAuth(
    token: string,
  ): Promise<{ userId: string; role: PlatformRole } | null> {
    const verified = verifySessionToken(token);
    if (verified) {
      const userRow = db
        .prepare('SELECT id, platform_role FROM users WHERE id = ?')
        .get(verified.sub) as { id: string; platform_role: PlatformRole } | undefined;
      if (userRow) {
        return { userId: userRow.id, role: userRow.platform_role };
      }
    }

    if (isSupabaseConfigured()) {
      const supaUser = await verifySupabaseAccessToken(token);
      if (supaUser) {
        const userRow = syncSupabaseUserToLocalDb(db, supaUser);
        const profile = rowToProfile(userRow);
        void mirrorProfileToSupabase(profile, getUserSettings(db, profile.id));
        return { userId: profile.id, role: profile.platform_role };
      }
    }

    return null;
  }

  async function optionalAuth(
    req: AuthedRequest,
    _res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const token = extractBearerToken(req);
      if (token) {
        const resolved = await resolveBearerAuth(token);
        if (resolved) {
          req.auth = resolved;
        }
      }
      next();
    } catch (err) {
      next(err);
    }
  }

  async function requireAuth(
    req: AuthedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const token = extractBearerToken(req);
      if (!token) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      const resolved = await resolveBearerAuth(token);
      if (!resolved) {
        res.status(401).json({ error: 'Session expired or invalid.' });
        return;
      }
      req.auth = resolved;
      next();
    } catch (err) {
      next(err);
    }
  }

  function requireModerator(req: AuthedRequest, res: Response, next: NextFunction): void {
    if (!req.auth || !isPlatformModerator(req.auth.role)) {
      res.status(403).json({ error: 'Moderator privileges required.' });
      return;
    }
    next();
  }

  const authRateLimiter = createRateLimiter(60_000, 25);
  const aiRateLimiter = createRateLimiter(60_000, 15);

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'sassverse',
      supabase_enabled: isSupabaseConfigured(),
      timestamp: nowIso(),
    });
  });

  app.get('/api/auth/config', (_req, res) => {
    const cfg = getPublicSupabaseConfig();
    res.json({
      supabase_enabled: cfg.enabled,
      supabase_url: cfg.url,
      supabase_anon_key: cfg.anonKey,
    });
  });

  app.post('/api/auth/supabase-session', authRateLimiter, async (req, res) => {
    if (!isSupabaseConfigured()) {
      res.status(503).json({ error: 'Supabase authentication is not configured on this server.' });
      return;
    }
    const token =
      extractBearerToken(req) ||
      (typeof req.body?.access_token === 'string' ? req.body.access_token.trim() : '');
    if (!token) {
      res.status(401).json({ error: 'Missing Supabase access token.' });
      return;
    }

    const supaUser = await verifySupabaseAccessToken(token);
    if (!supaUser) {
      res.status(401).json({ error: 'Invalid or expired Supabase session.' });
      return;
    }

    const row = syncSupabaseUserToLocalDb(db, supaUser);
    const profile = rowToProfile(row);
    const settings = getUserSettings(db, profile.id);
    void mirrorProfileToSupabase(profile, settings);
    res.json({ token, profile, settings, auth_provider: 'supabase' });
  });

  // --- AUTH ---
  app.post('/api/auth/signup', authRateLimiter, async (req, res) => {
    const parsed = signupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid signup data.' });
      return;
    }

    const { email, username, display_name, password } = parsed.data;
    const normEmail = email.toLowerCase();
    const existing = db
      .prepare('SELECT id FROM users WHERE LOWER(email) = ? OR LOWER(username) = ?')
      .get(normEmail, username);
    if (existing) {
      res.status(409).json({ error: 'An account with that email or username already exists.' });
      return;
    }

    const supabasePublic = getSupabasePublicClient();
    if (supabasePublic) {
      try {
        const { data, error } = await supabasePublic.auth.signUp({
          email: normEmail,
          password,
          options: {
            data: { username, display_name },
            emailRedirectTo: process.env.APP_URL ? `${process.env.APP_URL}/login` : undefined,
          },
        });
        if (!error && data.user) {
          const row = syncSupabaseUserToLocalDb(db, {
            id: data.user.id,
            email: data.user.email ?? normEmail,
            emailConfirmed: Boolean(data.user.email_confirmed_at || data.session),
            userMetadata: { username, display_name },
          });
          const profile = rowToProfile(row);
          const settings = getUserSettings(db, profile.id);
          void mirrorProfileToSupabase(profile, settings);

          if (!data.session?.access_token) {
            res.status(201).json({
              token: null,
              profile,
              settings,
              confirmation_required: true,
              message: 'Check your email inbox to confirm your account, then sign in.',
              auth_provider: 'supabase',
            });
            return;
          }

          res.status(201).json({
            token: data.session.access_token,
            profile,
            settings,
            confirmation_required: false,
            auth_provider: 'supabase',
          });
          return;
        }
      } catch {
        // Fall back to local database signup
      }
    }

    const id = newId();
    const createdAt = nowIso();
    const defaultAvatar = {
      archetype: 'orb',
      primaryColor: '#8b5cf6',
      accentColor: '#22d3ee',
      accessory: 'halo',
      glowIntensity: 0.9,
    };

    db.prepare(
      `INSERT INTO users (
        id, email, username, display_name, password_hash, bio, avatar_url,
        avatar_config_json, status_text, presence, sarcasm_default, platform_role,
        onboarding_completed, email_verified, created_at
      ) VALUES (?, ?, ?, ?, ?, '', NULL, ?, 'Just landed in SASSVERSE', 'online', 'playful', 'member', 0, 0, ?)`,
    ).run(id, normEmail, username, display_name, hashPassword(password), JSON.stringify(defaultAvatar), createdAt);

    db.prepare('INSERT INTO user_settings (user_id) VALUES (?)').run(id);

    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as Record<string, unknown>;
    const profile = rowToProfile(row);
    const settings = getUserSettings(db, id);
    const token = signSessionToken(profile.id, profile.platform_role);
    res.status(201).json({ token, profile, settings, auth_provider: 'local' });
  });

  app.post('/api/auth/login', authRateLimiter, async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid credentials.' });
      return;
    }
    const identifier = parsed.data.identifier.toLowerCase();

    const supabasePublic = getSupabasePublicClient();
    if (supabasePublic) {
      try {
        let targetEmail = identifier.includes('@') ? identifier : '';
        if (!targetEmail) {
          const byUsername = db
            .prepare('SELECT email FROM users WHERE LOWER(username) = ?')
            .get(identifier) as { email: string } | undefined;
          targetEmail = byUsername?.email ?? '';
        }

        if (targetEmail) {
          const { data, error } = await supabasePublic.auth.signInWithPassword({
            email: targetEmail,
            password: parsed.data.password,
          });

          if (!error && data.session?.access_token && data.user) {
            const row = syncSupabaseUserToLocalDb(db, {
              id: data.user.id,
              email: data.user.email ?? targetEmail,
              emailConfirmed: Boolean(data.user.email_confirmed_at || data.user.confirmed_at),
              userMetadata: (data.user.user_metadata ?? {}) as Record<string, unknown>,
            });
            const profile = rowToProfile(row);
            const settings = getUserSettings(db, profile.id);
            void mirrorProfileToSupabase(profile, settings);
            res.json({
              token: data.session.access_token,
              profile,
              settings,
              auth_provider: 'supabase',
            });
            return;
          }
        }
      } catch {
        // Fall back to local database login
      }
    }

    const row = db
      .prepare('SELECT * FROM users WHERE LOWER(email) = ? OR LOWER(username) = ?')
      .get(identifier, identifier) as Record<string, unknown> | undefined;

    if (!row || !verifyPassword(parsed.data.password, String(row.password_hash))) {
      res.status(401).json({ error: 'Invalid email, username, or password.' });
      return;
    }

    const profile = rowToProfile(row);
    const settings = getUserSettings(db, profile.id);
    const token = signSessionToken(profile.id, profile.platform_role);
    res.json({ token, profile, settings, auth_provider: 'local' });
  });

  app.post('/api/auth/forgot-password', authRateLimiter, async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const supabasePublic = getSupabasePublicClient();
    if (supabasePublic && email.includes('@')) {
      await supabasePublic.auth
        .resetPasswordForEmail(email, {
          redirectTo: process.env.APP_URL ? `${process.env.APP_URL}/login` : undefined,
        })
        .catch(() => {});
    }
    res.json({
      ok: true,
      message:
        'If an account matches that address, password reset instructions have been sent.',
    });
  });

  app.post('/api/auth/verify', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.auth!.userId;
    db.prepare('UPDATE users SET email_verified = 1 WHERE id = ?').run(userId);
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown>;
    res.json({ profile: rowToProfile(row) });
  });

  // --- ME & PROFILE & SETTINGS ---
  app.get('/api/me', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.auth!.userId;
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown>;
    res.json({
      profile: rowToProfile(row),
      settings: getUserSettings(db, userId),
    });
  });

  app.post('/api/onboarding', requireAuth, (req: AuthedRequest, res) => {
    const parsed = onboardingSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid onboarding data.' });
      return;
    }
    const userId = req.auth!.userId;
    const d = parsed.data;
    db.prepare(
      `UPDATE users
       SET display_name = ?, bio = ?, status_text = ?, sarcasm_default = ?,
           avatar_config_json = ?, onboarding_completed = 1
       WHERE id = ?`,
    ).run(
      d.display_name,
      d.bio,
      d.status_text,
      d.sarcasm_default,
      JSON.stringify(d.avatar_config),
      userId,
    );

    const joinedAt = nowIso();
    for (const commId of d.community_ids) {
      const comm = db
        .prepare("SELECT id FROM communities WHERE id = ? AND visibility = 'public'")
        .get(commId) as { id: string } | undefined;
      if (!comm) continue;
      db.prepare(
        'INSERT OR IGNORE INTO community_members (community_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)',
      ).run(commId, userId, 'member', joinedAt);
      const ch = db
        .prepare("SELECT id FROM conversations WHERE community_id = ? AND type = 'community_channel' LIMIT 1")
        .get(commId) as { id: string } | undefined;
      if (ch) {
        db.prepare(
          'INSERT OR IGNORE INTO conversation_members (conversation_id, user_id, role, last_read_at, joined_at) VALUES (?, ?, ?, ?, ?)',
        ).run(ch.id, userId, 'member', joinedAt, joinedAt);
      }
    }

    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown>;
    const profile = rowToProfile(row);
    void mirrorProfileToSupabase(profile, getUserSettings(db, userId));
    res.json({ profile });
  });

  app.patch('/api/me', requireAuth, (req: AuthedRequest, res) => {
    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid profile update.' });
      return;
    }
    const userId = req.auth!.userId;
    const d = parsed.data;
    const current = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown>;

    db.prepare(
      `UPDATE users
       SET display_name = ?, bio = ?, status_text = ?, presence = ?, sarcasm_default = ?, avatar_config_json = ?
       WHERE id = ?`,
    ).run(
      d.display_name ?? String(current.display_name),
      d.bio ?? String(current.bio),
      d.status_text ?? String(current.status_text),
      d.presence ?? String(current.presence),
      d.sarcasm_default ?? String(current.sarcasm_default),
      d.avatar_config ? JSON.stringify(d.avatar_config) : String(current.avatar_config_json),
      userId,
    );

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown>;
    const profile = rowToProfile(updated);
    void mirrorProfileToSupabase(profile);

    // Broadcast presence if changed
    if (d.presence) {
      for (const sockets of userSockets.values()) {
        for (const ws of sockets) {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                event: 'presence:update',
                payload: { user_id: userId, presence: d.presence },
              }),
            );
          }
        }
      }
    }

    res.json({ profile });
  });

  app.patch('/api/me/settings', requireAuth, (req: AuthedRequest, res) => {
    const parsed = settingsUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid settings update.' });
      return;
    }
    const userId = req.auth!.userId;
    const current = getUserSettings(db, userId);
    const d = parsed.data;
    db.prepare(
      `UPDATE user_settings
       SET theme_mode = ?, reduced_motion = ?, low_power_3d = ?, push_enabled = ?,
           sound_enabled = ?, read_receipts_enabled = ?, show_online_status = ?, ai_replies_enabled = ?
       WHERE user_id = ?`,
    ).run(
      d.theme_mode ?? current.theme_mode,
      Number(d.reduced_motion ?? current.reduced_motion),
      Number(d.low_power_3d ?? current.low_power_3d),
      Number(d.push_enabled ?? current.push_enabled),
      Number(d.sound_enabled ?? current.sound_enabled),
      Number(d.read_receipts_enabled ?? current.read_receipts_enabled),
      Number(d.show_online_status ?? current.show_online_status),
      Number(d.ai_replies_enabled ?? current.ai_replies_enabled),
      userId,
    );

    const updatedSettings = getUserSettings(db, userId);
    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown>;
    void mirrorProfileToSupabase(rowToProfile(userRow), updatedSettings);
    res.json({ settings: updatedSettings });
  });

  app.get('/api/users/:username', optionalAuth, (req: AuthedRequest, res) => {
    const row = db
      .prepare('SELECT * FROM users WHERE LOWER(username) = ?')
      .get(String(req.params.username).toLowerCase()) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const target = rowToProfile(row);
    const viewerId = req.auth?.userId;
    const blocked = viewerId ? isBlockedBetween(db, viewerId, target.id) : false;
    res.json({ profile: target, is_blocked: blocked });
  });

  // --- FRIENDS & BLOCKS ---
  app.get('/api/friends', requireAuth, (req: AuthedRequest, res) => {
    const friends = listFriendsForUser(db, req.auth!.userId);
    res.json({ friends });
  });

  app.post('/api/friends/request', requireAuth, (req: AuthedRequest, res) => {
    const actorId = req.auth!.userId;
    const targetId = String(req.body?.user_id ?? '').trim();
    if (!targetId || targetId === actorId) {
      res.status(400).json({ error: 'Select another user.' });
      return;
    }
    const target = db.prepare('SELECT id, display_name FROM users WHERE id = ?').get(targetId) as
      | { id: string; display_name: string }
      | undefined;
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (isBlockedBetween(db, actorId, targetId)) {
      res.status(403).json({ error: 'Cannot send request because a block is active.' });
      return;
    }
    const existing = db
      .prepare(
        `SELECT * FROM friend_requests
         WHERE (from_user_id = ? AND to_user_id = ?) OR (from_user_id = ? AND to_user_id = ?)`,
      )
      .get(actorId, targetId, targetId, actorId) as Record<string, unknown> | undefined;

    if (existing && existing.status === 'accepted') {
      res.status(409).json({ error: 'Already friends.' });
      return;
    }

    const reqId = existing ? String(existing.id) : newId();
    if (existing) {
      db.prepare("UPDATE friend_requests SET status = 'pending', from_user_id = ?, to_user_id = ?, created_at = ? WHERE id = ?").run(
        actorId,
        targetId,
        nowIso(),
        reqId,
      );
    } else {
      db.prepare(
        "INSERT INTO friend_requests (id, from_user_id, to_user_id, status, created_at) VALUES (?, ?, ?, 'pending', ?)",
      ).run(reqId, actorId, targetId, nowIso());
    }

    const actor = db.prepare('SELECT display_name FROM users WHERE id = ?').get(actorId) as {
      display_name: string;
    };
    const notifId = newId();
    db.prepare(
      'INSERT INTO notifications (id, user_id, type, title, body, link_path, is_read, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)',
    ).run(
      notifId,
      targetId,
      'friend_request',
      'New Friend Request',
      `${actor.display_name} wants to link orbits.`,
      '/app/friends',
      nowIso(),
    );
    broadcastToUsers([targetId], 'notification:new', { id: notifId });

    res.status(201).json({ id: reqId, status: 'pending' });
  });

  app.post('/api/friends/:requestId/respond', requireAuth, (req: AuthedRequest, res) => {
    const actorId = req.auth!.userId;
    const action = req.body?.action === 'accept' ? 'accepted' : 'declined';
    const fr = db
      .prepare('SELECT * FROM friend_requests WHERE id = ?')
      .get(req.params.requestId) as Record<string, unknown> | undefined;

    if (!fr) {
      res.status(404).json({ error: 'Friend request not found.' });
      return;
    }
    if (fr.to_user_id !== actorId) {
      res.status(403).json({ error: 'Only the recipient can respond to this request.' });
      return;
    }

    db.prepare('UPDATE friend_requests SET status = ? WHERE id = ?').run(action, fr.id as string);

    if (action === 'accepted') {
      const actor = db.prepare('SELECT display_name FROM users WHERE id = ?').get(actorId) as {
        display_name: string;
      };
      const notifId = newId();
      db.prepare(
        'INSERT INTO notifications (id, user_id, type, title, body, link_path, is_read, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)',
      ).run(
        notifId,
        String(fr.from_user_id),
        'friend_accepted',
        'Orbit Linked',
        `${actor.display_name} accepted your friend request.`,
        '/app/friends',
        nowIso(),
      );
      broadcastToUsers([String(fr.from_user_id)], 'notification:new', { id: notifId });
    }

    res.json({ status: action });
  });

  app.get('/api/blocks', requireAuth, (req: AuthedRequest, res) => {
    const rows = db
      .prepare(
        `SELECT u.* FROM user_blocks b
         JOIN users u ON u.id = b.blocked_id
         WHERE b.blocker_id = ?`,
      )
      .all(req.auth!.userId) as Array<Record<string, unknown>>;
    res.json({ blocked_users: rows.map(rowToProfile) });
  });

  app.post('/api/blocks/:userId', requireAuth, (req: AuthedRequest, res) => {
    const actorId = req.auth!.userId;
    const targetId = String(req.params.userId);
    if (actorId === targetId) {
      res.status(400).json({ error: 'Cannot block yourself.' });
      return;
    }
    db.prepare('INSERT OR IGNORE INTO user_blocks (blocker_id, blocked_id, created_at) VALUES (?, ?, ?)').run(
      actorId,
      targetId,
      nowIso(),
    );
    db.prepare(
      'DELETE FROM friend_requests WHERE (from_user_id = ? AND to_user_id = ?) OR (from_user_id = ? AND to_user_id = ?)',
    ).run(actorId, targetId, targetId, actorId);
    res.json({ blocked: true });
  });

  app.delete('/api/blocks/:userId', requireAuth, (req: AuthedRequest, res) => {
    db.prepare('DELETE FROM user_blocks WHERE blocker_id = ? AND blocked_id = ?').run(
      req.auth!.userId,
      req.params.userId,
    );
    res.json({ blocked: false });
  });

  // --- CONVERSATIONS & MESSAGING ---
  app.get('/api/conversations', requireAuth, (req: AuthedRequest, res) => {
    res.json({ conversations: listConversationsForUser(db, req.auth!.userId) });
  });

  app.post('/api/conversations', requireAuth, (req: AuthedRequest, res) => {
    const parsed = createConversationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid conversation request.' });
      return;
    }
    const actorId = req.auth!.userId;
    const d = parsed.data;
    const uniqueMembers = Array.from(new Set([actorId, ...d.member_ids]));

    for (const uid of uniqueMembers) {
      if (uid !== actorId && isBlockedBetween(db, actorId, uid)) {
        res.status(403).json({ error: 'Cannot message a blocked user.' });
        return;
      }
      const exists = db.prepare('SELECT id FROM users WHERE id = ?').get(uid);
      if (!exists) {
        res.status(404).json({ error: 'One or more selected users were not found.' });
        return;
      }
    }

    if (d.type === 'direct') {
      if (uniqueMembers.length !== 2) {
        res.status(400).json({ error: 'Direct messages require exactly one other user.' });
        return;
      }
      const otherId = uniqueMembers.find((id) => id !== actorId)!;
      const existingDm = db
        .prepare(
          `SELECT c.id FROM conversations c
           JOIN conversation_members cm1 ON cm1.conversation_id = c.id AND cm1.user_id = ?
           JOIN conversation_members cm2 ON cm2.conversation_id = c.id AND cm2.user_id = ?
           WHERE c.type = 'direct'
           LIMIT 1`,
        )
        .get(actorId, otherId) as { id: string } | undefined;
      if (existingDm) {
        const conv = getConversationForUser(db, existingDm.id, actorId);
        res.json({ conversation: conv });
        return;
      }
    }

    const convId = newId();
    const now = nowIso();
    const title = d.type === 'group' ? d.title || 'New Group Orbit' : null;
    db.prepare(
      `INSERT INTO conversations (id, type, title, community_id, chat_theme, sarcasm_mode, created_by, created_at, updated_at)
       VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?)`,
    ).run(
      convId,
      d.type,
      title,
      d.chat_theme ?? 'obsidian',
      d.sarcasm_mode ?? 'playful',
      actorId,
      now,
      now,
    );

    const insMember = db.prepare(
      'INSERT INTO conversation_members (conversation_id, user_id, role, last_read_at, joined_at) VALUES (?, ?, ?, ?, ?)',
    );
    for (const uid of uniqueMembers) {
      insMember.run(convId, uid, uid === actorId && d.type === 'group' ? 'owner' : 'member', now, now);
    }

    const conv = getConversationForUser(db, convId, actorId);
    broadcastToUsers(uniqueMembers, 'conversation:new', { conversation_id: convId });
    res.status(201).json({ conversation: conv });
  });

  app.get('/api/conversations/:id', requireAuth, (req: AuthedRequest, res) => {
    const conv = getConversationForUser(db, String(req.params.id), req.auth!.userId);
    if (!conv) {
      res.status(404).json({ error: 'Conversation not found or access denied.' });
      return;
    }
    res.json({ conversation: conv });
  });

  app.patch('/api/conversations/:id', requireAuth, (req: AuthedRequest, res) => {
    const parsed = updateConversationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid conversation update.' });
      return;
    }
    const convId = String(req.params.id);
    const actorId = req.auth!.userId;
    const conv = getConversationForUser(db, convId, actorId);
    if (!conv) {
      res.status(404).json({ error: 'Conversation not found or access denied.' });
      return;
    }
    const d = parsed.data;
    db.prepare(
      `UPDATE conversations
       SET title = ?, sarcasm_mode = ?, chat_theme = ?, pinned_message_id = ?, updated_at = ?
       WHERE id = ?`,
    ).run(
      d.title !== undefined ? d.title : conv.title,
      d.sarcasm_mode ?? conv.sarcasm_mode,
      d.chat_theme ?? conv.chat_theme,
      d.pinned_message_id !== undefined ? d.pinned_message_id : conv.pinned_message_id,
      nowIso(),
      convId,
    );

    if (d.pinned_message_id !== undefined) {
      db.prepare('UPDATE messages SET is_pinned = 0 WHERE conversation_id = ?').run(convId);
      if (d.pinned_message_id) {
        db.prepare('UPDATE messages SET is_pinned = 1 WHERE id = ? AND conversation_id = ?').run(
          d.pinned_message_id,
          convId,
        );
      }
    }

    const updated = getConversationForUser(db, convId, actorId);
    broadcastToConversation(convId, 'conversation:updated', { conversation_id: convId });
    res.json({ conversation: updated });
  });

  app.delete('/api/conversations/:id/membership', requireAuth, (req: AuthedRequest, res) => {
    const convId = String(req.params.id);
    const actorId = req.auth!.userId;
    const convRow = db
      .prepare(
        `SELECT c.type
         FROM conversations c
         JOIN conversation_members cm ON cm.conversation_id = c.id AND cm.user_id = ?
         WHERE c.id = ?`,
      )
      .get(actorId, convId) as { type: string } | undefined;

    if (!convRow) {
      res.status(404).json({ error: 'Conversation not found or access denied.' });
      return;
    }
    if (convRow.type === 'community_channel') {
      res.status(400).json({ error: 'Leave the community orbit to exit this channel.' });
      return;
    }

    removeUserFromCall(convId, actorId);
    db.prepare('DELETE FROM conversation_members WHERE conversation_id = ? AND user_id = ?').run(
      convId,
      actorId,
    );
    broadcastToConversation(convId, 'conversation:updated', { conversation_id: convId });
    res.json({ ok: true });
  });

  app.get('/api/conversations/:id/messages', requireAuth, (req: AuthedRequest, res) => {
    const convId = String(req.params.id);
    const actorId = req.auth!.userId;
    const member = db
      .prepare('SELECT 1 FROM conversation_members WHERE conversation_id = ? AND user_id = ?')
      .get(convId, actorId);
    if (!member) {
      res.status(403).json({ error: 'Not a member of this conversation.' });
      return;
    }

    const limit = Math.min(60, Math.max(1, Number(req.query.limit ?? 35)));
    const before = typeof req.query.before === 'string' && req.query.before ? req.query.before : null;

    const rows = (
      before
        ? db
            .prepare(
              `SELECT m.*, u.username AS sender_username, u.display_name AS sender_display_name,
                      u.avatar_config_json AS sender_avatar_config_json
               FROM messages m JOIN users u ON u.id = m.sender_id
               WHERE m.conversation_id = ? AND m.created_at < ?
               ORDER BY m.created_at DESC LIMIT ?`,
            )
            .all(convId, before, limit + 1)
        : db
            .prepare(
              `SELECT m.*, u.username AS sender_username, u.display_name AS sender_display_name,
                      u.avatar_config_json AS sender_avatar_config_json
               FROM messages m JOIN users u ON u.id = m.sender_id
               WHERE m.conversation_id = ?
               ORDER BY m.created_at DESC LIMIT ?`,
            )
            .all(convId, limit + 1)
    ) as Array<Record<string, unknown>>;

    const hasMore = rows.length > limit;
    const sliced = rows.slice(0, limit).reverse();
    const messages = sliced.map((r) => hydrateMessage(db, r, actorId));
    res.json({ messages, has_more: hasMore });
  });

  app.post('/api/conversations/:id/attachments', requireAuth, (req: AuthedRequest, res) => {
    const convId = String(req.params.id);
    const actorId = req.auth!.userId;
    const member = db
      .prepare('SELECT 1 FROM conversation_members WHERE conversation_id = ? AND user_id = ?')
      .get(convId, actorId);
    if (!member) {
      res.status(403).json({ error: 'Not a member of this conversation.' });
      return;
    }

    const fileName = String(req.body?.file_name ?? '').trim().slice(0, 120);
    const rawMimeType = String(req.body?.mime_type ?? '').trim().toLowerCase();
    const baseMimeType = rawMimeType.split(';')[0].trim();
    const dataBase64 = String(req.body?.data_base64 ?? '').trim();

    if (!fileName || !ALLOWED_ATTACHMENT_MIMES.has(baseMimeType)) {
      res.status(400).json({
        error: 'Unsupported attachment type. Allowed: PNG, JPEG, WebP, GIF, TXT, PDF, or audio voice notes.',
      });
      return;
    }

    const rawBase64 = dataBase64.includes(',') ? dataBase64.split(',')[1] : dataBase64;
    const byteLength = Buffer.from(rawBase64, 'base64').byteLength;
    if (byteLength === 0 || byteLength > MAX_ATTACHMENT_BYTES) {
      res.status(400).json({ error: 'Attachment must be between 1 byte and 5 MB.' });
      return;
    }

    const id = newId();
    db.prepare(
      `INSERT INTO message_attachments (id, conversation_id, message_id, uploader_id, file_name, mime_type, size_bytes, data_base64, created_at)
       VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?)`,
    ).run(id, convId, actorId, fileName, baseMimeType, byteLength, rawBase64, nowIso());

    res.status(201).json({
      attachment: {
        id,
        file_name: fileName,
        mime_type: baseMimeType,
        size_bytes: byteLength,
        url: `/api/attachments/${id}`,
      },
    });
  });

  app.get('/api/conversations/:id/call', requireAuth, (req: AuthedRequest, res) => {
    const convId = String(req.params.id);
    const actorId = req.auth!.userId;
    const member = db
      .prepare('SELECT 1 FROM conversation_members WHERE conversation_id = ? AND user_id = ?')
      .get(convId, actorId);
    if (!member) {
      res.status(403).json({ error: 'Not a member of this conversation.' });
      return;
    }
    const room = activeCalls.get(convId);
    res.json({ call: room ? serializeCallState(room) : null });
  });

  app.get('/api/attachments/:id', requireAuth, (req: AuthedRequest, res) => {
    const att = db
      .prepare('SELECT * FROM message_attachments WHERE id = ?')
      .get(String(req.params.id)) as Record<string, unknown> | undefined;
    if (!att) {
      res.status(404).json({ error: 'Attachment not found.' });
      return;
    }
    const member = db
      .prepare('SELECT 1 FROM conversation_members WHERE conversation_id = ? AND user_id = ?')
      .get(String(att.conversation_id), req.auth!.userId);
    if (!member) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    const buf = Buffer.from(String(att.data_base64), 'base64');
    res.setHeader('Content-Type', String(att.mime_type));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${String(att.file_name).replace(/[^a-zA-Z0-9._-]/g, '_')}"`,
    );
    res.send(buf);
  });

  app.post('/api/conversations/:id/messages', requireAuth, (req: AuthedRequest, res) => {
    const parsed = messageCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid message.' });
      return;
    }
    const convId = String(req.params.id);
    const actorId = req.auth!.userId;
    const member = db
      .prepare('SELECT 1 FROM conversation_members WHERE conversation_id = ? AND user_id = ?')
      .get(convId, actorId);
    if (!member) {
      res.status(403).json({ error: 'Not a member of this conversation.' });
      return;
    }

    const d = parsed.data;
    const attachmentIds = d.attachment_ids ?? [];
    const messageType = d.message_type ?? 'text';
    const metadataJson = d.metadata ? JSON.stringify(d.metadata) : null;
    if (!d.body && attachmentIds.length === 0 && messageType === 'text') {
      res.status(400).json({ error: 'Write a message or attach a file.' });
      return;
    }
    if (messageType === 'sticker' && !d.metadata?.sticker_id) {
      res.status(400).json({ error: 'Sticker selection is required.' });
      return;
    }

    const convRow = db.prepare('SELECT type FROM conversations WHERE id = ?').get(convId) as {
      type: string;
    };
    if (convRow.type === 'direct') {
      const other = db
        .prepare('SELECT user_id FROM conversation_members WHERE conversation_id = ? AND user_id != ?')
        .get(convId, actorId) as { user_id: string } | undefined;
      if (other && isBlockedBetween(db, actorId, other.user_id)) {
        res.status(403).json({ error: 'Messaging disabled because a block exists between users.' });
        return;
      }
    }

    // Idempotent client_nonce check
    if (d.client_nonce) {
      const dup = db
        .prepare(
          `SELECT m.*, u.username AS sender_username, u.display_name AS sender_display_name,
                  u.avatar_config_json AS sender_avatar_config_json
           FROM messages m JOIN users u ON u.id = m.sender_id
           WHERE m.conversation_id = ? AND m.sender_id = ? AND m.client_nonce = ?`,
        )
        .get(convId, actorId, d.client_nonce) as Record<string, unknown> | undefined;
      if (dup) {
        res.json({ message: hydrateMessage(db, dup, actorId) });
        return;
      }
    }

    const msgId = newId();
    const createdAt = nowIso();
    db.prepare(
      `INSERT INTO messages (id, conversation_id, sender_id, body, message_type, metadata_json, reply_to_id, client_nonce, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      msgId,
      convId,
      actorId,
      d.body,
      messageType,
      metadataJson,
      d.reply_to_id ?? null,
      d.client_nonce ?? null,
      createdAt,
    );

    for (const attId of attachmentIds) {
      db.prepare(
        'UPDATE message_attachments SET message_id = ? WHERE id = ? AND conversation_id = ? AND uploader_id = ? AND message_id IS NULL',
      ).run(msgId, attId, convId, actorId);
    }

    db.prepare('UPDATE conversations SET updated_at = ? WHERE id = ?').run(createdAt, convId);
    db.prepare('UPDATE conversation_members SET last_read_at = ? WHERE conversation_id = ? AND user_id = ?').run(
      createdAt,
      convId,
      actorId,
    );

    const row = db
      .prepare(
        `SELECT m.*, u.username AS sender_username, u.display_name AS sender_display_name,
                u.avatar_config_json AS sender_avatar_config_json
         FROM messages m JOIN users u ON u.id = m.sender_id
         WHERE m.id = ?`,
      )
      .get(msgId) as Record<string, unknown>;

    const message: Message = hydrateMessage(db, row, actorId);
    broadcastToConversation(convId, 'message:new', { conversation_id: convId, message });

    // Notify other members if not already active
    const others = db
      .prepare('SELECT user_id FROM conversation_members WHERE conversation_id = ? AND user_id != ?')
      .all(convId, actorId) as Array<{ user_id: string }>;
    for (const o of others) {
      if (d.body.includes('@')) {
        const nid = newId();
        db.prepare(
          'INSERT INTO notifications (id, user_id, type, title, body, link_path, is_read, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)',
        ).run(
          nid,
          o.user_id,
          'mention',
          `${message.sender_display_name} mentioned you`,
          d.body.slice(0, 100),
          `/app/chats/${convId}`,
          createdAt,
        );
        broadcastToUsers([o.user_id], 'notification:new', { id: nid });
      }
    }

    res.status(201).json({ message });
  });

  app.post('/api/conversations/:id/read', requireAuth, (req: AuthedRequest, res) => {
    const convId = String(req.params.id);
    const actorId = req.auth!.userId;
    const readAt = nowIso();
    const result = db
      .prepare('UPDATE conversation_members SET last_read_at = ? WHERE conversation_id = ? AND user_id = ?')
      .run(readAt, convId, actorId);
    if (result.changes === 0) {
      res.status(403).json({ error: 'Not a conversation member.' });
      return;
    }
    broadcastToConversation(convId, 'read_receipt', {
      conversation_id: convId,
      user_id: actorId,
      last_read_at: readAt,
    });
    res.json({ ok: true, last_read_at: readAt });
  });

  app.patch('/api/messages/:id', requireAuth, (req: AuthedRequest, res) => {
    const parsed = messageEditSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid message edit.' });
      return;
    }
    const msgId = String(req.params.id);
    const actorId = req.auth!.userId;
    const existing = db.prepare('SELECT * FROM messages WHERE id = ?').get(msgId) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }
    if (existing.sender_id !== actorId) {
      res.status(403).json({ error: 'You can only edit your own messages.' });
      return;
    }
    if (existing.deleted_at) {
      res.status(400).json({ error: 'Cannot edit a deleted message.' });
      return;
    }
    const editedAt = nowIso();
    db.prepare('UPDATE messages SET body = ?, edited_at = ? WHERE id = ?').run(
      parsed.data.body,
      editedAt,
      msgId,
    );
    const updatedRow = db
      .prepare(
        `SELECT m.*, u.username AS sender_username, u.display_name AS sender_display_name,
                u.avatar_config_json AS sender_avatar_config_json
         FROM messages m JOIN users u ON u.id = m.sender_id
         WHERE m.id = ?`,
      )
      .get(msgId) as Record<string, unknown>;
    const message = hydrateMessage(db, updatedRow, actorId);
    broadcastToConversation(String(existing.conversation_id), 'message:updated', {
      conversation_id: String(existing.conversation_id),
      message,
    });
    res.json({ message });
  });

  app.delete('/api/messages/:id', requireAuth, (req: AuthedRequest, res) => {
    const msgId = String(req.params.id);
    const actorId = req.auth!.userId;
    const existing = db.prepare('SELECT * FROM messages WHERE id = ?').get(msgId) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }
    const conv = db
      .prepare('SELECT community_id FROM conversations WHERE id = ?')
      .get(String(existing.conversation_id)) as { community_id: string | null };
    const commRole = conv?.community_id
      ? getCommunityRole(db, conv.community_id, actorId)
      : null;

    if (
      !canDeleteMessage({
        actorId,
        senderId: String(existing.sender_id),
        actorPlatformRole: req.auth!.role,
        communityRole: commRole,
      })
    ) {
      res.status(403).json({ error: 'You do not have permission to remove this message.' });
      return;
    }

    const deletedAt = nowIso();
    db.prepare('UPDATE messages SET deleted_at = ?, is_pinned = 0 WHERE id = ?').run(deletedAt, msgId);
    broadcastToConversation(String(existing.conversation_id), 'message:deleted', {
      conversation_id: String(existing.conversation_id),
      message_id: msgId,
      deleted_at: deletedAt,
    });
    res.json({ ok: true, deleted_at: deletedAt });
  });

  app.post('/api/messages/:id/reactions', requireAuth, (req: AuthedRequest, res) => {
    const parsed = reactionToggleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid reaction emoji.' });
      return;
    }
    const msgId = String(req.params.id);
    const actorId = req.auth!.userId;
    const msg = db.prepare('SELECT id, conversation_id FROM messages WHERE id = ?').get(msgId) as
      | { id: string; conversation_id: string }
      | undefined;
    if (!msg) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }
    const isMember = db
      .prepare('SELECT 1 FROM conversation_members WHERE conversation_id = ? AND user_id = ?')
      .get(msg.conversation_id, actorId);
    if (!isMember) {
      res.status(403).json({ error: 'Not a member of this conversation.' });
      return;
    }

    const emoji = parsed.data.emoji;
    const existing = db
      .prepare('SELECT 1 FROM message_reactions WHERE message_id = ? AND user_id = ? AND emoji = ?')
      .get(msgId, actorId, emoji);

    if (existing) {
      db.prepare('DELETE FROM message_reactions WHERE message_id = ? AND user_id = ? AND emoji = ?').run(
        msgId,
        actorId,
        emoji,
      );
    } else {
      db.prepare(
        'INSERT INTO message_reactions (message_id, user_id, emoji, created_at) VALUES (?, ?, ?, ?)',
      ).run(msgId, actorId, emoji, nowIso());
    }

    const msgRow = db
      .prepare(
        `SELECT m.*, u.username AS sender_username, u.display_name AS sender_display_name,
                u.avatar_config_json AS sender_avatar_config_json
         FROM messages m JOIN users u ON u.id = m.sender_id
         WHERE m.id = ?`,
      )
      .get(msgId) as Record<string, unknown>;
    const hydrated = hydrateMessage(db, msgRow, actorId);
    broadcastToConversation(msg.conversation_id, 'reaction:updated', {
      conversation_id: msg.conversation_id,
      message_id: msgId,
      reactions: hydrated.reactions,
    });
    res.json({ reactions: hydrated.reactions });
  });

  // --- COMMUNITIES & 3D DISCOVERY ---
  app.get('/api/communities', optionalAuth, (req: AuthedRequest, res) => {
    const communities = listCommunitiesForUser(db, req.auth?.userId ?? null);
    res.json({ communities });
  });

  app.post('/api/communities', requireAuth, (req: AuthedRequest, res) => {
    const parsed = communityCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid community data.' });
      return;
    }
    const actorId = req.auth!.userId;
    const d = parsed.data;
    const baseSlug = d.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const slug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
    const commId = newId();
    const convId = newId();
    const createdAt = nowIso();

    const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM communities').get() as { cnt: number };
    const orbitRadius = 5.4 + countRow.cnt * 2.3;
    const orbitSpeed = Math.max(0.035, 0.14 - countRow.cnt * 0.014);

    db.prepare(
      `INSERT INTO communities (
        id, slug, name, tagline, description, category, visibility,
        planet_color, accent_color, orbit_radius, orbit_speed, planet_size, owner_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0.95, ?, ?)`,
    ).run(
      commId,
      slug,
      d.name,
      d.tagline,
      d.description,
      d.category,
      d.visibility,
      d.planet_color,
      d.accent_color,
      orbitRadius,
      orbitSpeed,
      actorId,
      createdAt,
    );

    db.prepare('INSERT INTO community_members (community_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)').run(
      commId,
      actorId,
      'owner',
      createdAt,
    );

    db.prepare(
      `INSERT INTO conversations (id, type, title, community_id, chat_theme, sarcasm_mode, created_by, created_at, updated_at)
       VALUES (?, 'community_channel', ?, ?, 'obsidian', 'playful', ?, ?, ?)`,
    ).run(convId, `${d.name} · Main Deck`, commId, actorId, createdAt, createdAt);

    db.prepare(
      'INSERT INTO conversation_members (conversation_id, user_id, role, last_read_at, joined_at) VALUES (?, ?, ?, ?, ?)',
    ).run(convId, actorId, 'owner', createdAt, createdAt);

    db.prepare(
      'INSERT INTO community_announcements (id, community_id, author_id, title, body, pinned, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)',
    ).run(newId(), commId, actorId, `Orbit Launched: ${d.name}`, d.description, createdAt);

    const created = listCommunitiesForUser(db, actorId).find((c) => c.id === commId);
    res.status(201).json({ community: created });
  });

  app.get('/api/communities/:id', optionalAuth, (req: AuthedRequest, res) => {
    const commId = String(req.params.id);
    const viewerId = req.auth?.userId ?? null;
    const community = listCommunitiesForUser(db, viewerId).find(
      (c) => c.id === commId || c.slug === commId,
    );
    if (!community) {
      res.status(404).json({ error: 'Community not found.' });
      return;
    }

    const announcements = listCommunityAnnouncements(db, community.id);
    const memberRows = db
      .prepare(
        `SELECT cm.role, u.* FROM community_members cm
         JOIN users u ON u.id = cm.user_id
         WHERE cm.community_id = ?
         ORDER BY CASE cm.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 WHEN 'moderator' THEN 2 ELSE 3 END, u.display_name ASC`,
      )
      .all(community.id) as Array<Record<string, unknown>>;

    const members = memberRows.map((r) => ({
      profile: rowToProfile(r),
      role: String(r.role) as CommunityRole,
    }));

    res.json({ community, announcements, members });
  });

  app.post('/api/communities/:id/join', requireAuth, (req: AuthedRequest, res) => {
    const commId = String(req.params.id);
    const actorId = req.auth!.userId;
    const comm = db.prepare('SELECT id, visibility FROM communities WHERE id = ?').get(commId) as
      | { id: string; visibility: string }
      | undefined;
    if (!comm) {
      res.status(404).json({ error: 'Community not found.' });
      return;
    }
    if (comm.visibility === 'invite_only') {
      res.status(403).json({ error: 'This community is invite-only.' });
      return;
    }

    const now = nowIso();
    db.prepare(
      'INSERT OR IGNORE INTO community_members (community_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)',
    ).run(commId, actorId, 'member', now);

    const channels = db
      .prepare("SELECT id FROM conversations WHERE community_id = ? AND type = 'community_channel'")
      .all(commId) as Array<{ id: string }>;
    for (const ch of channels) {
      db.prepare(
        'INSERT OR IGNORE INTO conversation_members (conversation_id, user_id, role, last_read_at, joined_at) VALUES (?, ?, ?, ?, ?)',
      ).run(ch.id, actorId, 'member', now, now);
    }

    const updated = listCommunitiesForUser(db, actorId).find((c) => c.id === commId);
    res.json({ community: updated });
  });

  app.post('/api/communities/:id/leave', requireAuth, (req: AuthedRequest, res) => {
    const commId = String(req.params.id);
    const actorId = req.auth!.userId;
    const role = getCommunityRole(db, commId, actorId);
    if (role === 'owner') {
      res.status(400).json({ error: 'Community owners cannot leave without transferring ownership.' });
      return;
    }
    db.prepare('DELETE FROM community_members WHERE community_id = ? AND user_id = ?').run(commId, actorId);
    db.prepare(
      `DELETE FROM conversation_members
       WHERE user_id = ? AND conversation_id IN (SELECT id FROM conversations WHERE community_id = ?)`,
    ).run(actorId, commId);

    const updated = listCommunitiesForUser(db, actorId).find((c) => c.id === commId);
    res.json({ community: updated });
  });

  app.post('/api/communities/:id/announcements', requireAuth, (req: AuthedRequest, res) => {
    const parsed = announcementCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid announcement.' });
      return;
    }
    const commId = String(req.params.id);
    const actorId = req.auth!.userId;
    const commRole = getCommunityRole(db, commId, actorId);
    if (!canModerateCommunity(commRole, req.auth!.role)) {
      res.status(403).json({ error: 'Community moderator or owner role required.' });
      return;
    }

    const annId = newId();
    const createdAt = nowIso();
    db.prepare(
      'INSERT INTO community_announcements (id, community_id, author_id, title, body, pinned, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ).run(
      annId,
      commId,
      actorId,
      parsed.data.title,
      parsed.data.body,
      Number(Boolean(parsed.data.pinned)),
      createdAt,
    );

    const members = db
      .prepare('SELECT user_id FROM community_members WHERE community_id = ? AND user_id != ?')
      .all(commId, actorId) as Array<{ user_id: string }>;
    for (const m of members) {
      const nid = newId();
      db.prepare(
        'INSERT INTO notifications (id, user_id, type, title, body, link_path, is_read, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)',
      ).run(
        nid,
        m.user_id,
        'community_announcement',
        parsed.data.title,
        parsed.data.body.slice(0, 110),
        `/app/communities/${commId}`,
        createdAt,
      );
      broadcastToUsers([m.user_id], 'notification:new', { id: nid });
    }

    res.status(201).json({ announcements: listCommunityAnnouncements(db, commId) });
  });

  app.patch('/api/communities/:id/members/:userId/role', requireAuth, (req: AuthedRequest, res) => {
    const commId = String(req.params.id);
    const targetUserId = String(req.params.userId);
    const nextRole = String(req.body?.role ?? '');
    if (!['admin', 'moderator', 'member'].includes(nextRole)) {
      res.status(400).json({ error: 'Invalid target role.' });
      return;
    }
    const actorRole = getCommunityRole(db, commId, req.auth!.userId);
    if (actorRole !== 'owner' && !isPlatformModerator(req.auth!.role)) {
      res.status(403).json({ error: 'Only community owners can manage member roles.' });
      return;
    }
    db.prepare('UPDATE community_members SET role = ? WHERE community_id = ? AND user_id = ?').run(
      nextRole,
      commId,
      targetUserId,
    );
    res.json({ ok: true });
  });

  // --- SEARCH & NOTIFICATIONS ---
  app.get('/api/search', requireAuth, (req: AuthedRequest, res) => {
    const q = String(req.query.q ?? '').trim();
    if (!q) {
      res.json({ users: [], communities: [], messages: [] });
      return;
    }
    const like = `%${q.toLowerCase()}%`;
    const actorId = req.auth!.userId;

    const userRows = db
      .prepare(
        `SELECT * FROM users
         WHERE id != ? AND (LOWER(username) LIKE ? OR LOWER(display_name) LIKE ?)
         LIMIT 12`,
      )
      .all(actorId, like, like) as Array<Record<string, unknown>>;

    const users = userRows
      .filter((r) => !isBlockedBetween(db, actorId, String(r.id)))
      .map(rowToProfile);

    const communities = listCommunitiesForUser(db, actorId).filter(
      (c) =>
        c.name.toLowerCase().includes(q.toLowerCase()) ||
        c.tagline.toLowerCase().includes(q.toLowerCase()) ||
        c.category.toLowerCase().includes(q.toLowerCase()),
    );

    const msgRows = db
      .prepare(
        `SELECT m.id, m.conversation_id, m.body, m.created_at,
                COALESCE(c.title, 'Direct Message') AS conversation_title,
                u.display_name AS sender_display_name
         FROM messages m
         JOIN conversation_members cm ON cm.conversation_id = m.conversation_id AND cm.user_id = ?
         JOIN conversations c ON c.id = m.conversation_id
         JOIN users u ON u.id = m.sender_id
         WHERE m.deleted_at IS NULL AND LOWER(m.body) LIKE ?
         ORDER BY m.created_at DESC
         LIMIT 20`,
      )
      .all(actorId, like) as Array<{
      id: string;
      conversation_id: string;
      conversation_title: string;
      sender_display_name: string;
      body: string;
      created_at: string;
    }>;

    res.json({ users, communities, messages: msgRows });
  });

  app.get('/api/notifications', requireAuth, (req: AuthedRequest, res) => {
    res.json({ notifications: listNotificationsForUser(db, req.auth!.userId) });
  });

  app.post('/api/notifications/read-all', requireAuth, (req: AuthedRequest, res) => {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.auth!.userId);
    res.json({ ok: true });
  });

  // --- WITTY AI REPLIES ---
  app.post('/api/ai/witty-reply', requireAuth, aiRateLimiter, async (req: AuthedRequest, res) => {
    const parsed = wittyReplyRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid AI reply request.' });
      return;
    }

    const actorId = req.auth!.userId;
    const settings = getUserSettings(db, actorId);
    if (!settings.ai_replies_enabled) {
      res.status(403).json({ error: 'Witty AI Reply suggestions are turned off in your Settings.' });
      return;
    }

    const { conversation_id, sarcasm_mode, draft_hint } = parsed.data;
    const isMember = db
      .prepare('SELECT 1 FROM conversation_members WHERE conversation_id = ? AND user_id = ?')
      .get(conversation_id, actorId);
    if (!isMember) {
      res.status(403).json({ error: 'Conversation membership required.' });
      return;
    }

    const recentRows = db
      .prepare(
        `SELECT m.body, u.display_name
         FROM messages m JOIN users u ON u.id = m.sender_id
         WHERE m.conversation_id = ? AND m.deleted_at IS NULL
         ORDER BY m.created_at DESC LIMIT 8`,
      )
      .all(conversation_id) as Array<{ body: string; display_name: string }>;

    const recentMessages = recentRows.reverse().map((r) => ({
      sender: r.display_name,
      body: r.body,
    }));

    try {
      const result = await generateWittyReplies({
        sarcasmMode: sarcasm_mode,
        recentMessages,
        draftHint: draft_hint,
      });
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'AI suggestion service failed.';
      res.status(502).json({ error: `Unable to generate AI replies: ${message}` });
    }
  });

  // --- SAFETY, MODERATION & ACCOUNT DATA ---
  app.post('/api/reports', requireAuth, (req: AuthedRequest, res) => {
    const parsed = reportCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid report.' });
      return;
    }
    const id = newId();
    db.prepare(
      `INSERT INTO content_reports (id, reporter_id, target_type, target_id, reason, details, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'open', ?)`,
    ).run(
      id,
      req.auth!.userId,
      parsed.data.target_type,
      parsed.data.target_id,
      parsed.data.reason,
      parsed.data.details ?? '',
      nowIso(),
    );
    res.status(201).json({ id, status: 'open' });
  });

  app.get('/api/moderation/overview', requireAuth, requireModerator, (_req, res) => {
    res.json({
      reports: listOpenReports(db),
      audit_logs: listAuditLogs(db),
    });
  });

  app.post('/api/moderation/reports/:id/resolve', requireAuth, requireModerator, (req: AuthedRequest, res) => {
    const parsed = reportResolveSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid resolution payload.' });
      return;
    }
    const reportId = String(req.params.id);
    const report = db.prepare('SELECT * FROM content_reports WHERE id = ?').get(reportId) as
      | Record<string, unknown>
      | undefined;
    if (!report) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }
    const now = nowIso();
    db.prepare(
      'UPDATE content_reports SET status = ?, resolved_by = ?, resolution_note = ?, resolved_at = ? WHERE id = ?',
    ).run(parsed.data.status, req.auth!.userId, parsed.data.resolution_note, now, reportId);

    if (parsed.data.delete_target_message && report.target_type === 'message') {
      const msg = db
        .prepare('SELECT conversation_id FROM messages WHERE id = ?')
        .get(String(report.target_id)) as { conversation_id: string } | undefined;
      db.prepare('UPDATE messages SET deleted_at = ?, is_pinned = 0 WHERE id = ?').run(
        now,
        String(report.target_id),
      );
      if (msg) {
        broadcastToConversation(msg.conversation_id, 'message:deleted', {
          conversation_id: msg.conversation_id,
          message_id: String(report.target_id),
          deleted_at: now,
        });
      }
    }

    db.prepare(
      'INSERT INTO audit_logs (id, actor_id, action, target_type, target_id, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ).run(
      newId(),
      req.auth!.userId,
      `report.${parsed.data.status}`,
      String(report.target_type),
      String(report.target_id),
      JSON.stringify({
        report_id: reportId,
        note: parsed.data.resolution_note,
        deleted_message: Boolean(parsed.data.delete_target_message),
      }),
      now,
    );

    res.json({
      reports: listOpenReports(db),
      audit_logs: listAuditLogs(db),
    });
  });

  app.get('/api/account/export', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.auth!.userId;
    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown>;
    const settings = getUserSettings(db, userId);
    const messages = db
      .prepare('SELECT id, conversation_id, body, created_at, edited_at FROM messages WHERE sender_id = ?')
      .all(userId);
    const communities = db
      .prepare(
        `SELECT c.id, c.name, cm.role, cm.joined_at FROM community_members cm
         JOIN communities c ON c.id = cm.community_id WHERE cm.user_id = ?`,
      )
      .all(userId);

    res.json({
      exported_at: nowIso(),
      profile: rowToProfile(userRow),
      settings,
      communities,
      authored_messages: messages,
    });
  });

  app.delete('/api/account', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.auth!.userId;
    db.prepare('DELETE FROM users WHERE id = ?').run(userId);
    res.json({ deleted: true });
  });

  // --- WEBSOCKET REAL-TIME ENGINE ---
  server.on('upgrade', async (request, socket, head) => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    if (url.pathname !== '/ws') {
      socket.destroy();
      return;
    }

    let token = url.searchParams.get('token');
    const protoHeader = request.headers['sec-websocket-protocol'];
    if (!token && typeof protoHeader === 'string') {
      const parts = protoHeader.split(',').map((p) => p.trim());
      if (parts.length >= 2 && parts[0] === 'sassverse-auth') {
        token = parts[1];
      }
    }

    if (!token) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    const resolved = await resolveBearerAuth(token);
    if (!resolved) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, resolved.userId);
    });
  });

  wss.on('connection', (ws: WebSocket, userId: string) => {
    let set = userSockets.get(userId);
    if (!set) {
      set = new Set();
      userSockets.set(userId, set);
    }
    set.add(ws);

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          event?: string;
          payload?: Record<string, unknown>;
        };
        const payload = msg.payload ?? {};
        const convId = typeof payload.conversation_id === 'string' ? payload.conversation_id : '';

        if (msg.event === 'typing' && convId) {
          const isMember = db
            .prepare('SELECT 1 FROM conversation_members WHERE conversation_id = ? AND user_id = ?')
            .get(convId, userId);
          if (!isMember) return;
          const user = db.prepare('SELECT display_name FROM users WHERE id = ?').get(userId) as
            | { display_name: string }
            | undefined;
          broadcastToConversation(convId, 'typing', {
            conversation_id: convId,
            user_id: userId,
            display_name: user?.display_name ?? 'Member',
            is_typing: Boolean(payload.is_typing),
          });
          return;
        }

        if (msg.event === 'call:start' && convId) {
          const isMember = db
            .prepare('SELECT 1 FROM conversation_members WHERE conversation_id = ? AND user_id = ?')
            .get(convId, userId);
          if (!isMember) return;

          const convRow = db.prepare('SELECT type FROM conversations WHERE id = ?').get(convId) as
            | { type: string }
            | undefined;
          if (!convRow) return;
          if (convRow.type === 'direct') {
            const other = db
              .prepare('SELECT user_id FROM conversation_members WHERE conversation_id = ? AND user_id != ?')
              .get(convId, userId) as { user_id: string } | undefined;
            if (other && isBlockedBetween(db, userId, other.user_id)) return;
          }

          const mode: CallMode = payload.mode === 'video' ? 'video' : 'audio';
          let room = activeCalls.get(convId);
          const isNew = !room;
          if (!room) {
            room = {
              call_id: newId(),
              conversation_id: convId,
              conversation_title: resolveConvDisplayTitle(convId, userId),
              mode,
              started_by: userId,
              started_at: nowIso(),
              had_multiple_participants: false,
              participants: new Map(),
            };
            activeCalls.set(convId, room);
          }

          const participant = getCallParticipantInfo(userId, room.mode);
          room.participants.set(userId, participant);
          if (room.participants.size >= 2) {
            room.had_multiple_participants = true;
          }

          const state = serializeCallState(room);
          broadcastToConversation(convId, 'call:state', { conversation_id: convId, call: state });

          if (isNew) {
            const others = db
              .prepare('SELECT user_id FROM conversation_members WHERE conversation_id = ? AND user_id != ?')
              .all(convId, userId) as Array<{ user_id: string }>;
            broadcastToUsers(
              others.map((o) => o.user_id),
              'call:incoming',
              {
                conversation_id: convId,
                call: state,
                caller: participant,
              },
            );
          }
          return;
        }

        if (msg.event === 'call:join' && convId) {
          const isMember = db
            .prepare('SELECT 1 FROM conversation_members WHERE conversation_id = ? AND user_id = ?')
            .get(convId, userId);
          if (!isMember) return;
          const room = activeCalls.get(convId);
          if (!room) return;
          const participant = getCallParticipantInfo(userId, room.mode);
          if (typeof payload.muted === 'boolean') participant.muted = payload.muted;
          if (typeof payload.video_enabled === 'boolean') participant.video_enabled = payload.video_enabled;
          room.participants.set(userId, participant);
          if (room.participants.size >= 2) {
            room.had_multiple_participants = true;
          }
          broadcastToConversation(convId, 'call:state', {
            conversation_id: convId,
            call: serializeCallState(room),
          });
          return;
        }

        if (msg.event === 'call:leave' && convId) {
          removeUserFromCall(convId, userId);
          return;
        }

        if (msg.event === 'call:decline' && convId) {
          const room = activeCalls.get(convId);
          if (!room) return;
          const decliner = db.prepare('SELECT display_name FROM users WHERE id = ?').get(userId) as
            | { display_name: string }
            | undefined;
          broadcastToConversation(convId, 'call:declined', {
            conversation_id: convId,
            call_id: room.call_id,
            user_id: userId,
            display_name: decliner?.display_name ?? 'Member',
          });
          const convRow = db.prepare('SELECT type FROM conversations WHERE id = ?').get(convId) as
            | { type: string }
            | undefined;
          if (convRow?.type === 'direct' && room.participants.size <= 1) {
            for (const pid of Array.from(room.participants.keys())) {
              removeUserFromCall(convId, pid);
            }
          }
          return;
        }

        if (msg.event === 'call:media_state' && convId) {
          const room = activeCalls.get(convId);
          const existing = room?.participants.get(userId);
          if (!room || !existing) return;
          if (typeof payload.muted === 'boolean') existing.muted = payload.muted;
          if (typeof payload.video_enabled === 'boolean') existing.video_enabled = payload.video_enabled;
          broadcastToConversation(convId, 'call:state', {
            conversation_id: convId,
            call: serializeCallState(room),
          });
          return;
        }

        if (msg.event === 'call:signal' && convId) {
          const targetUserId = typeof payload.target_user_id === 'string' ? payload.target_user_id : '';
          const signalType = typeof payload.signal_type === 'string' ? payload.signal_type : '';
          if (!targetUserId || !['offer', 'answer', 'ice'].includes(signalType)) return;
          const room = activeCalls.get(convId);
          if (!room || !room.participants.has(userId) || !room.participants.has(targetUserId)) return;
          broadcastToUsers([targetUserId], 'call:signal', {
            conversation_id: convId,
            call_id: room.call_id,
            from_user_id: userId,
            signal_type: signalType,
            data: payload.data,
          });
        }
      } catch {
        // Ignore malformed client frames
      }
    });

    ws.on('close', () => {
      const sockets = userSockets.get(userId);
      if (sockets) {
        sockets.delete(ws);
        if (sockets.size === 0) {
          userSockets.delete(userId);
          for (const convId of Array.from(activeCalls.keys())) {
            removeUserFromCall(convId, userId);
          }
        }
      }
    });
  });

  async function close(): Promise<void> {
    for (const client of wss.clients) {
      client.close();
    }
    await new Promise<void>((resolve) => wss.close(() => resolve()));
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
  }

  return { app, server, wss, close };
}

export function resolveDistPath(): string {
  return path.resolve(process.cwd(), 'dist');
}
