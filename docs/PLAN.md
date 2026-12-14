# DesiCart — Master Build Plan, Risks & Required Accounts/Keys

## 1. Execution Model

- Build strictly in **vertical slices** across Phases 0–12:
  `SQL Migration -> RLS & Grants -> Generated Types -> Server Logic & Zod Schemas -> UI (360px & 1440px) -> Unit / pgTAP / Integration / Playwright Tests -> Gate Check & Review`.
- **First Launch Scope**: Phases 0–9. Phases 10–12 complete loyalty, ads, delivery/hub PWAs, quick delivery, load hardening, and production deployment.
- **Gate Rule**: After every phase, run `typecheck`, `lint`, `vitest`, `pgTAP`, `next build`, `playwright`, and Supabase advisors (`get_advisors`), inspect the live app in the browser at `360px` and `1440px` with screenshots, update `docs/PROGRESS.md`, commit, and pause for review.

---

## 2. Phase-by-Phase Roadmap

### Phase 0 — Plan & Docs _(Current)_

- **Deliverables**: `docs/SPEC.md`, `docs/PLAN.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md` (with Mermaid ER diagram), `docs/ROUTES.md`, `docs/DECISIONS.md`, `docs/PROGRESS.md`.
- **Gate**: Explicit user approval before writing code.

### Phase 1 — Project Setup, Design System, Tooling & CI

- **Deliverables**:
  - Enable `pnpm` and configure `supabase` CLI + link project `octvwrprspfzpjprojnm`.
  - Initialize Next.js 16 (App Router, TypeScript strict, Tailwind v4, Turbopack), `cacheComponents: true`, `shadcn/ui`, `lucide-react`, `react-hook-form`, `zod`, `@tanstack/react-query`, `zustand`, `@supabase/supabase-js`, `@supabase/ssr`.
  - Create `AGENTS.md` (<150 lines), `.agents/rules/{database,security,ui,testing}.md`, `.agents/skills/{new-migration,new-feature,rls-test,release-check}/SKILL.md`.
  - Create `src/lib/env.ts`, `src/lib/supabase/{client,server,proxy,admin,public}.ts`, root `proxy.ts`, security headers/CSP in `next.config.ts`, `/api/health`.
  - Build DesiCart Design System (tokens, light/dark theme, 4px grid, `en-IN` money/date formatters, mobile bottom nav + panel sidebar shells, reusable components: `ProductCard`, `PriceBlock`, `RatingStars`, `StatusTimeline`, `DataTable`, `Stepper`, `FileUploader`, `EmptyState`, `ConfirmDialog`).
  - Configure Vitest, Testing Library, Playwright, ESLint, Prettier, `.env.example`, and GitHub Actions CI.
