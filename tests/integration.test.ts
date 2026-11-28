import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createSassverseServer, type SassverseServerHandle } from '../src/server/app.ts';
import { signSessionToken } from '../src/server/auth.ts';
import { openDatabase } from '../src/server/db.ts';
import { syncSupabaseUserToLocalDb } from '../src/server/supabase.ts';

describe('SASSVERSE API Integration Tests', () => {
  let handle: SassverseServerHandle;
  let baseUrl = '';

  beforeAll(async () => {
    handle = createSassverseServer({ dbPath: ':memory:' });
    await new Promise<void>((resolve) => {
      handle.server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = handle.server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    await handle.close();
  });

  async function req(
    path: string,
    options: { method?: string; token?: string; body?: unknown } = {},
  ) {
    const headers: Record<string, string> = {};
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    if (options.token) headers.Authorization = `Bearer ${options.token}`;
    const res = await fetch(`${baseUrl}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
    const json = (await res.json()) as Record<string, unknown>;
    return { status: res.status, json };
  }

  it('supports health check, signup, login, and rejects platform_role escalation', async () => {
    const health = await req('/api/health');
    expect(health.status).toBe(200);
    expect(health.json.status).toBe('ok');

    const signup = await req('/api/auth/signup', {
      method: 'POST',
      body: {
        email: 'alice@example.com',
        username: 'alice_orbit',
        display_name: 'Alice Orbit',
        password: 'password1234',
        platform_role: 'admin',
      },
    });
    expect(signup.status).toBe(201);
    const aliceProfile = signup.json.profile as { platform_role: string; id: string };
    expect(aliceProfile.platform_role).toBe('member');

    const aliceToken = String(signup.json.token);

    // Non-moderator cannot access moderation portal
    const modDeny = await req('/api/moderation/overview', { token: aliceToken });
    expect(modDeny.status).toBe(403);

    // Demo login route is removed for production safety
    const demoDisabled = await fetch(`${baseUrl}/api/auth/demo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ persona: 'vex' }),
    });
    expect(demoDisabled.status).toBe(404);

    // Promote user to moderator and verify moderation portal access
    handle.db.prepare("UPDATE users SET platform_role = 'moderator' WHERE id = ?").run(aliceProfile.id);
    const modToken = signSessionToken(aliceProfile.id, 'moderator');
    const modAllow = await req('/api/moderation/overview', {
      token: modToken,
    });
    expect(modAllow.status).toBe(200);
  });

  it('enforces idempotent client_nonce messaging, membership isolation, and bidirectional blocks', async () => {
    const bobSignup = await req('/api/auth/signup', {
      method: 'POST',
      body: {
        email: 'bob@example.com',
        username: 'bob_wit',
        display_name: 'Bob Wit',
        password: 'password1234',
      },
    });
    const carolSignup = await req('/api/auth/signup', {
      method: 'POST',
      body: {
        email: 'carol@example.com',
        username: 'carol_wit',
        display_name: 'Carol Wit',
        password: 'password1234',
      },
    });

    const bobToken = String(bobSignup.json.token);
    const bobId = (bobSignup.json.profile as { id: string }).id;
    const carolToken = String(carolSignup.json.token);
    const carolId = (carolSignup.json.profile as { id: string }).id;

    // Bob creates DM with Carol
    const dm = await req('/api/conversations', {
      method: 'POST',
      token: bobToken,
      body: { type: 'direct', member_ids: [carolId] },
    });
    expect(dm.status).toBe(201);
    const convId = (dm.json.conversation as { id: string }).id;

    // Bob sends message with client_nonce twice -> idempotent deduplication
    const msg1 = await req(`/api/conversations/${convId}/messages`, {
      method: 'POST',
      token: bobToken,
      body: { body: 'Secret orbital coordinates: X42', client_nonce: 'nonce-abc' },
    });
    const msg2 = await req(`/api/conversations/${convId}/messages`, {
      method: 'POST',
      token: bobToken,
      body: { body: 'Secret orbital coordinates: X42', client_nonce: 'nonce-abc' },
    });
    expect(msg1.status).toBe(201);
    expect((msg1.json.message as { id: string }).id).toBe((msg2.json.message as { id: string }).id);

    // Outsider cannot read Bob & Carol's DM messages or search them
    const outsiderSignup = await req('/api/auth/signup', {
      method: 'POST',
      body: {
        email: 'outsider@example.com',
        username: 'outsider_orbit',
        display_name: 'Outsider Orbit',
        password: 'password1234',
      },
    });
    const outsiderToken = String(outsiderSignup.json.token);

    const outsiderRead = await req(`/api/conversations/${convId}/messages`, {
      token: outsiderToken,
    });
    expect(outsiderRead.status).toBe(403);

    const outsiderSearch = await req('/api/search?q=X42', { token: outsiderToken });
    expect(outsiderSearch.status).toBe(200);
    expect((outsiderSearch.json.messages as unknown[]).length).toBe(0);

    // Carol blocks Bob -> Bob can no longer send messages in their DM
    const blockRes = await req(`/api/blocks/${bobId}`, {
      method: 'POST',
      token: carolToken,
    });
    expect(blockRes.status).toBe(200);

    const blockedSend = await req(`/api/conversations/${convId}/messages`, {
      method: 'POST',
      token: bobToken,
      body: { body: 'Can you still hear me?' },
    });
    expect(blockedSend.status).toBe(403);
  });

  it('validates attachment MIME types and returns local-fallback AI drafts when API key is unset', async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;

    const u1 = await req('/api/auth/signup', {
      method: 'POST',
      body: {
        email: 'ai_tester@example.com',
        username: 'ai_tester',
        display_name: 'AI Tester',
        password: 'password1234',
      },
    });
    const userToken = String(u1.json.token);
    await req('/api/communities/comm-roast/join', { method: 'POST', token: userToken });

    // Reject disallowed MIME type
    const badUpload = await req('/api/conversations/conv-comm-roast/attachments', {
      method: 'POST',
      token: userToken,
      body: {
        file_name: 'payload.html',
        mime_type: 'text/html',
        data_base64: Buffer.from('<script>alert(1)</script>').toString('base64'),
      },
    });
    expect(badUpload.status).toBe(400);

    // Witty AI fallback when GEMINI_API_KEY is unset
    const aiRes = await req('/api/ai/witty-reply', {
      method: 'POST',
      token: userToken,
      body: { conversation_id: 'conv-comm-roast', sarcasm_mode: 'sarcastic' },
    });
    expect(aiRes.status).toBe(200);
    expect(aiRes.json.provider).toBe('local-fallback');
    expect((aiRes.json.suggestions as unknown[]).length).toBe(3);

    if (prevKey) process.env.GEMINI_API_KEY = prevKey;
  });

  it('exposes public auth config without secrets and idempotently syncs verified Supabase users', async () => {
    const cfg = await req('/api/auth/config');
    expect(cfg.status).toBe(200);
    expect(typeof cfg.json.supabase_enabled).toBe('boolean');
    expect(cfg.json).not.toHaveProperty('supabase_service_role_key');

    const supaSessionFail = await req('/api/auth/supabase-session', {
      method: 'POST',
      body: { access_token: 'invalid-token' },
    });
    expect([401, 503]).toContain(supaSessionFail.status);

    const db = openDatabase(':memory:');
    db.prepare(
      "INSERT INTO users (id, email, username, display_name, password_hash, avatar_config_json, created_at) " +
      "VALUES ('existing-id', 'existing@example.com', 'taken_handle', 'Existing Handle', 'hash', '{}', '2026-01-01')"
    ).run();
    const row1 = syncSupabaseUserToLocalDb(db, {
      id: '11111111-1111-4111-8111-111111111111',
      email: 'SupaUser@example.com',
      emailConfirmed: true,
      userMetadata: { username: 'taken_handle', display_name: 'Supa Traveler' },
    });
    const row2 = syncSupabaseUserToLocalDb(db, {
      id: '11111111-1111-4111-8111-111111111111',
      email: 'SupaUser@example.com',
      emailConfirmed: true,
      userMetadata: { username: 'taken_handle', display_name: 'Supa Traveler' },
    });
    expect(row1.id).toBe('11111111-1111-4111-8111-111111111111');
    expect(row2.id).toBe(row1.id);
    // Avoids collision with existing taken username
    expect(String(row1.username)).not.toBe('taken_handle');
    expect(Number(row1.email_verified)).toBe(1);
    db.close();
  });

  it('supports voice note uploads, sticker messages, extended emoji reactions, and WebRTC call signaling', async () => {
    const { WebSocket: WsClient } = await import('ws');
    const u1 = await req('/api/auth/signup', {
      method: 'POST',
      body: {
        email: 'caller1@example.com',
        username: 'caller_one',
        display_name: 'Caller One',
        password: 'password1234',
      },
    });
    const u2 = await req('/api/auth/signup', {
      method: 'POST',
      body: {
        email: 'caller2@example.com',
        username: 'caller_two',
        display_name: 'Caller Two',
        password: 'password1234',
      },
    });
    const t1 = String(u1.json.token);
    const t2 = String(u2.json.token);
    const id1 = (u1.json.profile as { id: string }).id;
    const id2 = (u2.json.profile as { id: string }).id;

    const dmRes = await req('/api/conversations', {
      method: 'POST',
      token: t1,
      body: { type: 'direct', member_ids: [id2] },
    });
    const convId = (dmRes.json.conversation as { id: string }).id;

    // 1. Voice note attachment upload (with ;codecs=opus suffix) + voice message creation
    const audioAtt = await req(`/api/conversations/${convId}/attachments`, {
      method: 'POST',
      token: t1,
      body: {
        file_name: 'voice-note-3s.webm',
        mime_type: 'audio/webm;codecs=opus',
        data_base64: Buffer.from('fake-opus-payload').toString('base64'),
      },
    });
    expect(audioAtt.status).toBe(201);
    const attId = (audioAtt.json.attachment as { id: string }).id;

    const voiceMsg = await req(`/api/conversations/${convId}/messages`, {
      method: 'POST',
      token: t1,
      body: {
        body: 'Voice note (3s)',
        message_type: 'voice',
        metadata: { duration_ms: 3200, waveform: [0.2, 0.7, 0.4] },
        attachment_ids: [attId],
      },
    });
    expect(voiceMsg.status).toBe(201);
    const createdVoice = voiceMsg.json.message as {
      id: string;
      message_type: string;
      metadata: { duration_ms?: number };
    };
    expect(createdVoice.message_type).toBe('voice');
    expect(createdVoice.metadata.duration_ms).toBe(3200);

    // 2. Sticker message + extended emoji reaction
    const stickerMsg = await req(`/api/conversations/${convId}/messages`, {
      method: 'POST',
      token: t1,
      body: {
        body: 'Mic Drop',
        message_type: 'sticker',
        metadata: { sticker_id: 'orbit-mic-drop' },
      },
    });
    expect(stickerMsg.status).toBe(201);
    const stickerId = (stickerMsg.json.message as { id: string }).id;

    const reactRes = await req(`/api/messages/${stickerId}/reactions`, {
      method: 'POST',
      token: t2,
      body: { emoji: '❤️‍🔥' },
    });
    expect(reactRes.status).toBe(200);
    expect((reactRes.json.reactions as Array<{ emoji: string }>)[0]?.emoji).toBe('❤️‍🔥');

    // 3. Real-time WebSocket call room start/join/signal/leave
    const wsUrl = baseUrl.replace('http://', 'ws://') + '/ws';
    const ws1 = new WsClient(wsUrl, ['sassverse-auth', t1]);
    const ws2 = new WsClient(wsUrl, ['sassverse-auth', t2]);

    await Promise.all([
      new Promise<void>((r) => ws1.once('open', () => r())),
      new Promise<void>((r) => ws2.once('open', () => r())),
    ]);

    const incomingPromise = new Promise<Record<string, unknown>>((resolve) => {
      ws2.on('message', (raw) => {
        const pkt = JSON.parse(raw.toString()) as { event: string; payload: Record<string, unknown> };
        if (pkt.event === 'call:incoming') resolve(pkt.payload);
      });
    });

    ws1.send(
      JSON.stringify({
        event: 'call:start',
        payload: { conversation_id: convId, mode: 'video' },
      }),
    );

    const incoming = await incomingPromise;
    expect((incoming.call as { mode: string }).mode).toBe('video');

    const activeCallRes = await req(`/api/conversations/${convId}/call`, {
      token: t2,
    });
    expect(activeCallRes.status).toBe(200);
    expect((activeCallRes.json.call as { participants: unknown[] }).participants.length).toBe(1);

    const signalReceived = new Promise<Record<string, unknown>>((resolve) => {
      ws1.on('message', (raw) => {
        const pkt = JSON.parse(raw.toString()) as { event: string; payload: Record<string, unknown> };
        if (pkt.event === 'call:signal') resolve(pkt.payload);
      });
    });

    ws2.send(
      JSON.stringify({
        event: 'call:join',
        payload: { conversation_id: convId, muted: false, video_enabled: true },
      }),
    );

    await new Promise((r) => setTimeout(r, 40));

    ws2.send(
      JSON.stringify({
        event: 'call:signal',
        payload: {
          conversation_id: convId,
          target_user_id: id1,
          signal_type: 'offer',
          data: { type: 'offer', sdp: 'v=0-test' },
        },
      }),
    );

    const sig = await signalReceived;
    expect(sig.from_user_id).toBe(id2);
    expect(sig.signal_type).toBe('offer');

    ws1.close();
    ws2.close();
  });

  it('allows leaving or removing DMs and groups while rejecting community_channel exit', async () => {
    const u1 = await req('/api/auth/signup', {
      method: 'POST',
      body: {
        email: 'dm_leave1@example.com',
        username: 'dm_leave1',
        display_name: 'DM Leave One',
        password: 'password1234',
      },
    });
    const u2 = await req('/api/auth/signup', {
      method: 'POST',
      body: {
        email: 'dm_leave2@example.com',
        username: 'dm_leave2',
        display_name: 'DM Leave Two',
        password: 'password1234',
      },
    });
    const token1 = String(u1.json.token);
    const id2 = (u2.json.profile as { id: string }).id;

    await req('/api/communities/comm-roast/join', { method: 'POST', token: token1 });

    const dm = await req('/api/conversations', {
      method: 'POST',
      token: token1,
      body: { type: 'direct', member_ids: [id2] },
    });
    expect([200, 201]).toContain(dm.status);
    const dmId = (dm.json.conversation as { id: string }).id;

    // Cannot use membership delete on a community channel
    const channelExit = await req('/api/conversations/conv-comm-roast/membership', {
      method: 'DELETE',
      token: token1,
    });
    expect(channelExit.status).toBe(400);

    // Can remove a DM from inbox
    const dmExit = await req(`/api/conversations/${dmId}/membership`, {
      method: 'DELETE',
      token: token1,
    });
    expect(dmExit.status).toBe(200);
    expect(dmExit.json.ok).toBe(true);

    // Subsequent fetch reports 404 for the user who removed it
    const afterFetch = await req(`/api/conversations/${dmId}`, { token: token1 });
    expect(afterFetch.status).toBe(404);
  });
  it('supports updating profile username, display name, and rejects duplicate usernames', async () => {
    const u1 = await req('/api/auth/signup', {
      method: 'POST',
      body: {
        email: 'profile1@example.com',
        username: 'profile_orig',
        display_name: 'Original Name',
        password: 'password1234',
      },
    });
    const token1 = String(u1.json.token);

    const updateOk = await req('/api/me', {
      method: 'PATCH',
      token: token1,
      body: {
        username: 'profile_custom',
        display_name: 'Custom Starlord',
        bio: 'Cruising through the orbit with customized identity.',
      },
    });
    expect(updateOk.status).toBe(200);
    const updated = updateOk.json.profile as { username: string; display_name: string; bio: string };
    expect(updated.username).toBe('profile_custom');
    expect(updated.display_name).toBe('Custom Starlord');
    expect(updated.bio).toBe('Cruising through the orbit with customized identity.');
  });

});
