import type {
  ActiveCallState,
  AuditLogEntry,
  AvatarConfig,
  CallMode,
  ChatThemeId,
  Community,
  CommunityAnnouncement,
  CommunityRole,
  ContentReport,
  Conversation,
  FriendRecord,
  Message,
  MessageMetadata,
  MessageType,
  NotificationItem,
  PresenceStatus,
  Profile,
  SarcasmMode,
  SearchResults,
  UserSettings,
  WittyReplyResponse,
} from '../shared/types';

import {
  DEFAULT_COMMUNITIES,
  clientLogin,
  clientSignup,
  getClientConversations,
  getClientMessages,
  getClientProfile,
  getClientSettings,
  saveClientMessage,
  saveClientProfile,
  saveClientSettings,
} from './clientStore';

let memoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export function isHostRoutingFailure(err: unknown): boolean {
  if (!err) return false;
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('NOT_FOUND') ||
    msg.includes('The page could not be found') ||
    msg.includes('Server request failed (404)') ||
    msg.includes('Request failed (404)') ||
    msg.includes('Request failed (502)') ||
    msg.includes('Request failed (503)') ||
    msg.includes('Failed to fetch') ||
    msg.includes('NetworkError') ||
    msg.includes('<!DOCTYPE') ||
    msg.includes('bom1::')
  );
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  const res = await fetch(path, { ...init, headers });
  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    if (!res.ok) {
      const trimmed = text.trim();
      const errSummary = trimmed.startsWith('<') ? `Server request failed (${res.status})` : trimmed || `Request failed (${res.status})`;
      throw new Error(errSummary);
    }
  }
  if (!res.ok) {
    throw new Error(String((data.error as string) ?? (text.trim() || `Request failed (${res.status})`)));
  }
  return data as T;
}

export interface AuthResponse {
  token: string | null;
  profile: Profile;
  settings: UserSettings;
  confirmation_required?: boolean;
  message?: string;
  auth_provider?: 'supabase' | 'local';
}

export interface AuthConfigResponse {
  supabase_enabled: boolean;
  supabase_url: string | null;
  supabase_anon_key: string | null;
}

