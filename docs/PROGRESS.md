# DesiCart — Build Progress

> Read this file at the start of every session. Updated at the end of every phase and working slice.

## Current Status

- **Active Phase:** Phase 12 — Release Hardening, E2E Verification & Handover
- **Supabase Target Project:** `octvwrprspfzpjprojnm` (`https://octvwrprspfzpjprojnm.supabase.co`, Postgres `17.12.0.002`, `ap-northeast-1`)

## Done

- **Phase 0**: Saved [SPEC.md](./SPEC.md) and authored [PLAN.md](./PLAN.md), [ARCHITECTURE.md](./ARCHITECTURE.md), [DATABASE.md](./DATABASE.md), [ROUTES.md](./ROUTES.md), [DECISIONS.md](./DECISIONS.md).
- **Phase 1**: Next.js 16.5.1 (App Router, Turbopack, `cacheComponents: true`, `partialPrefetching: true`), `src/proxy.ts`, 5 Supabase clients, Zod env validation, self-hosted `next/font/local`, DesiCart design system + reusable components, Vitest, Playwright + `@axe-core/playwright`, GitHub Actions CI, `AGENTS.md`, `.agents/rules/*`, `.agents/skills/*`.
- **Phase 2**: Applied `phase2_identity_rls` & `phase2_identity_indexes` to `octvwrprspfzpjprojnm` via Supabase MCP, generated `src/types/database.ts`, built multi-method auth (`/login`, `/signup`, `/forgot-password`, `/reset-password`, `/mfa-verify`, `/auth/{confirm,callback,signout}`), Account Portal (`/account`, `/account/{addresses,security,privacy}`), `scripts/bootstrap-super-admin.mjs`, pgTAP test `01_identity_rls.sql`.
- **Phase 3**: Authored `20261214191500_phase3_catalogue_sellers.sql` + `02_seller_catalogue_rls.sql`, Seller KYC Onboarding, Listings Wizard, Bulk CSV upload with row-level error reports, Inventory management, MFA-gated Admin Panel (`/admin`, `/admin/{sellers,catalog,settings}`).
- **Phase 4**: Authored `20261214193000_phase4_discovery_pincodes.sql` (`search_products` FTS + `pg_trgm` + 30d lowest price), `"use cache"` public queries, Home, Search, Category, Product Detail Page (JSON-LD, Open Graph, PIN checker, multi-seller offers, 30-day lowest price), Public Seller Storefront (`/s/[slug]`), Compare (`/compare`), `sitemap.ts`.
- **Phase 5**: Authored `20261214194500_phase5_cart_coupons_quote.sql` (`quote_cart`, `merge_guest_cart`), Zustand guest cart -> DB merge, Wishlists, Save for Later, Coupons, `computeOrderQuote()` unit tests.
- **Phase 6**: Authored `20261214200000_phase6_orders_payments_reservations.sql` (`place_order`, `confirm_payment`, `release_expired_reservations`), `PaymentProvider` (Razorpay + Mock HMAC verification), `/api/webhooks/razorpay`, Server-side GST Invoice PDF (`/api/invoices/[shipmentId]`), Checkout + Retry flow, `03_checkout_concurrency.sql`.
- **Phase 7–9**: Authored `20261214201500_phase7_fulfilment_notifications.sql`, `20261214203000_phase8_returns_ledger_settlements.sql`, `20261214204500_phase9_reviews_support_cms_compliance.sql`, `CourierProvider` + `/api/webhooks/courier`, `NotificationChannelAdapters`, Order Tracking, Cancel/Return/Refund/Double-Entry Ledger/Settlements, Verified Reviews, Support Tickets, NCH Grievances, CMS Compliance Pages (`/pages/[slug]`), [COMPLIANCE.md](./COMPLIANCE.md).
- **Phase 10–12**: Authored `20261214210000_phase10_loyalty_ads.sql`, `20261214211500_phase11_delivery_hub_quick.sql`, `supabase/seed.sql` (8 categories, 20 brands, 10 sellers, 300 products), `04_ledger_returns_rls.sql`, Coins & Plus (`/account/coins`), Seller Ads & Analytics (`/seller/{ads,analytics}`), Delivery PWA (`/delivery`, `manifest.ts`), Hub (`/hub`), Quick Delivery (`/quick`), [DEPLOYMENT.md](./DEPLOYMENT.md), [README.md](../README.md).

## Pending Environment Actions (User)

- Apply migrations `20261214191500` through `20261214211500` + `supabase/seed.sql` to `octvwrprspfzpjprojnm` via `supabase db push` or Supabase SQL Editor (Phase 2 migrations are already applied remotely; local Docker daemon was not running during build).
- Add `SUPABASE_SECRET_KEY` and optional live keys (Razorpay, Shiprocket, Resend, MSG91, Turnstile, Google OAuth) to `.env.local` / Vercel env.
