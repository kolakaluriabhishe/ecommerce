# DesiCart — Architecture & Design Decisions (ADRs)

Decisions logged per Section 1 Rule 11 for reversible/environmental choices made before implementation.

---

## ADR-001: Brand Identity & Localization Baseline

- **Decision**: Brand name is **DesiCart** with an original warm saffron-terracotta (`#D95D24`) and deep indigo-slate (`#16213E`) palette, original geometric cart-lotus SVG mark, clean 4px spacing grid, light & dark themes, Indian numbering (`en-IN`, `₹1,23,456.00`), and `Asia/Kolkata` display formatting with UTC storage.
- **Rationale**: Satisfies Section 0 originality requirements while maintaining crisp WCAG 2.2 AA contrast.

## ADR-002: Supabase Project & Regional Topology

- **Decision**: Use the provided remote Supabase project `octvwrprspfzpjprojnm` (`https://octvwrprspfzpjprojnm.supabase.co`, Postgres `17.12.0.002`, currently in `ap-northeast-1`) as the shared dev/staging target via Supabase MCP + CLI migrations, while keeping local Docker Supabase (`supabase/config.toml`) for isolated pgTAP/concurrency testing and provisioning production in Mumbai (`ap-south-1`).
- **Rationale**: Audited `octvwrprspfzpjprojnm` via MCP and confirmed it is completely clean (`tables: []`, `migrations: []`) and located in `ap-northeast-1`. Production launch for India requires `ap-south-1` (Mumbai) for sub-50ms latency and data residency.

## ADR-003: Supabase API Keys & Auth Verification Methods

- **Decision**: Standardize on Supabase's modern `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`) and `SUPABASE_SECRET_KEY` (`sb_secret_...`) per Section 3 and current Supabase docs. Use `supabase.auth.getClaims()` in `proxy.ts` and standard page guards, and `supabase.auth.getUser()` before sensitive actions (payouts, bank changes, password/email/phone changes, account deletion, admin operations).
- **Rationale**: `getClaims()` verifies asymmetric JWTs locally via JWKS with zero auth round-trip latency, whereas `getUser()` guarantees live session validity for high-risk mutations.

## ADR-004: Next.js 16 `proxy.ts` & `cacheComponents` Isolation

- **Decision**: Use root `proxy.ts` (never `middleware.ts`) exclusively for session refresh and coarse UX redirects. Enable `cacheComponents: true` in `next.config.ts` and separate a cookie-free `createPublicClient()` (`src/lib/supabase/public.ts`) strictly for `"use cache"` catalogue/CMS queries so user cookies never enter shared cache keys.
- **Rationale**: Prevents cross-user cache poisoning and satisfies Next.js 16 Cache Components invariants.

## ADR-005: Windows Dev Toolchain Provisioning (`pnpm` & `supabase` CLI)

- **Decision**: Host environment currently has `node v26.14.0`, `git 2.56.0`, `npm`/`npx`, and `docker`, while `pnpm` and `supabase` CLI are not yet on `PATH`. In Phase 1, enable `pnpm` via `corepack enable` (or global install) and install/pin `supabase` CLI as a devDependency or workstation binary, using MCP `execute_sql`/`get_advisors` + `supabase db` locally.
- **Rationale**: Ensures reproducible lockfile (`pnpm-lock.yaml`) and local pgTAP execution without ad-hoc workarounds.

## ADR-006: Role Claims & Immediate Revocation

- **Decision**: Custom Access Token Hook reads `public.user_roles` and `public.seller_members` into `app_metadata` JWT claims for fast UI/navigation checks, while every Server Action, Route Handler, and RLS helper re-queries `user_roles` / `seller_members` (or checks DB state) for sensitive operations.
- **Rationale**: JWT claims avoid extra queries on routine reads, while DB checks guarantee immediate revocation when an admin suspends a seller or revokes staff access.

## ADR-007: Money, Tax-Inclusive GST, Rounding & Discount Splitting

- **Decision**: Store all amounts as `bigint` paise and rates as `integer` basis points (`bps`). Use deterministic `roundHalfUp` (`(num * 2 + den) / (2 * den)`). Treat listed `price_paise` as GST-inclusive (`taxable = roundHalfUp(net * 10000, 10000 + gst_rate_bps)`). Split order-level coupon/coin discounts proportionally by item net value with remainder paise assigned deterministically to the last eligible item.
- **Rationale**: Guarantees that partial item returns/cancellations reconcile to the exact paisa in GST credit notes and double-entry `ledger_entries`.

## ADR-008: Concurrency Locking Order & Stock Reservation TTL

- **Decision**: `place_order()` always locks `inventory` rows ordered by `listing_id ASC` using `SELECT ... FOR UPDATE`, holding reservations for **15 minutes** (`stock_reservations.expires_at = now() + interval '15 minutes'`). `pg_cron` releases expired reservations every 60 seconds. If a late payment webhook arrives after expiry, `confirm_payment()` attempts atomic re-reservation; if stock is gone, it automatically initiates a full refund and marks the order `payment_failed` with a clear customer notice.
- **Rationale**: Strict ascending lock order eliminates deadlocks across concurrent multi-item carts, and automatic late-payment refund prevents overselling.

## ADR-009: Provider Interfaces & Deterministic Mocks

- **Decision**: Define TypeScript interfaces for `PaymentProvider`, `CourierProvider`, `EmailProvider`, `SmsProvider`, and `PushProvider` with working mock implementations active whenever live keys are absent, controlled via `src/lib/env.ts`.
- **Rationale**: Allows complete end-to-end testing of all Section 17 journeys locally and in CI without requiring live KYC/DLT/merchant accounts upfront.

## ADR-010: Compliance-by-Design from Phase 3 Onward

- **Decision**: Record `price_history` on every `listings.price_paise` insert/update starting in Phase 3 so the 30-day lowest price is genuinely tracked before Phase 9 storefront/compliance surfacing. Keep consent checkboxes unchecked by default and separate `ad_campaigns` sponsored labels from organic search.
- **Rationale**: Retrofitting 30-day price history later produces empty historical windows.