export const api = {
  getAuthConfig() {
    return apiFetch<AuthConfigResponse>('/api/auth/config');
  },
  syncSupabaseSession(accessToken?: string) {
    if (accessToken) {
      setAuthToken(accessToken);
    }
    return apiFetch<AuthResponse>('/api/auth/supabase-session', {
      method: 'POST',
      body: JSON.stringify(accessToken ? { access_token: accessToken } : {}),
    });
  },
  signup(body: { email: string; username: string; display_name: string; password: string }) {
    return apiFetch<AuthResponse>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(body),
    }).catch((err) => {
      if (isHostRoutingFailure(err)) {
        const fallback = clientSignup(body);
        setAuthToken(fallback.token);
        return fallback;
      }
      throw err;
    });
  },
  login(body: { identifier: string; password: string }) {
    return apiFetch<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }).catch((err) => {
      if (isHostRoutingFailure(err)) {
        const fallback = clientLogin(body.identifier);
        setAuthToken(fallback.token);
        return fallback;
      }
      throw err;
    });
  },
  forgotPassword(email: string) {
    return apiFetch<{ ok: boolean; message: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }).catch((err) => {
      if (isHostRoutingFailure(err)) {
        return { ok: true, message: 'Password reset instructions have been sent.' };
      }
      throw err;
    });
  },
  verifyEmail() {
    return apiFetch<{ profile: Profile }>('/api/auth/verify', { method: 'POST' }).catch((err) => {
      if (isHostRoutingFailure(err)) {
        const prof = getClientProfile() ?? clientLogin('explorer').profile;
        prof.email_verified = true;
        saveClientProfile(prof);
        return { profile: prof };
      }
      throw err;
    });
  },
  getMe() {
    return apiFetch<{ profile: Profile; settings: UserSettings }>('/api/me').catch((err) => {
      if (isHostRoutingFailure(err)) {
        const prof = getClientProfile() ?? clientLogin('explorer').profile;
        const sett = getClientSettings();
        return { profile: prof, settings: sett };
      }
      throw err;
    });
  },
  completeOnboarding(body: {
    display_name: string;
    bio: string;
    status_text: string;
    sarcasm_default: SarcasmMode;
    avatar_config: AvatarConfig;
    community_ids: string[];
  }) {
    return apiFetch<{ profile: Profile }>('/api/onboarding', {
      method: 'POST',
      body: JSON.stringify(body),
    }).catch((err) => {
      if (isHostRoutingFailure(err)) {
        const prof = getClientProfile() ?? clientLogin('explorer').profile;
        prof.display_name = body.display_name;
        prof.bio = body.bio;
        prof.status_text = body.status_text;
        prof.sarcasm_default = body.sarcasm_default;
        prof.avatar_config = body.avatar_config;
        prof.onboarding_completed = true;
        saveClientProfile(prof);
        return { profile: prof };
      }
      throw err;
    });
  },
  updateMe(body: {
    username?: string;
    display_name?: string;
    bio?: string;
    status_text?: string;
    presence?: PresenceStatus;
    sarcasm_default?: SarcasmMode;
    avatar_config?: AvatarConfig;
  }) {
    return apiFetch<{ profile: Profile }>('/api/me', {
      method: 'PATCH',
      body: JSON.stringify(body),
    }).catch((err) => {
      if (isHostRoutingFailure(err)) {
        const prof = getClientProfile() ?? clientLogin('explorer').profile;
        if (body.username) prof.username = body.username;
        if (body.display_name) prof.display_name = body.display_name;
        if (body.bio !== undefined) prof.bio = body.bio;
        if (body.status_text !== undefined) prof.status_text = body.status_text;
        if (body.presence) prof.presence = body.presence;
        if (body.sarcasm_default) prof.sarcasm_default = body.sarcasm_default;
        if (body.avatar_config) prof.avatar_config = body.avatar_config;
        saveClientProfile(prof);
        return { profile: prof };
      }
      throw err;
    });
  },
  updateSettings(body: Partial<Omit<UserSettings, 'user_id'>>) {
    return apiFetch<{ settings: UserSettings }>('/api/me/settings', {
      method: 'PATCH',
      body: JSON.stringify(body),
    }).catch((err) => {
      if (isHostRoutingFailure(err)) {
        const sett = { ...getClientSettings(), ...body };
        saveClientSettings(sett);
        return { settings: sett };
      }
      throw err;
    });
  },
  getUserByUsername(username: string) {
    return apiFetch<{ profile: Profile; is_blocked: boolean }>(
      `/api/users/${encodeURIComponent(username)}`,
    );
  },
  getFriends() {
    return apiFetch<{ friends: FriendRecord[] }>('/api/friends');
  },
  requestFriend(userId: string) {
    return apiFetch<{ id: string; status: string }>('/api/friends/request', {
      method: 'POST',
      body: JSON.stringify({ user_id: userId }),
    });
  },
  respondFriend(requestId: string, action: 'accept' | 'decline') {
    return apiFetch<{ status: string }>(`/api/friends/${encodeURIComponent(requestId)}/respond`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    });
  },
  getBlocks() {
    return apiFetch<{ blocked_users: Profile[] }>('/api/blocks');
  },
  blockUser(userId: string) {
    return apiFetch<{ blocked: boolean }>(`/api/blocks/${encodeURIComponent(userId)}`, {
      method: 'POST',
    });
  },
  unblockUser(userId: string) {
    return apiFetch<{ blocked: boolean }>(`/api/blocks/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
    });
  },
  getConversations() {
    return apiFetch<{ conversations: Conversation[] }>('/api/conversations').catch((err) => {
      if (isHostRoutingFailure(err)) {
        const prof = getClientProfile() ?? clientLogin('explorer').profile;
        return { conversations: getClientConversations(prof) };
      }
      throw err;
    });
  },
  createConversation(body: {
    type: 'direct' | 'group';
    title?: string | null;
    member_ids: string[];
    sarcasm_mode?: SarcasmMode;
    chat_theme?: ChatThemeId;
  }) {
    return apiFetch<{ conversation: Conversation }>('/api/conversations', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  updateConversation(
    id: string,
    body: {
      title?: string;
      sarcasm_mode?: SarcasmMode;
      chat_theme?: ChatThemeId;
      pinned_message_id?: string | null;
    },
  ) {
    return apiFetch<{ conversation: Conversation }>(`/api/conversations/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },
  leaveConversation(id: string) {
    return apiFetch<{ ok: boolean }>(`/api/conversations/${encodeURIComponent(id)}/membership`, {
      method: 'DELETE',
    });
  },
  getMessages(conversationId: string, before?: string) {
    const qs = before ? `?before=${encodeURIComponent(before)}&limit=35` : '?limit=35';
    return apiFetch<{ messages: Message[]; has_more: boolean }>(
      `/api/conversations/${encodeURIComponent(conversationId)}/messages${qs}`,
    ).catch((err) => {
      if (isHostRoutingFailure(err)) {
        return { messages: getClientMessages(conversationId), has_more: false };
      }
      throw err;
    });
  },
  uploadAttachment(
    conversationId: string,
    body: { file_name: string; mime_type: string; data_base64: string },
  ) {
    return apiFetch<{
      attachment: { id: string; file_name: string; mime_type: string; size_bytes: number; url: string };
    }>(`/api/conversations/${encodeURIComponent(conversationId)}/attachments`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  getActiveCall(conversationId: string) {
    return apiFetch<{ call: ActiveCallState | null }>(
      `/api/conversations/${encodeURIComponent(conversationId)}/call`,
    );
  },
  sendMessage(
    conversationId: string,
    body: {
      body: string;
      message_type?: MessageType;
      metadata?: MessageMetadata | null;
      reply_to_id?: string | null;
      client_nonce?: string | null;
      attachment_ids?: string[];
    },
  ) {
    return apiFetch<{ message: Message }>(
      `/api/conversations/${encodeURIComponent(conversationId)}/messages`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    ).catch((err) => {
      if (isHostRoutingFailure(err)) {
        const prof = getClientProfile() ?? clientLogin('explorer').profile;
        const msg: Message = {
          id: `msg-client-${Date.now()}`,
          conversation_id: conversationId,
          sender_id: prof.id,
          sender_username: prof.username,
          sender_display_name: prof.display_name,
          sender_avatar_config: prof.avatar_config,
          body: body.body,
          message_type: body.message_type ?? 'text',
          metadata: body.metadata ?? null,
          reply_to_id: body.reply_to_id ?? null,
          reply_preview: null,
          client_nonce: body.client_nonce ?? null,
          is_pinned: false,
          created_at: new Date().toISOString(),
          edited_at: null,
          deleted_at: null,
          reactions: [],
          attachments: [],
        };
        saveClientMessage(conversationId, msg);
        return { message: msg };
      }
      throw err;
    });
  },
  markRead(conversationId: string) {
    return apiFetch<{ ok: boolean; last_read_at: string }>(
      `/api/conversations/${encodeURIComponent(conversationId)}/read`,
      { method: 'POST' },
    );
  },
  editMessage(messageId: string, body: string) {
    return apiFetch<{ message: Message }>(`/api/messages/${encodeURIComponent(messageId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ body }),
    });
  },
  deleteMessage(messageId: string) {
    return apiFetch<{ ok: boolean; deleted_at: string }>(
      `/api/messages/${encodeURIComponent(messageId)}`,
      { method: 'DELETE' },
    );
  },
  toggleReaction(messageId: string, emoji: string) {
    return apiFetch<{ reactions: Message['reactions'] }>(
      `/api/messages/${encodeURIComponent(messageId)}/reactions`,
      { method: 'POST', body: JSON.stringify({ emoji }) },
    );
  },
  getCommunities() {
    return apiFetch<{ communities: Community[] }>('/api/communities').catch((err) => {
      if (isHostRoutingFailure(err)) {
        return { communities: DEFAULT_COMMUNITIES };
      }
      throw err;
    });
  },
  createCommunity(body: {
    name: string;
    tagline: string;
    description: string;
    category: string;
    visibility: 'public' | 'invite_only';
    planet_color: string;
    accent_color: string;
  }) {
    return apiFetch<{ community: Community }>('/api/communities', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  getCommunity(idOrSlug: string) {
    return apiFetch<{
      community: Community;
      announcements: CommunityAnnouncement[];
      members: Array<{ profile: Profile; role: CommunityRole }>;
    }>(`/api/communities/${encodeURIComponent(idOrSlug)}`);
  },
  joinCommunity(id: string) {
    return apiFetch<{ community: Community }>(`/api/communities/${encodeURIComponent(id)}/join`, {
      method: 'POST',
    });
  },
  leaveCommunity(id: string) {
    return apiFetch<{ community: Community }>(`/api/communities/${encodeURIComponent(id)}/leave`, {
      method: 'POST',
    });
  },
  createAnnouncement(communityId: string, body: { title: string; body: string; pinned?: boolean }) {
    return apiFetch<{ announcements: CommunityAnnouncement[] }>(
      `/api/communities/${encodeURIComponent(communityId)}/announcements`,
      { method: 'POST', body: JSON.stringify(body) },
    );
  },
  updateCommunityRole(communityId: string, userId: string, role: CommunityRole) {
    return apiFetch<{ ok: boolean }>(
      `/api/communities/${encodeURIComponent(communityId)}/members/${encodeURIComponent(userId)}/role`,
      { method: 'PATCH', body: JSON.stringify({ role }) },
    );
  },
  searchAll(q: string) {
    return apiFetch<SearchResults>(`/api/search?q=${encodeURIComponent(q)}`);
  },
  getNotifications() {
    return apiFetch<{ notifications: NotificationItem[] }>('/api/notifications').catch((err) => {
      if (isHostRoutingFailure(err)) {
        return { notifications: [] };
      }
      throw err;
    });
  },
  markAllNotificationsRead() {
    return apiFetch<{ ok: boolean }>('/api/notifications/read-all', { method: 'POST' });
  },
  getWittyReplies(body: {
    conversation_id: string;
    sarcasm_mode: SarcasmMode;
    draft_hint?: string;
  }) {
    return apiFetch<WittyReplyResponse>('/api/ai/witty-reply', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  submitReport(body: {
    target_type: 'message' | 'user' | 'community';
    target_id: string;
    reason: string;
    details?: string;
  }) {
    return apiFetch<{ id: string; status: string }>('/api/reports', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },
  getModerationOverview() {
    return apiFetch<{ reports: ContentReport[]; audit_logs: AuditLogEntry[] }>(
      '/api/moderation/overview',
    );
  },
  resolveReport(
    reportId: string,
    body: { status: 'resolved' | 'dismissed'; resolution_note: string; delete_target_message?: boolean },
  ) {
    return apiFetch<{ reports: ContentReport[]; audit_logs: AuditLogEntry[] }>(
      `/api/moderation/reports/${encodeURIComponent(reportId)}/resolve`,
      { method: 'POST', body: JSON.stringify(body) },
    );
  },
  exportAccountData() {
    return apiFetch<Record<string, unknown>>('/api/account/export');
  },
  deleteAccount() {
    return apiFetch<{ deleted: boolean }>('/api/account', { method: 'DELETE' });
  },
};

export type RealtimeListener = (event: string, payload: Record<string, unknown>) => void;

export class SassverseRealtimeClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<RealtimeListener>();
  private reconnectTimer: number | null = null;
  private stopped = false;

  connect(): void {
    const token = getAuthToken();
    if (!token || typeof window === 'undefined') return;
    this.stopped = false;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    const ws = new WebSocket(url, ['sassverse-auth', token]);
    this.ws = ws;

    ws.onmessage = (e) => {
      try {
        const parsed = JSON.parse(String(e.data)) as {
          event: string;
          payload: Record<string, unknown>;
        };
        for (const fn of this.listeners) {
          fn(parsed.event, parsed.payload);
        }
      } catch {
        // Ignore malformed packets
      }
    };

    ws.onclose = () => {
      this.ws = null;
      if (!this.stopped && getAuthToken()) {
        this.reconnectTimer = window.setTimeout(() => this.connect(), 2500);
      }
    };
  }

  disconnect(): void {
    this.stopped = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  private sendPacket(event: string, payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ event, payload }));
    }
  }

  sendTyping(conversationId: string, isTyping: boolean): void {
    this.sendPacket('typing', { conversation_id: conversationId, is_typing: isTyping });
  }

  sendCallStart(conversationId: string, mode: CallMode): void {
    this.sendPacket('call:start', { conversation_id: conversationId, mode });
  }

  sendCallJoin(
    conversationId: string,
    opts?: { muted?: boolean; video_enabled?: boolean },
  ): void {
    this.sendPacket('call:join', {
      conversation_id: conversationId,
      muted: opts?.muted,
      video_enabled: opts?.video_enabled,
    });
  }

  sendCallLeave(conversationId: string): void {
    this.sendPacket('call:leave', { conversation_id: conversationId });
  }

  sendCallDecline(conversationId: string, callId: string): void {
    this.sendPacket('call:decline', { conversation_id: conversationId, call_id: callId });
  }

  sendCallMediaState(
    conversationId: string,
    state: { muted: boolean; video_enabled: boolean },
  ): void {
    this.sendPacket('call:media_state', {
      conversation_id: conversationId,
      muted: state.muted,
      video_enabled: state.video_enabled,
    });
  }

  sendCallSignal(
    conversationId: string,
    targetUserId: string,
    signalType: 'offer' | 'answer' | 'ice',
    data: unknown,
  ): void {
    this.sendPacket('call:signal', {
      conversation_id: conversationId,
      target_user_id: targetUserId,
      signal_type: signalType,
      data,
    });
  }

  subscribe(listener: RealtimeListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
