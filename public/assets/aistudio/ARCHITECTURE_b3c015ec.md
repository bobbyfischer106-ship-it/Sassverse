# SASSVERSE — System Architecture

## 1. Monorepo Layout
SASSVERSE uses `npm` workspaces across web, mobile, shared domain packages, Supabase backend, and test suites:

- `apps/web` — Next.js App Router (TypeScript strict, Tailwind CSS, React Three Fiber, Drei, GSAP + Lenis smooth scroll, Framer Motion, TanStack Query, Zustand, Supabase SSR).
- `apps/mobile` — Expo + Expo Router React Native app (Android & iOS) using native navigation, gestures, `expo-notifications`, `expo-haptics`, `expo-image-picker`, and adaptive 3D/2D rendering.
- `packages/design-tokens` — Canonical colors, typography scale, spacing, radii, chat theme presets, sarcasm copy dictionary, and 3D palette constants.
- `packages/types` — Domain types (`Profile`, `Conversation`, `Message`, `Community`, `Notification`, `Report`, `AvatarConfig`, `SarcasmMode`, etc.).
- `packages/validation` — Strict Zod schemas shared by client forms, Next.js API routes, and backend validation.
- `packages/shared` — Humor/microcopy helper, permission evaluators, date/cursor utilities, link safety sanitizer, deterministic witty-reply generator.
- `packages/api` — Provider-independent interfaces (`AuthProvider`, `RealtimeProvider`, `StorageProvider`, `AIProvider`, `PushProvider`) and concrete Supabase implementations.
- `supabase/` — Versioned SQL migrations, RLS policies, Edge Functions (`witty-reply`), and seed data.

## 2. Backend & Real-Time Flow
- **Source of Truth**: PostgreSQL via Supabase. Realtime broadcast/postgres_changes events never act as proof of durability; optimistic messages stay in `pending` state until the persisted `INSERT` returns a server row with `id` and `created_at`, reconciling by `client_nonce`.
- **Pagination**: Cursor-based keyset pagination (`(created_at, id) < (cursor_created_at, cursor_id)`) prevents loading full histories and stays stable across new inserts.
- **Presence & Typing**: Ephemeral Supabase Realtime Presence channels scoped to authenticated conversation members (`conv:<id>`), with automatic idle timeout cleanup for typing indicators.
- **Private Storage**: Attachments upload to private bucket `chat-attachments` under `<conversation_id>/<message_id>/<filename>` and are served via short-lived signed URLs after membership verification.

## 3. Landing & 3D Architecture
- The `/` homepage uses the `scroll-site-generator` GSAP + Lenis (`SmoothScroll`) narrative architecture paired with a live, lazy-loaded React Three Fiber `<UniverseCanvas />`.
- Heavy Three.js modules are dynamically imported (`ssr: false`) so initial HTML/TTFB stays fast and chat routes never block on WebGL initialization.
- A centralized `use3DCapability` / accessibility preference detects `prefers-reduced-motion`, WebGL support, and low-power mode to downgrade to a refined 2D interactive orbital fallback.

## 4. Server-Side AI Abstraction
- `/api/ai/witty-reply` validates session auth, checks conversation membership, checks `ai_suggestions_enabled`, and calls the configured provider (`OPENAI_API_KEY` or `ANTHROPIC_API_KEY`) server-side.
- When no external AI key is configured, it runs a deterministic contextual response engine tagged `provider: "local-fallback"` so users are never misled and suggestions are never auto-sent.
