# SASSVERSE

A 3D social chatting universe built across all six roadmap phases: interactive Three.js 3D discovery (with automatic 2D orbital fallback), real-time WebSocket & persistent messaging, customizable 3D avatars, calibrated Sarcasm Mode, opt-in Gemini witty reply suggestions, per-chat WCAG-AA themes, moderation & audit tooling, and an Expo Router React Native mobile companion.

## Running Locally

```bash
npm install
npm run dev
```

The server starts on port `3000`, serving the Express REST + WebSocket API alongside Vite in development.

## Scripts

- `npm run dev` — Run full-stack Express + WebSocket + Vite dev server (`server.ts`)
- `npm run build` — Build production client bundle (`dist/`)
- `npm run start` — Start production server (`node server.ts`)
- `npm run lint` — TypeScript check (`tsc --noEmit`)
- `npm test` — Run unit and integration test suites with Vitest

## Key Architecture

- `server.ts` & `src/server/` — Express API, `node:sqlite` database, `ws` real-time messaging/presence/typing, scrypt + HMAC bearer auth, and server-side `@google/genai` (`gemini-4-hydrogen`) witty reply generator.
- `src/three/` — Pure Three.js `UniverseCanvas` (layer-1 raycasting, studio PBR lighting, software WebGL fallback, 2D map toggle) and `AvatarCanvas`.
- `src/shared/` — Domain types, Zod validation schemas, Sarcasm Mode microcopy, URL sanitizer, and permission helpers shared across Web, Server, and Mobile.
- `mobile/` — Standalone Expo Router React Native project for iOS & Android (`mobile/BUILD.md`).
- `supabase/` — Production PostgreSQL schema migration (`0001_initial_schema.sql`) and seed data (`seed.sql`).
