# SASSVERSE — Database Schema & RLS Design

All tables live in `public` with `UUID` primary keys (`gen_random_uuid()`), explicit foreign keys, `timestamptz` timestamps, and Row Level Security enabled.

## Core Entities
1. **`profiles`** (`id` FK -> `auth.users`, `username` unique citext/lower index, `display_name`, `bio`, `avatar_config` jsonb, `avatar_url`, `interests` text[], `default_sarcasm_mode`, `platform_role` enum `'user' | 'moderator' | 'admin'`, `onboarding_completed`, `last_seen_at`, `deleted_at`)
2. **`user_settings`** (`user_id` PK/FK, `theme`, `reduced_motion`, `low_power_3d`, `ai_suggestions_enabled`, `read_receipts_enabled`, `show_online_status`, `notify_dm`, `notify_group`, `notify_friend_requests`, `notify_communities`, `push_enabled`)
3. **`friend_requests`** (`id`, `sender_id`, `recipient_id`, `status` `'pending'|'accepted'|'declined'|'cancelled'`, unique active pair constraint)
4. **`friendships`** (`id`, `user_a`, `user_b` with `user_a < user_b` canonical ordering, unique `(user_a, user_b)`)
5. **`user_blocks`** (`blocker_id`, `blocked_id`, PK `(blocker_id, blocked_id)`)
6. **`conversations`** (`id`, `kind` `'direct'|'group'|'community_channel'`, `title`, `community_id` nullable FK, `created_by`, `last_message_at`, `last_message_preview`)
7. **`conversation_members`** (`conversation_id`, `user_id`, `role` `'member'|'admin'`, `sarcasm_mode`, `chat_theme`, `muted_until`, `archived`, `last_read_at`, `joined_at`)
8. **`messages`** (`id`, `conversation_id`, `sender_id`, `client_nonce`, `reply_to_id`, `body`, `message_type` `'text'|'image'|'file'|'system'`, `is_pinned`, `edited_at`, `deleted_at`, `created_at`, unique `(sender_id, client_nonce)`)
9. **`message_reactions`** (`id`, `message_id`, `user_id`, `emoji`, unique `(message_id, user_id, emoji)`)
10. **`message_attachments`** (`id`, `message_id`, `conversation_id`, `uploader_id`, `storage_path`, `file_name`, `mime_type`, `byte_size`, `width`, `height`)
11. **`message_receipts`** (`message_id`, `user_id`, `status` `'delivered'|'read'`, `updated_at`, PK `(message_id, user_id)`)
12. **`communities`** (`id`, `slug` unique, `name`, `description`, `rules` text[], `category`, `accent_color`, `planet_style` jsonb, `is_public`, `owner_id`, `member_count` trigger-maintained, `created_at`)
13. **`community_roles`** (`id`, `community_id`, `name`, `permissions` jsonb)
14. **`community_members`** (`community_id`, `user_id`, `role` `'owner'|'moderator'|'member'`, `status` `'active'|'banned'`, `joined_at`)
15. **`community_invitations`** (`id`, `community_id`, `inviter_id`, `invitee_id`, `status`, `expires_at`)
16. **`community_announcements`** (`id`, `community_id`, `author_id`, `title`, `body`, `pinned`, `created_at`)
17. **`notifications`** (`id`, `user_id`, `actor_id`, `type`, `title`, `body`, `href`, `metadata` jsonb, `read_at`, `created_at`)
18. **`content_reports`** (`id`, `reporter_id`, `target_type` `'user'|'message'|'community'`, `target_id`, `reason`, `details`, `status` `'open'|'reviewing'|'resolved'|'dismissed'`, `created_at`)
19. **`moderation_actions`** (`id`, `moderator_id`, `report_id`, `target_type`, `target_id`, `action` `'warn'|'remove_content'|'suspend_user'|'ban_user'|'dismiss'`, `notes`, `created_at`)
20. **`push_tokens`** (`id`, `user_id`, `platform` `'web'|'ios'|'android'`, `token`, `created_at`)
21. **`audit_logs`** (`id`, `actor_id`, `action`, `entity_type`, `entity_id`, `metadata` jsonb, `created_at`)

## Key Indexing & RLS Helpers
- Composite index on `messages (conversation_id, created_at DESC, id DESC)` for fast cursor pagination.
- `SECURITY DEFINER` membership helper `private.is_conversation_member(conv_id uuid)` and `private.is_blocked_between(a uuid, b uuid)` live in an unexposed `private` schema (not `public`), check `auth.uid()`, and prevent recursive RLS evaluation.
- Trigger `sync_community_member_count` keeps `communities.member_count` accurate based on active memberships rather than fabricated client counts.