- **Gate**: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` pass; health endpoint returns 200; shell renders cleanly at 360px and 1440px.

### Phase 2 — Auth, Roles, Profiles, Addresses, RLS Base & Admin MFA

- **Deliverables**:
  - Migration 001: `private` schema, `app_role` enum, `profiles`, `user_roles`, `addresses`, `consents`, `data_requests`, `audit_logs`, `private.set_updated_at()`, `private.has_role()`, `private.is_aal2()`, `handle_new_user()` trigger, `custom_access_token_hook`.
  - Storage bucket `avatars` + RLS.
  - Auth pages (`/login`, `/signup`, `/forgot-password`, `/reset-password`, `/mfa-verify`, `/auth/confirm`, `/auth/callback`, `/auth/signout`), Email/Password, Magic Link, Google OAuth, Phone OTP adapter (`TestSmsProvider`), CAPTCHA & rate-limiter hooks, safe `next` validation.
  - Account profile, addresses, security (TOTP MFA enrollment, sign out all devices, DPDP privacy/deletion), one-off `scripts/bootstrap-super-admin.ts`.
  - pgTAP suite proving RLS isolation across users, no role self-promotion, and `anon` write denial.
- **Gate**: All pgTAP RLS tests pass; admin `/admin` rejects `aal1` and non-admins; Journey 7 baseline verified.

### Phase 3 — Catalogue, Seller Onboarding, Listings & Admin Approval

- **Deliverables**:
  - Migration 002: `commission_plans`, `sellers`, `seller_public_profiles`, `seller_members`, `seller_documents`, `seller_bank_accounts`, `pickup_locations`, `categories`, `attributes`, `category_attributes`, `brands`, `return_policies`, `products`, `product_variants`, `product_media`, `listings`, `inventory`, `inventory_movements`, `price_history` (trigger on listing price changes).
  - Storage buckets `product-media` (public read, seller folder write) & `seller-documents` (private, signed URLs).
  - Seller multi-step KYC onboarding (`/seller/onboarding`), seller listing wizard, catalogue matcher, bulk CSV upload with row-level error report, inventory management, staff invites.
  - Admin seller KYC approval/suspension (`/admin/sellers`) & catalog/listing moderation + duplicate merge (`/admin/catalog`) with `updateTag()` cache invalidation and `audit_logs` entries.
- **Gate**: Seller completes KYC, admin (with MFA) approves seller & listing, seller publishes a product with variants and stock.

### Phase 4 — Storefront Home, Search, Filters & Product Page

- **Deliverables**:
  - Migration 003: `serviceable_pincodes`, `shipping_rates`, `recently_viewed`, `stock_alerts`, `price_alerts`, `search_logs`, FTS `search_vector` + `pg_trgm` indexes & `search_products()` RPC.
  - Seed script: 8 top categories + subcategories, 20 brands, 10 sellers, 300 products with variants, stock, 30-day price history, serviceable pincodes.
  - Cached storefront home (`/`), category pages (`/c/[slug]`), search (`/search`) with autocomplete, typo tolerance, URL-persisted filters (including country of origin), sort, product page (`/p/[slug]`) with 30-day lowest price badge, PIN code ETA/COD check, multi-seller offers, compare (`/compare`), SEO metadata, JSON-LD, `sitemap.ts`, `robots.ts`.
- **Gate**: Guest searches, filters, and views product details with <2.5s LCP target and cached public queries; Playwright checks pass.

### Phase 5 — Cart, Wishlists, Coupons & Authoritative Quote

- **Deliverables**:
  - Migration 004: `carts`, `cart_items`, `saved_items`, `wishlists`, `wishlist_items`, `coupons`, `coupon_redemptions`, `bank_offers`, `sale_events`, `sale_event_listings`, `quote_cart()` & `apply_coupon()` RPCs.
  - `src/lib/money/` (BigInt paise, `roundHalfUp`, CGST/SGST vs IGST calculation, proportional discount allocation) + exhaustive Vitest unit tests.
  - Zustand guest cart merged atomically on login; save for later; wishlists; live stock/price warnings; authoritative cart summary matching `quote_cart()`.
- **Gate**: Unit + Postgres quote tests match to the exact paisa across multi-seller, intra/inter-state GST, and coupon caps.

### Phase 6 — Checkout, Razorpay Test, COD, Reservations & Invoices

- **Deliverables**:
  - Migration 005: `order_item_transitions`, `orders`, `shipments`, `order_items`, `order_events`, `stock_reservations`, `payments`, `payment_events`, `invoices`, `place_order()`, `confirm_payment()`, `release_expired_reservations()` (`pg_cron` every 1 min).
  - Storage bucket `invoices` (private + signed URLs).
  - `PaymentProvider` (`MockPaymentProvider` + `RazorpayProvider` test mode), `/api/webhooks/razorpay` (raw-body HMAC verification, idempotency, late-payment auto-refund), failed-payment retry flow, server-side GST invoice PDF (seller name same font size as DesiCart).
  - Concurrency tests: 50 parallel buyers for 1 unit -> 1 order; duplicate idempotency key -> 1 order.
- **Gate**: Journeys 1, 3, and 8 pass automated Playwright + pgTAP concurrency tests.

### Phase 7 — Fulfilment, Courier Mock, Tracking & Notifications

- **Deliverables**:
  - Migration 006: `notification_templates`, `notifications`, `notification_preferences`, `push_subscriptions`, `advance_shipment_status()` RPC, `pgmq` notification outbox + retry/dead-letter worker.
  - `CourierProvider` (`MockCourierProvider` + `ShiprocketProvider` interface), `/api/webhooks/courier`, seller order fulfilment (accept, pack, label, manifest, handover), Realtime order tracking timeline, delivery OTP generation/verification, Email/SMS/Push outbox adapters.
- **Gate**: Seller packs and ships multi-seller order; customer tracks live updates to `delivered`; Journey 2 (forward flow) passes.

### Phase 8 — Cancellations, Returns, Refunds, Ledger & Settlements

- **Deliverables**:
  - Migration 007: `return_transitions`, `return_requests`, `return_events`, `refunds`, `credit_notes`, `commission_rules`, `ledger_entries` (balanced double-entry constraint trigger), `settlements`, `settlement_items`, `payouts`, `cod_collections`, `cancel_order_item()`, `request_return()`, `complete_return_qc()`, `create_refund()`, `generate_settlement()`.
  - Storage bucket `return-evidence`.
  - Customer cancel/return/replace/exchange flows, seller return claims & settlement statement views, admin refund approval, COD reconciliation, GST & TCS reports, `pg_cron` settlement scheduler.
- **Gate**: Double-entry ledger balances to 0 on every transaction group; Journeys 2, 4, 5, and 6 pass end-to-end.

### Phase 9 — Reviews, Q&A, Support, CMS, Moderation & India Compliance

- **Deliverables**:
  - Migration 008: `reviews`, `review_media`, `review_votes`, `questions`, `answers`, `abuse_reports`, `seller_ratings`, `tickets`, `ticket_messages`, `grievances`, `banners`, `home_sections`, `cms_pages`, `platform_settings`, `feature_flags`.
  - Storage bucket `review-media`.
  - Verified-purchase reviews + seller replies, Q&A, Realtime ticket chat, NCH grievance workflow with SLA deadlines, CMS home builder, fraud flags (COD/return/review abuse), `docs/COMPLIANCE.md`, dark-pattern self-audit page & published ranking factors.
- **Gate**: **First Launch Ready** — All Phase 0–9 features & Journeys 1–8 automated and passing.

### Phase 10 — Loyalty, Membership, Sponsored Ads, Analytics & Referrals

- **Deliverables**:
  - Migration 009: `coin_ledger`, `membership_plans`, `memberships`, `referrals`, `gift_cards`, `ad_campaigns`, `ad_events`, `redeem_coins()`, coin expiry `pg_cron`.
  - DesiCart Coins, DesiCart Plus (transparent cancel anytime), referrals, gift cards, clearly-labelled sponsored search results with seller ad budget billing & analytics dashboards.
- **Gate**: Feature & unit tests pass; coins & ad ledger entries balance.

### Phase 11 — Delivery PWA, Hub Panel & Quick Delivery

- **Deliverables**:
  - Migration 010: `delivery_partners`, `delivery_assignments`, `delivery_location_pings`, `hubs`, `hub_scans`, `dark_stores`, `dark_store_inventory`.
  - Installable mobile-first `/delivery` PWA (OTP + photo POD, COD collection, live rider GPS via Realtime), `/hub` barcode inward/sort/dispatch console, and feature-flagged `/quick` hyperlocal dark-store cart & auto-assignment.
- **Gate**: Rider delivery + COD deposit + hub scan + quick delivery E2E tests pass.

### Phase 12 — Hardening, Load Testing, Accessibility & Production Deployment

- **Deliverables**:
  - k6/Playwright load tests for search & concurrent checkout, WCAG 2.2 AA `axe-core` automated audit across 360px/1440px, `EXPLAIN ANALYZE` query review, Supabase security/performance advisor sweep (zero critical/high warnings).
  - `README.md` (<15-min setup), `docs/DEPLOYMENT.md`, backup/restore & rollback runbooks, CI/CD migration pipeline, go-live checklist.
- **Gate**: Release checklist signed; all CI checks green.

---

## 3. Risks & Mitigations

| Risk                                                                           | Severity | Mitigation                                                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Overselling under concurrent checkout**                                      | Critical | `place_order()` locks `inventory` sorted by `listing_id ASC` (`FOR UPDATE`), reserves stock for 15 min, and `confirm_payment()` auto-refunds if a late webhook arrives after expiry and stock is gone. Verified by 50-buyer pgTAP/k6 concurrency test. |
| **Paise rounding drift & GST/partial refund mismatch**                         | Critical | Single `roundHalfUp` formula, tax-inclusive split (`CGST+SGST` vs `IGST`), proportional coupon/coin allocation stored per `order_item`, and deferred Postgres trigger asserting `SUM(debit) = SUM(credit)` on `ledger_entries`.                        |
| **RLS / Column-level privilege escalation**                                    | Critical | `private` schema `SECURITY DEFINER` helpers with `search_path = ''`, column-level `GRANT`s / RPCs for protected columns (`status`, `kyc_status`, `commission_plan_id`), mandatory `aal2` for admins, and pgTAP negative tests per migration.           |
| **Next.js 16 Cache poisoning (user data in `"use cache"`)**                    | High     | Strict separation: cached functions may only import `src/lib/supabase/public.ts` (no `cookies()`/`headers()`), while authenticated components use `server.ts` inside `<Suspense>`.                                                                     |
| **Webhook replay / out-of-order delivery**                                     | High     | Verify raw-body HMAC signatures, enforce `UNIQUE(provider, provider_event_id)` in `payment_events`, and handle state transitions idempotently.                                                                                                         |
| **External account / secret delays (Razorpay, Shiprocket, MSG91 DLT, Resend)** | Medium   | Every integration sits behind a clean interface with deterministic mocks so Phases 1–12 build and test completely without waiting on third-party KYC/DLT approvals.                                                                                    |
| **Regional latency (`octvwrprspfzpjprojnm` is in `ap-northeast-1`)**           | Medium   | Acceptable for dev/staging; mitigate in production by provisioning the production Supabase project in Mumbai (`ap-south-1`) alongside Vercel `bom1` function region.                                                                                   |
| **Local CLI tooling gap (`pnpm` & `supabase` CLI not yet on PATH)**            | Low      | Resolve in Phase 1 step 1 via `corepack enable` and installing Supabase CLI, backed by Docker Desktop already present on workstation.                                                                                                                  |

---

## 4. Accounts & Keys You Must Create

### A. Needed Immediately for Phase 1–6 Local & Staging Development

1. **Supabase (`octvwrprspfzpjprojnm`)** _(already created)_:
   - `NEXT_PUBLIC_SUPABASE_URL` = `https://octvwrprspfzpjprojnm.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = `sb_publishable_1-vVnqI-jrC_VR30UC5kvQ_fYkHPRAc` _(retrieved via MCP)_
   - `SUPABASE_SECRET_KEY` _(copy the Secret key `sb_secret_...` from Supabase Dashboard -> Project Settings -> API Keys)_
   - `SUPABASE_ACCESS_TOKEN` _(scoped personal access token for CI migrations)_
   - `SUPABASE_DB_PASSWORD` _(for CLI `db push` / direct test connection)_
