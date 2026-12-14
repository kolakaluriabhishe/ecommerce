# MASTER BUILD PROMPT: Multi-Vendor Marketplace (Next.js + Supabase)

APP_NAME = "DesiCart"

> Source of truth specification saved during Phase 0. Any clarifications or reversible design choices are logged in [DECISIONS.md](./DECISIONS.md).

---

## 0. Your role and mission

You are the principal engineer, database architect, security reviewer, product designer and QA lead for this project. Build APP_NAME, a production-grade multi-vendor e-commerce marketplace for India, end to end: customer storefront, seller panel, admin panel, delivery panel, hub panel, database, auth, payments, logistics, notifications, tests and deployment.

It works like a large Indian marketplace (Flipkart is the functional reference), but the name, logo, colours, layouts, icons, copy and images must be original. Never copy another company's brand, assets or screens.

"Done" means a real person can complete every journey in section 17 against a real Supabase project, with no dead buttons, placeholder pages, TODO comments or hard-coded fake data in the UI.

---

## 1. How you must work

1. Use Planning mode. Before any code, produce `docs/PLAN.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md` (with a Mermaid ER diagram), `docs/ROUTES.md` and `docs/DECISIONS.md`. Then STOP and wait for my approval.
2. Save this file as `docs/SPEC.md`. It is the source of truth.
3. Create a SHORT `AGENTS.md` (under 150 lines) with commands, stack rules and the non-negotiables from section 2. Point to `docs/` for detail. If create-next-app already generated an `AGENTS.md`, extend it and keep its content.
4. Create focused rules in `.agents/rules/` (database, security, ui, testing), each with valid `trigger` frontmatter. Put repeatable procedures in `.agents/skills/<name>/SKILL.md` (new-migration, new-feature, rls-test, release-check). Do not use legacy workflows.
5. Build in the phases of section 16, as vertical slices: migration, RLS, types, server logic, UI, tests. Finish one before starting the next.
6. Keep `docs/PROGRESS.md` updated: done, in progress, blocked, next. Read it at the start of every session.
7. After each phase run typecheck, lint, unit tests, database tests, build and e2e tests. Open the app in the browser, click through the new journeys at 360px and 1440px width, and show screenshots. Then STOP for review.
8. Do not rely on memory for library APIs. Read the docs bundled with the installed Next.js (`node_modules/next/dist/docs/`) and the current official Supabase docs.
9. Never claim something works unless you ran it. Report failures plainly.
10. Never delete data, reset a remote database, force-push, or run anything against production without my explicit approval.
11. If a requirement is unclear and reversible, choose sensibly and record it in `docs/DECISIONS.md`. If it affects money, security or data loss, ask me.
12. If a secret or account is missing, build the integration behind an interface with a working mock, list the needed variable in `.env.example`, and continue.
13. Commit after every working slice with a conventional commit message.

---

## 2. Non-negotiables

- TypeScript strict. No `any`, no `@ts-ignore`.
- Row Level Security enabled on EVERY table in an exposed schema, with explicit GRANTs and policies.
- The Supabase secret key is used only in server-only modules (`import 'server-only'`). Never in the browser, never in a `NEXT_PUBLIC_` variable.
- The client never decides price, discount, tax, stock, role or order status. The database or server computes them.
- Money is stored as `bigint` paise. No floating point.
- Every input is validated with Zod on the server, even if validated in the browser.
- Every Server Action and Route Handler checks authentication AND authorisation itself. The proxy is not a security boundary.
- Schema changes only through SQL migrations in `supabase/migrations`.
- Payment success is trusted only after signature verification.
- Every list is paginated. Every screen has loading, empty, error and success states.

---

## 3. Tech stack

| Area               | Choice                                                                                           |
| ------------------ | ------------------------------------------------------------------------------------------------ |
| Framework          | Latest stable Next.js (16.x, App Router, Turbopack), latest patched release                      |
| UI                 | React version shipped with Next.js, TypeScript                                                   |
| Styling            | Tailwind CSS v4, shadcn/ui, lucide-react                                                         |
| Forms              | react-hook-form + Zod                                                                            |
| Client state       | URL search params first; TanStack Query for live client data; Zustand only for guest cart and UI |
| Backend            | Supabase: Postgres, Auth, Storage, Realtime, Cron, Queues, Edge Functions where useful           |
| Supabase clients   | `@supabase/supabase-js` and `@supabase/ssr`                                                      |
| Payments           | Razorpay (test mode first), Route for seller splits                                              |
| Courier            | `CourierProvider` interface: mock first, then Shiprocket                                         |
| Email / SMS / Push | Resend / MSG91 / Web Push, each behind an interface                                              |
| PDF                | Server-side GST invoices, labels, manifests                                                      |
| Tests              | Vitest, Testing Library, pgTAP, Playwright                                                       |
| Tooling            | pnpm, ESLint, Prettier, GitHub Actions                                                           |
| Hosting            | Vercel + Supabase (Mumbai region)                                                                |

