# SASSVERSE — Project Plan

Persistent implementation checklist across all 6 roadmap phases. Updated honestly as each milestone is built and verified.

## Phase 1 — Visual Identity & Foundation
- [x] Repository reconnaissance & tooling verification (`node`, `npm`, `git`, `python`)
- [ ] Architecture, Database Schema, Design System, Security, and Testing docs
- [ ] Monorepo initialization (`apps/web`, `apps/mobile`, `packages/*`, `supabase/`, `tests/`)
- [ ] Design tokens (`packages/design-tokens`) & Tailwind dark-universe theme
- [ ] Scroll-driven landing page (`/`) combining `scroll-site-generator` GSAP/Lenis choreography + interactive React Three Fiber 3D universe
- [ ] Accessible reduced-motion / low-power 2D fallback for all 3D scenes

## Phase 2 — Real Chatting & Backend Core
- [ ] Normalized PostgreSQL schema + versioned Supabase migrations (`supabase/migrations/`)
- [ ] Strict Row Level Security policies + private storage bucket policies
- [ ] Provider-independent backend/realtime/storage/AI interfaces (`packages/api`)
- [ ] Functional Auth routes (`/login`, `/signup`, `/forgot-password`, `/verify`) via Supabase Auth + SSR middleware
- [ ] Onboarding flow (`/onboarding`) with username uniqueness, avatar selection, humor style, privacy, notifications
- [ ] Main dashboard (`/app`) control center
- [ ] Real-time 1:1 & group messaging (`/app/chats`, `/app/chats/[conversationId]`) with cursor pagination, optimistic UI, reactions, replies, edits, soft-delete, pinning, attachments, typing indicators, presence, read receipts

## Phase 3 — Social Universe
- [ ] 3D Universe community discovery (`/app/discover`) with interactive floating community planets + 2D accessible list view
- [ ] Group communities (`/app/communities`, `/app/communities/[communityId]`) with roles, rules, announcements, join/leave, invitations, moderation
- [ ] Friends & user profiles (`/app/friends`, `/u/[username]`) with friend requests, blocking, privacy controls, customizable 3D avatars
- [ ] Universal search (`/app/search`) & Notification center (`/app/notifications`)

## Phase 4 — Signature Personality Features
- [ ] Configurable Sarcasm Mode (`off`, `playful`, `dry`, `sarcastic`, `chaotic`) per conversation & user default
- [ ] Server-side Witty Reply Suggestions (`/api/ai/witty-reply` + `supabase/functions/witty-reply`) with deterministic local fallback & explicit opt-in controls (never auto-sends)
- [ ] Custom conversation themes (Midnight Violet, Cyber Cyan, Obsidian Gold, Velvet Rose, Minimal Slate) preserving WCAG AA contrast
- [ ] Comprehensive settings (`/app/settings`) + Admin/Moderation portal (`/app/moderation`) enforced server-side

## Phase 5 — Mobile Applications (Android & iOS)
- [ ] Expo + Expo Router native mobile app (`apps/mobile`) sharing `packages/*`
- [ ] Native tab navigation (`Home`, `Chats`, `Discover`, `Friends`, `Profile`) + native chat screen with keyboard-aware composer
- [ ] Push notification registration abstraction (`expo-notifications`), image picker permissions, haptics, adaptive 3D/2D universe view

## Phase 6 — Quality Assurance, Security & Production Polish
- [ ] Unit tests (Vitest) for validation, permissions, sarcasm microcopy, formatting
- [ ] Integration tests for authorization, messaging flows, community permissions, AI reply route
- [ ] Playwright E2E test suite covering all 13 critical workflows & unauthorized access checks
- [ ] TypeScript strict check, lint, production web build (`next build`), and verification audit