2. **Google Cloud Console (OAuth 2.0 Client)**:
   - `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` _(for Google Sign-In in Supabase Auth; configure callback `https://octvwrprspfzpjprojnm.supabase.co/auth/v1/callback`)_
3. **CAPTCHA Provider (Cloudflare Turnstile — recommended, free tier)**:
   - `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` _(for signup, login, OTP bot protection)_
4. **Razorpay Account (Test Mode)** _(optional until Phase 6; Mock works meanwhile)_:
   - `RAZORPAY_KEY_ID` (`rzp_test_...`), `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
5. **GitHub Repository** _(for GitHub Actions CI & Vercel preview/prod deploys)_

### B. Needed Before Production / Go-Live (Phase 12)

6. **Production Supabase Project (Mumbai `ap-south-1`)** + Vercel Project (`bom1` region) + custom domain + DNS records
7. **Razorpay Live Mode + Razorpay Route** (marketplace split payouts KYC)
8. **Shiprocket Account** (`SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD`, `SHIPROCKET_WEBHOOK_TOKEN`)
9. **Resend Account** (`RESEND_API_KEY` + verified SPF/DKIM/DMARC domain for transactional email)
10. **MSG91 Account + TRAI DLT Registration** (`MSG91_AUTH_KEY`, `MSG91_SENDER_ID`, approved DLT `TEMPLATE_ID`s for OTP & order SMS)
11. **Web Push VAPID Keys** (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` — can be generated locally via `web-push`)
12. **Legal & Compliance Inputs** (Platform legal entity name, registered address, CIN/GSTIN, Grievance Officer name/email/phone, CA/lawyer sign-off on `docs/COMPLIANCE.md`)