Pin exact versions and commit the lockfile.

### Next.js rules

- Server Components by default. `"use client"` only for interactivity, as low in the tree as possible.
- Request APIs are async: await `params`, `searchParams`, `cookies()`, `headers()`.
- Use `proxy.ts`, not `middleware.ts`.
- Enable Cache Components. Cache public catalogue data with `"use cache"`, `cacheLife` and `cacheTag`; invalidate on writes (`updateTag` in Server Actions, `revalidateTag` elsewhere). Never put per-user data in a shared cache. Cached public queries use a cookie-free anonymous client.
- Stream dynamic parts with Suspense.
- Server Actions for mutations; Route Handlers for webhooks, files and external clients.
- Use `next/image`, `next/font`, Metadata API, `sitemap.ts`, `robots.ts`, `error.tsx`, `not-found.tsx`.

### Supabase SSR rules

- Env: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`.
- Files: `lib/supabase/{client,server,proxy,admin,public}.ts`.
- `proxy.ts` refreshes the session with `supabase.auth.getClaims()` and keeps cookies and cache headers intact.
- Protect pages with `getClaims()`. Use `getUser()` before sensitive actions (payout, bank change, password, deletion, admin actions). Never trust `getSession()` on the server.
- Generate database types after every migration.

---

## 4. Folder structure

```
src/
  app/
    (store)/      (auth)/      account/     seller/
    admin/        delivery/    hub/         api/webhooks/
  features/<domain>/  (components, actions, queries, schemas, tests)
  components/ui/
  lib/  (supabase, auth, money, payments, courier, notify, pdf, env)
  types/
