# SASSVERSE — Security & Privacy Architecture

## 1. Threat Model & Authorization Boundaries
- **No Trust in Client State**: Conversation reads, message mutations, community role changes, and moderation actions are enforced in PostgreSQL RLS and server-side Next.js route handlers.
- **No `user_metadata` in Authorization**: Platform roles (`user`, `moderator`, `admin`) live in `profiles.platform_role` (protected against self-escalation via column update triggers/RLS) and are verified server-side—never read from mutable `user_metadata`.
- **Anti-BOLA / Block Enforcement**: Direct conversation creation, message sends, and friend requests check `user_blocks` in both directions. Blocked users cannot query or message each other.
- **Private Storage**: `chat-attachments` is a private bucket. Files are scoped to `conversation_id` and only readable by verified members of that conversation via signed URLs.

## 2. Privacy Transparency
- **Honest Encryption Posture**: SASSVERSE encrypts data in transit (TLS) and at rest (managed PostgreSQL/Storage encryption), with strict row-level authorization. It does **not** claim client-held zero-knowledge E2EE because server-side search, moderation queues, and opt-in AI reply suggestions process authorized message context.
- **Opt-In Personality & AI**: Sarcasm mode and witty reply suggestions are user-controlled, never auto-send, and can be disabled globally in Settings.
- **Data Portability & Deletion**: Settings provides JSON account data export and account deletion/deactivation workflows.

## 3. Abuse Prevention & Hygiene
- Zod validation on every request payload; file upload MIME allowlist (`image/*`, `application/pdf`, `text/plain`) and size limit (`10 MB`).
- Safe URL sanitization for link previews (`http:` / `https:` only; strips `javascript:` / `data:` URIs).
- Rate limiting on auth/AI/message API boundaries.
- Zero secrets (`SUPABASE_SERVICE_ROLE_KEY`, AI keys) in `NEXT_PUBLIC_*`, `EXPO_PUBLIC_*`, or client bundles.
