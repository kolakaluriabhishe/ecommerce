---
name: release-check
description: >-
  Full verification gate run at the end of every phase or before deployment.
  Use before concluding any phase or tagging a release.
---

# Phase & Release Verification Gate

1. Run static checks:
   - `pnpm typecheck`
   - `pnpm lint`
   - `pnpm format:check`
2. Run automated tests:
   - `pnpm test` (Vitest unit & integration)
   - Database RLS/pgTAP checks & Supabase `get_advisors` (security + performance)
   - `pnpm build` (production Next.js build)
   - `pnpm test:e2e` (Playwright journeys + WCAG 2.2 AA accessibility checks)
3. Visual & functional verification:
   - Start app, open in browser at `360px` (mobile) and `1440px` (desktop), exercise new flows, verify zero console/server errors, and capture screenshots.
4. Update [docs/PROGRESS.md](../../docs/PROGRESS.md) and commit with a conventional commit message.