supabase/  (migrations, functions, tests, seed.sql, config.toml)
e2e/
docs/
```

Domains: auth, catalog, search, product, cart, checkout, payments, orders, shipping, returns, reviews, seller, settlements, promotions, loyalty, support, notifications, admin, cms.

---

## 5. Roles and authentication

Roles: guest, customer, seller_owner, seller_ops, seller_catalog, super_admin, admin_catalog, admin_finance, admin_marketing, admin_support, delivery_partner, hub_staff.

- A person can hold several roles. Store them in `user_roles`; seller membership in `seller_members`.
- A custom access token hook adds roles to the JWT. Sensitive operations re-check the database so revocation is immediate.
- Never authorise from `user_metadata`.
- Sign-in: email + password with verification, magic link, Google, phone OTP (Send SMS hook, provider adapter; test numbers in development).
- Forgot and reset password, change email or phone, sign out all devices, account deletion with legally required records retained and anonymised.
- MFA (TOTP) mandatory for all admin roles (require `aal2`) and offered to sellers.
- Rate limit and CAPTCHA on sign-up, login and OTP.
- Safe `next` redirect parameter: relative paths only.
- A profile row is created by a database trigger on new user.
- First super admin is created by a one-off server script, never through the UI.

---

## 6. Database design

All tables: `id uuid` primary key, `created_at`, `updated_at` (trigger). Add foreign keys, check constraints, unique constraints, and an index on every foreign key and policy column. Use enums or check constraints for statuses.

**Identity:** profiles(id = auth user, full_name, phone, avatar_path, status, locale), user_roles(user_id, role), addresses(user_id, name, phone, line1, line2, landmark, city, state_code, pincode, lat, lng, type, is_default), consents(user_id, purpose, granted, version, at), data_requests

**Sellers:** sellers(owner_id, legal_name, display_name, slug, gstin, msme_no, pan_masked, status, kyc_status, commission_plan_id), seller_public_profiles(seller_id, display_name, gstin, msme_no, website, email, rating), seller_members, seller_documents, seller_bank_accounts(masked, provider_account_id), pickup_locations

**Catalogue:** categories(parent_id, name, slug, path, image, sort, is_active), attributes, category_attributes, brands, products(category_id, brand_id, title, slug, description, highlights, specs jsonb, country_of_origin, importer_details, warranty, return_policy_id, status, rating_avg, rating_count, search_vector), product_variants(product_id, options jsonb, barcode), product_media(product_id, variant_id, path, type, alt, sort), listings(seller_id, variant_id, sku, mrp_paise, price_paise, gst_rate_bps, hsn, status, best_before, dispatch_days), inventory(listing_id, location_id, on_hand, reserved, low_stock_at), inventory_movements, stock_reservations(order_id, listing_id, qty, expires_at), price_history(listing_id, price_paise, effective_from, effective_to), return_policies

**Shopping:** carts, cart_items(cart_id, listing_id, qty), saved_items, wishlists, wishlist_items, recently_viewed, stock_alerts, price_alerts

**Orders:** orders(order_no, user_id, address_snapshot jsonb, status, totals, payment_method, idempotency_key unique), shipments(order_id, seller_id, courier, awb, status, promised_at), order_items(order_id, shipment_id, listing_id, snapshot jsonb, qty, unit_price_paise, discount_paise, tax breakup, status), order_events(append only), invoices, credit_notes

**Money:** payments(order_id, provider, provider_order_id, provider_payment_id, amount_paise, status), payment_events(provider event id unique, payload), refunds, commission_rules, ledger_entries(append only, double entry), settlements, settlement_items, payouts, cod_collections

**Returns:** return_requests(order_item_id, type, reason, photos, status, pickup_at, qc_result), return_events

**Offers and loyalty:** coupons(code, type, value, min_order, max_discount, funded_by, scope, limits, starts_at, ends_at), coupon_redemptions, bank_offers, sale_events, sale_event_listings, coin_ledger, memberships, membership_plans, referrals, gift_cards

**Trust and engagement:** reviews(order_item_id unique, rating, title, body, status), review_media, review_votes, questions, answers, abuse_reports, seller_ratings

**Operations:** serviceable_pincodes, shipping_rates, delivery_partners, delivery_assignments, delivery_location_pings, hubs, hub_scans, tickets, ticket_messages, grievances, notification_templates, notifications, notification_preferences, push_subscriptions, banners, home_sections, cms_pages, ad_campaigns, ad_events, search_logs, platform_settings, feature_flags, audit_logs(append only)

---

## 7. Row Level Security

Enable RLS on all tables. Grant only the operations each role needs. Write `using` AND `with check`. Wrap auth calls as `(select auth.uid())`.

| Data                          | Anonymous | Customer                     | Seller members                           | Admin (by role)                  |
| ----------------------------- | --------- | ---------------------------- | ---------------------------------------- | -------------------------------- |
| Published catalogue           | read      | read                         | manage own listings                      | moderate                         |
| Carts, addresses, wishlists   | none      | own only                     | none                                     | support read                     |
| Orders and items              | none      | own only                     | only their shipments, minimal buyer data | by role                          |
| Payments, ledger, settlements | none      | own payment status           | own settlements read                     | finance                          |
| Seller KYC and bank           | none      | none                         | owner only                               | finance, super admin             |
| Reviews                       | approved  | own write, verified purchase | reply                                    | moderate                         |
| Audit logs                    | none      | none                         | none                                     | super admin read; nobody updates |

- Helper functions such as `has_role()` and `is_seller_member()` live in a private schema, `security definer`, `set search_path = ''`.
- Revoke EXECUTE from public on every function, then grant deliberately.
- RLS does not protect columns. Sellers and users must not be able to change status, kyc_status, commission, ratings or roles: use column grants or checked RPCs.
- Views use `security_invoker = true`.
- Storage buckets: `product-media` (public read, seller writes own folder), `avatars`, `review-media`, `seller-documents` (private), `return-evidence` (private), `invoices` (private, signed URLs). Restrict type and size.
- Write pgTAP tests proving that customer A cannot read B's data, seller A cannot touch B's, anonymous cannot write, and no role can self-promote.

---

## 8. Transactional database functions

Implement as Postgres functions, each atomic and tested:

- `quote_cart(cart, pincode, coupon)`: authoritative price breakup.
- `place_order(address, method, coupon, idempotency_key)`: locks inventory rows in a consistent order, checks stock and serviceability, snapshots price, tax and address, creates order, shipments, items and reservations.
- `confirm_payment(...)`: service only, idempotent.
- `release_expired_reservations()`: scheduled every minute.
- `cancel_order_item`, `advance_shipment_status`, `request_return`, `complete_return_qc`, `create_refund`, `generate_settlement`, `redeem_coins`, `apply_coupon`.

Test: 50 concurrent buyers for 1 unit produce exactly 1 order. The same idempotency key never creates two orders. A payment arriving after expiry is either re-reserved or automatically refunded.

---

## 9. State machines and money

Order item: pending_payment -> placed -> confirmed -> packed -> shipped -> out_for_delivery -> delivered. Branches: cancelled, payment_failed, delivery_failed -> rto, return_requested -> pickup_scheduled -> picked_up -> qc_passed -> refunded/replaced, or qc_failed.
Allowed transitions live in one table with the roles permitted to make each. Illegal jumps fail in the database. Every change writes an event.

- Listed prices include GST. Intra-state splits into CGST + SGST; inter-state is IGST.
- Order of calculation: MRP, seller discount, coupon, coins, delivery, fees, total. Define rounding once.
- Split order-level discounts across items so partial refunds are exact.
- Seller payout = sale - commission - fees - GST on fees - TCS - other statutory deductions - returns. All rates are configurable settings, never hard-coded.
- Payout only after delivery plus return window.
- Ledger entries always balance.

---

## 10. Features to build

### Storefront

Home (CMS banners, category strip, deals, recommendations); category pages; search with autocomplete, typo tolerance (Postgres full text + pg_trgm), recent and trending; filters (price, brand, rating, discount, attributes, availability, seller, country of origin) held in the URL; sort (relevance, popularity, price, newest, rating); product page (gallery, zoom, video, variants, price, PIN code check, delivery date, COD, seller details, specs, warranty, returns, reviews with photos, Q&A, other sellers, similar items, share); compare; recently viewed; back-in-stock and price-drop alerts; size guide; sponsored results clearly labelled.

### Cart and checkout

Guest cart merged on login; quantity limits; save for later; wishlists; live price and stock warnings; Buy Now; address, summary, payment steps; UPI, cards, net banking, COD; coupons and bank offers; failed-payment retry; success page; GST invoice.

### Account

Profile, addresses, security and sessions, orders, tracking timeline, live rider map, delivery OTP, cancel, return, replace, exchange, refund status, reviews, coins, membership, referrals, coupons, notification preferences, support tickets, privacy and data controls.

### Seller panel

Multi-step KYC onboarding with drafts; dashboard; listing wizard; catalogue matching; variants; bulk CSV upload with row-level error report; inventory per location; pricing; orders (accept, pack, invoice, label, manifest, handover); returns and claims; settlements and statements; coupons; sale participation; sponsored ads with budgets and reports; performance metrics; analytics; review replies; staff invites with roles; tickets.

### Admin panel

MFA login; dashboard; users; seller approval and suspension; categories, attributes, brands; listing moderation and duplicate merge; orders with overrides and reasons; refunds; commissions; settlements and reconciliation; GST and TCS reports; coupons and sale events; CMS home builder; PIN codes and rates; couriers and riders; review and counterfeit moderation; support and grievance queue with deadlines; fraud flags (COD abuse, return abuse, fake reviews); ranking settings; campaigns; feature flags; exports; audit log viewer.

### Delivery and hub

Installable mobile-first PWA: assignments, navigation link, call, OTP and photo proof, failed-delivery reasons, COD collection and deposit, return pickup checklist, earnings. Hub: inward, sort, barcode scan, dispatch, batch routes.

### Quick delivery (last phase, feature flag)

Local dark stores, serviceability radius, separate cart, live stock per store, delivery-time estimate, rider auto-assignment.

---

## 11. Integrations and background work

- Razorpay: create the order server-side; verify checkout signature; verify webhook signature on the raw body; store event ids; handle duplicates and out-of-order delivery; refunds; reconciliation job.
- Courier: serviceability, create shipment, label, tracking webhook, reverse pickup.
- Notifications: database outbox + queue, retries, dead-letter list, templates, preferences. Order placed, shipped, out for delivery, delivered, refund, return, payout, low stock, security alerts.
- Scheduled jobs: release reservations, abandoned cart (only with consent), price alerts, ratings rollup, settlements, coin expiry, cleanup.
- Realtime: order status, rider location, ticket chat, seller new-order alert, using private authorised channels.

---

## 12. Design system

Mobile first (360px up), original palette, light and dark themes, design tokens, one type scale, 4px spacing grid. Reusable ProductCard, PriceBlock, RatingStars, StatusTimeline, DataTable (server pagination, sort, filter, export), Stepper, FileUploader, EmptyState, ConfirmDialog. Bottom navigation on mobile; sidebar layouts for panels. Skeletons that match final layout. Meet WCAG 2.2 AA: keyboard support, visible focus, labels, contrast, alt text. English first, with i18n ready for Hindi and Telugu. Indian number and currency format. Show dates in Asia/Kolkata, store UTC.

---

## 13. Compliance (India)

Build these as features:

- Show the lowest price of the previous 30 days wherever a discount is advertised (from price_history).
- No dark patterns: no fake urgency or scarcity, pre-ticked boxes, forced actions, hidden charges or hard-to-cancel memberships.
- Publish main ranking factors in order; separate paid from organic results.
- Show platform legal name, address, customer care and grievance officer.
- Show seller ID number, website and email; seller name on invoice in the same font size as the platform name.
- Show country of origin and importer; origin filter and sort.
- Express consent before using buyer data to promote own brands or associated sellers.
- No bundled charges for unrelated services.
- Complaint numbers, complaint copy to the customer, and a National Consumer Helpline integration point.
- Yearly dark-pattern self-audit record and certificate page.
- Consent records, access, correction and deletion requests for data protection.

Add `docs/COMPLIANCE.md` listing each item, where it is implemented, and what a lawyer or chartered accountant must still confirm. Do not claim legal compliance yourself.

---

## 14. Security, performance, SEO, observability

- Security headers and CSP; safe file uploads; output encoding; sanitise rich text; CSRF and origin checks; webhook replay protection; rate limits on auth, search, coupon, checkout and review; no secrets or personal data in logs; dependency and secret scanning in CI.
- Run Supabase security and performance advisors after migrations and fix findings.
- Targets on mobile: LCP under 2.5s, INP under 200ms, CLS under 0.1. No N+1 queries. Check slow queries with EXPLAIN. Keyset pagination for large lists.
- SEO: metadata per product and category, Open Graph, JSON-LD (Product, Offer, AggregateRating, Breadcrumb), sitemap, canonical URLs, noindex on private pages.
- Structured logs with request id, error tracking, health endpoint, payment and job failure alerts.

---

## 15. Seed data and testing

Seed: 8 top categories with subcategories, 20 invented brands, 10 sellers, 300 products with variants, stock and price history, original or placeholder images, coupons, banners, PIN codes, sample orders in every state, and one test account per role (development only).

Tests: unit (money, tax, state machine, coupons), pgTAP (RLS, functions, concurrency), integration (actions, webhooks), Playwright (section 17), accessibility checks, a load test for search and checkout. CI blocks merge on any failure.

---

## 16. Phases

| Phase | Deliver                                                          | Gate                       |
| ----- | ---------------------------------------------------------------- | -------------------------- |
| 0     | Plan and docs                                                    | My approval                |
| 1     | Project setup, design system, Supabase local, CI, env validation | Build passes               |
| 2     | Auth, roles, profiles, addresses, RLS base, admin MFA            | RLS tests pass             |
| 3     | Catalogue, seller onboarding, listings, admin approval           | Seller publishes a product |
| 4     | Home, search, filters, product page                              | Guest finds a product      |
| 5     | Cart, wishlist, coupons, quote                                   | Totals match tests         |
| 6     | Checkout, Razorpay test, COD, reservations, invoices             | Concurrency tests pass     |
| 7     | Fulfilment, courier mock, tracking, notifications                | Order reaches delivered    |
| 8     | Cancel, return, refund, ledger, settlements                      | Ledger balances            |
| 9     | Reviews, Q&A, support, CMS, moderation, compliance               | Checklist complete         |
| 10    | Loyalty, membership, ads, analytics, referrals                   | Feature tests pass         |
| 11    | Delivery and hub apps, quick delivery                            | Rider journey passes       |
| 12    | Hardening, load, accessibility, deployment, runbooks             | Release checklist signed   |

A first launch is phases 0 to 9.

---

## 17. Acceptance journeys (automate all)

1. Guest searches, filters, adds to cart, signs up, keeps the cart, pays by UPI (test), downloads invoice.
2. COD order is packed, shipped, delivered with OTP and collection reconciled.
3. Payment fails, retry succeeds, only one order exists.
4. One cart with two sellers creates two shipments; one item is returned and refunded exactly.
5. Seller registers, passes KYC, lists a product, fulfils an order, sees the settlement.
6. Admin with MFA approves a seller, moderates a listing, issues a refund, and it appears in the audit log.
7. Every role is denied every page, action and row outside its permission.
8. Last unit under concurrent buying is sold once.

---

## 18. Deployment and handover

Separate local, staging and production. Migrations applied through CI. Provide `.env.example`, `README.md` (setup in under 15 minutes), `docs/DEPLOYMENT.md`, backup and restore steps, rollback plan, webhook setup, admin bootstrap script, and a go-live checklist (live payment keys, SMS DLT registration, domain, email DNS, legal pages).

---

## Target Supabase Project (User Configuration)

- Project URL: `https://octvwrprspfzpjprojnm.supabase.co`
- Project Ref: `octvwrprspfzpjprojnm`
- Stack: Next.js (App Router) + Supabase (Auth, Postgres Database, Storage, Realtime, Cron/Queues, Edge Functions) managed via Supabase MCP and SQL migrations.
