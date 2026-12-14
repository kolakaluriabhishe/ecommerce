---
name: new-feature
description: >-
  Vertical-slice procedure for implementing a new DesiCart domain feature across database, server logic, UI, and tests.
  Use when starting a new feature slice in any phase.
---

# New Feature Vertical Slice

1. Read [docs/PROGRESS.md](../../docs/PROGRESS.md), [docs/SPEC.md](../../docs/SPEC.md), and relevant architecture/route docs.
2. **Schema & RLS**: If tables/RPCs are needed, follow the `new-migration` skill first.
3. **Schemas & Types**: Create Zod schemas in `src/features/<domain>/schemas.ts` (shared validation, server-authoritative enforcement).
4. **Queries & Actions**:
   - Cached public reads in `queries.ts` using `"use cache"`, `cacheTag`, `cacheLife`, and `src/lib/supabase/public.ts`.
   - Authenticated reads/mutations in `queries.ts` / `actions.ts` using `src/lib/supabase/server.ts`, Zod validation, explicit `getClaims()`/`getUser()` + role/ownership checks, and `updateTag()` invalidation.
5. **UI Components**: Server Components by default, small `"use client"` leaf controls, `<Suspense>` skeletons, paginated lists, loading/empty/error/success states, mobile (`360px`) + desktop (`1440px`) responsive layout.
6. **Tests**: Write Vitest unit/integration tests in `src/features/<domain>/tests/` and Playwright tests in `e2e/`.
7. **Verify**: Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`, and inspect in browser at `360px` & `1440px`. Update `docs/PROGRESS.md` and commit.
