<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# DesiCart Engineering Guide

> Source of truth: [docs/SPEC.md](docs/SPEC.md). See [docs/PLAN.md](docs/PLAN.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/DATABASE.md](docs/DATABASE.md), [docs/ROUTES.md](docs/ROUTES.md), [docs/DECISIONS.md](docs/DECISIONS.md), and [docs/PROGRESS.md](docs/PROGRESS.md).

## Commands

- `pnpm dev` — Next.js dev server (Turbopack)
- `pnpm build` — Production build
- `pnpm typecheck` — `tsc --noEmit`
- `pnpm lint` / `pnpm format:check` — ESLint & Prettier
- `pnpm test` / `pnpm test:e2e` — Vitest & Playwright

## Stack Rules

- Next.js 16 App Router (`cacheComponents: true`), React 19, TypeScript strict, Tailwind CSS v4, shadcn/ui, `lucide-react`.
- Server Components by default; `"use client"` only at interactive leaves.
- Always `await params`, `await searchParams`, `await cookies()`, `await headers()`.
- Use `proxy.ts` (never `middleware.ts`) to refresh sessions via `supabase.auth.getClaims()`.
- Cache public catalogue reads with `"use cache"`, `cacheLife`, `cacheTag` using cookie-free `src/lib/supabase/public.ts`; invalidate via `updateTag()` in Server Actions and `revalidateTag(..., 'max')` elsewhere.
- Supabase clients in `src/lib/supabase/{client,server,proxy,admin,public}.ts`. Guard pages with `getClaims()`, sensitive actions with `getUser()`; never trust `getSession()` or `user_metadata`.

## Non-Negotiables

- No `any` or `@ts-ignore`.
- RLS enabled on every table in exposed schemas with explicit `GRANT`s and `USING` + `WITH CHECK` policies.
- `SUPABASE_SECRET_KEY` only in `import 'server-only'` modules, never in browser or `NEXT_PUBLIC_*`.
- Client never decides price, discount, tax, stock, role, or order status.
- Money stored as `bigint` paise; tax/commission rates as `integer` bps. Zero floating point.
- Validate every Server Action & Route Handler input with Zod; check auth AND authorization inside each handler.
- Schema changes only via `supabase/migrations/*.sql`; generate types after every migration.
- Trust payment success only after raw-body/checkout signature verification.
- Every list is paginated; every screen has loading, empty, error, and success states.
