import { describe, expect, it } from 'vitest';
import {
  buildLocalWittyReplies,
  canDeleteMessage,
  canModerateCommunity,
  extractSafeLinks,
  isPlatformModerator,
  sanitizeExternalUrl,
} from '../src/shared/sarcasm.ts';
import {
  communityCreateSchema,
  messageCreateSchema,
  signupSchema,
} from '../src/shared/validation.ts';

describe('SASSVERSE Shared Domain & Validation', () => {
  it('validates clean signup payloads and rejects weak passwords or invalid usernames', () => {
    const ok = signupSchema.safeParse({
      email: 'Star@example.com',
      username: 'star_wit',
      display_name: 'Star Wit',
      password: 'strongpassword123',
    });
    expect(ok.success).toBe(true);

    const badUser = signupSchema.safeParse({
      email: 'Star@example.com',
      username: 'bad user!',
      display_name: 'Star Wit',
      password: 'strongpassword123',
    });
    expect(badUser.success).toBe(false);

    const shortPw = signupSchema.safeParse({
      email: 'Star@example.com',
      username: 'star_wit',
      display_name: 'Star Wit',
      password: '123',
    });
    expect(shortPw.success).toBe(false);
  });

  it('sanitizes external URLs and blocks javascript: or data: URIs', () => {
    expect(sanitizeExternalUrl('https://sassverse.app/orbits')).toBe('https://sassverse.app/orbits');
    expect(sanitizeExternalUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>')).toBeNull();

    const links = extractSafeLinks(
      'Check https://example.com/demo and javascript:alert(1) plus http://localhost:3000/app.',
    );
    expect(links).toEqual(['https://example.com/demo', 'http://localhost:3000/app']);
  });

  it('enforces community & message permission helpers accurately', () => {
    expect(isPlatformModerator('member')).toBe(false);
    expect(isPlatformModerator('moderator')).toBe(true);
    expect(isPlatformModerator('admin')).toBe(true);

    expect(canModerateCommunity('member', 'member')).toBe(false);
    expect(canModerateCommunity('owner', 'member')).toBe(true);
    expect(canModerateCommunity('member', 'moderator')).toBe(true);

    expect(
      canDeleteMessage({
        actorId: 'u1',
        senderId: 'u1',
        actorPlatformRole: 'member',
        communityRole: 'member',
      }),
    ).toBe(true);

    expect(
      canDeleteMessage({
        actorId: 'u2',
        senderId: 'u1',
        actorPlatformRole: 'member',
        communityRole: 'member',
      }),
    ).toBe(false);
  });

  it('generates three calibrated local witty reply suggestions for every sarcasm mode', () => {
    const modes = ['off', 'playful', 'dry', 'sarcastic', 'chaotic'] as const;
    for (const mode of modes) {
      const replies = buildLocalWittyReplies('Shipped on Friday.', mode);
      expect(replies).toHaveLength(3);
      expect(replies.every((r) => r.tone === mode && r.text.length > 5)).toBe(true);
    }
  });

  it('validates message and community schemas', () => {
    expect(messageCreateSchema.safeParse({ body: 'Hello orbit' }).success).toBe(true);
    expect(
      communityCreateSchema.safeParse({
        name: 'Test Orbit',
        tagline: 'Sharp banter only',
        description: 'A dedicated orbit for testing validation rules cleanly.',
        category: 'Craft',
        visibility: 'public',
        planet_color: '#8b5cf6',
        accent_color: '#22d3ee',
      }).success,
    ).toBe(true);
  });
});
