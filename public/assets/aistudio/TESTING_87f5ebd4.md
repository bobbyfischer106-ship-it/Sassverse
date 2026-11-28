# SASSVERSE — Testing Strategy

## 1. Unit Tests (`tests/unit`, Vitest)
- Zod schema validation (`signup`, `onboarding`, `message`, `community`, `report`, `settings`).
- Permission evaluators (`canModerateCommunity`, `canDeleteMessage`, `isPlatformModerator`).
- Sarcasm microcopy engine & deterministic local fallback witty-reply generator.
- Safe URL / link preview sanitizer and cursor pagination helpers.

## 2. Integration Tests (`tests/integration`, Vitest)
- Server-side API handlers (`/api/ai/witty-reply`, `/api/moderation`, `/api/account/export`) with mocked/isolated request boundaries verifying 401/403 enforcement, block checks, and schema rejection.
- SQL migration & RLS policy structure verification (verifying every table in `public` enables RLS and uses `TO authenticated` / ownership predicates rather than deprecated `auth.role()`).

## 3. End-to-End Tests (`tests/e2e`, Playwright)
Covers critical user journeys and security boundaries:
1. Landing page 3D/2D fallback rendering, navigation, and accessibility checks.
2. Signup, email verification state, login, and password reset screens.
3. Onboarding flow & profile editing.
4. User search, friend request, and blocking workflows.
5. Conversation creation, real-time messaging, emoji reactions, editing, pinning.
6. Community discovery, creation, joining, and moderation permissions.
7. Unauthorized access attempts to `/app`, `/app/moderation`, and private conversations.
8. Notification preferences, sarcasm mode switching, and sign out / sign back in.

## 4. Mobile Tests (`apps/mobile`)
- TypeScript strict check (`tsc --noEmit`), shared package integration tests, and Jest component/navigation tests.
