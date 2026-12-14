# DesiCart — System Architecture & Permission Matrix

## 1. High-Level Architecture

DesiCart is a multi-vendor Indian e-commerce marketplace built on **Next.js 16 (App Router, Turbopack)** and **Supabase (Postgres 17, Auth, Storage, Realtime, `pg_cron`, `pgmq`, Edge Functions)**.

```
                         +------------------------------------+
                         |      Browsers / Mobile PWA         |
                         |  Storefront | Seller | Admin |     |
                         |  Account    | Hub    | Delivery    |
                         +-----------------+------------------+
                                           | HTTPS
                                           v
+---------------------------------------------------------------------------------+
|                         Next.js 16 Application (Vercel)                         |
|  +---------------------------------------------------------------------------+  |
|  | proxy.ts (Request Interception)                                           |  |
|  | - Refresh session via supabase.auth.getClaims()                           |  |
|  | - Maintain SSR cookies & cache headers                                    |  |
|  | - Coarse route UX redirects only (NEVER security boundary)                |  |
|  +---------------------------------------------------------------------------+  |
|  | Rendering & Mutation Layer                                                |  |
|  | - Server Components (default) + Suspense streaming                        |  |
|  | - Cache Components ("use cache", cacheLife, cacheTag) w/ cookie-free      |  |
|  |   public client for anonymous catalogue reads                             |  |
|  | - Server Actions: Zod validation -> auth (getClaims/getUser) -> role/     |  |
|  |   ownership check -> Postgres RPC / DML -> updateTag()                    |  |
|  | - Route Handlers (/api/*): Webhooks (raw body HMAC), PDF streams, health  |  |
|  +---------------------------------------------------------------------------+  |
|  | Provider Adapters (src/lib/*) — Mocked in dev/CI, Live via env secrets    |  |
|  | - PaymentProvider (Razorpay + Route splits)                               |  |
|  | - CourierProvider (Mock -> Shiprocket)                                    |  |
|  | - NotifyProviders (Resend Email, MSG91 SMS, Web Push)                     |  |
|  | - PdfGenerator (Server-side GST Invoices, Shipping Labels, Manifests)      |  |
|  +---------------------------------------------------------------------------+  |
+------------------------------------+--------------------------------------------+
                                     | HTTPS / Postgres Wire / Realtime WSS
                                     v
+---------------------------------------------------------------------------------+
|               Supabase Platform (octvwrprspfzpjprojnm)                          |
|  +-------------------+  +--------------------+  +----------------------------+  |
|  | Supabase Auth     |  | Postgres 17 + RLS  |  | Supabase Storage           |  |
|  | - Email/Password  |  | - Transactional    |  | - Public: product-media,   |  |
|  | - Magic Link      |  |   PL/pgSQL RPCs    |  |   avatars, review-media    |  |
|  | - Google OAuth    |  | - Double-entry     |  | - Private: seller-docs,    |  |
|  | - Phone OTP hook  |  |   ledger           |  |   return-evidence,         |  |
|  | - TOTP MFA (aal2) |  | - FTS + pg_trgm    |  |   invoices (signed URLs)   |  |
|  | - Custom Access   |  | - pg_cron + pgmq   |  |                            |  |
|  |   Token Hook      |  | - pgTAP tests      |  |                            |  |
|  +-------------------+  +--------------------+  +----------------------------+  |
|  +---------------------------------------------------------------------------+  |
|  | Supabase Realtime (Private Authorized Channels)                           |  |
|  | - Order status updates | Rider GPS pings | Ticket chat | Seller alerts    |  |
|  +---------------------------------------------------------------------------+  |
+---------------------------------------------------------------------------------+
```

---

## 2. Next.js 16 & Supabase SSR Architecture

### 2.1 Five Dedicated Supabase Clients (`src/lib/supabase/`)

1. **`client.ts` (`createBrowserClient`)**: Used only inside `"use client"` components for Realtime subscriptions, storage uploads with signed/RLS permissions, and interactive auth flows. Uses `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
2. **`server.ts` (`createServerClient`)**: Request-scoped SSR client reading/writing `await cookies()`. Used in Server Components, Server Actions, and Route Handlers for authenticated user requests under RLS.
3. **`proxy.ts`**: Called exclusively by root `proxy.ts`. Creates an SSR client bound to `NextRequest` / `NextResponse` cookies and invokes `await supabase.auth.getClaims()` to refresh expired tokens cleanly before route rendering.
4. **`public.ts` (cookie-free `createClient`)**: Uses `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` **without** reading `cookies()` or `headers()`. Required so functions wrapped in `"use cache"` (catalogue, categories, brands, CMS banners, public product detail) never leak user sessions into shared caches and never trigger dynamic opt-out errors.
5. **`admin.ts` (`import 'server-only'`)**: Uses `SUPABASE_SECRET_KEY` (never `NEXT_PUBLIC_`). Bypasses RLS strictly for verified webhook handlers, one-off admin bootstrap script, scheduled background workers, and GDPR anonymization tasks after explicit server-side authorization.

### 2.2 Caching & Invalidation (`cacheComponents: true`)

- **Public Catalogue & CMS**: Cached via `"use cache"` with `cacheLife(...)` and semantic `cacheTag(...)` tags (e.g., `catalog:home`, `category:<slug>`, `product:<slug>`, `seller-public:<slug>`, `cms:banners`).
- **Invalidation**:
  - Server Actions call `updateTag(...)` for immediate read-your-own-writes consistency (e.g., admin approves a listing, seller updates price/stock, admin edits CMS banner).
  - Route Handlers / Webhook handlers call `revalidateTag(..., 'max')` (e.g., stock depletion from payment webhook).
- **Authenticated & User-Specific Data**: Carts, checkout, account orders, seller private dashboard, admin operations, delivery/hub portals are **never** cached in shared `"use cache"` scopes; they render dynamically and stream inner panels inside `<Suspense>` boundaries with layout-matching skeletons.

### 2.3 Folder Structure

```text
src/
  app/
    (store)/          # Public storefront (home, search, category, product, compare, cms)
    (auth)/           # Login, signup, magic-link, phone OTP, reset-password, mfa, callback/confirm
    account/          # Customer portal (orders, tracking, returns, coins, addresses, support, privacy)
    seller/           # Seller portal (KYC onboarding, catalog, CSV, inventory, orders, settlements, ads)
    admin/            # MFA-gated (aal2) Admin panel (moderation, KYC, finance/ledger, CMS, fraud, audit)
    delivery/         # Mobile-first PWA for delivery partners
    hub/              # Hub inward/sort/scan/dispatch console
    quick/            # Feature-flagged dark-store quick delivery (Phase 11)
    api/              # Webhooks (razorpay, courier), health, cron/workers, PDF endpoints
  features/
    <domain>/         # components/, actions.ts, queries.ts, schemas.ts, tests/
  components/
    ui/               # shadcn/ui primitives + DesiCart design system components
  lib/
    supabase/         # client.ts, server.ts, proxy.ts, admin.ts, public.ts
    auth/             # guards (requireAuth, requireRole, requireSellerRole, requireAdminAal2), safeRedirect
    money/            # paise arithmetic, GST (CGST/SGST/IGST), rounding, discount split, payout formula
    payments/         # PaymentProvider interface + RazorpayAdapter + MockPaymentAdapter
    courier/          # CourierProvider interface + MockCourierAdapter + ShiprocketAdapter
    notify/           # Email/SMS/Push interfaces + Resend/MSG91/WebPush/Mock adapters
    pdf/              # GST Invoice, Shipping Label, Seller Manifest PDF builders
    env.ts            # Zod-validated server & public env schemas
  types/              # Generated Supabase DB types + domain types
supabase/
  migrations/         # Ordered SQL migrations (source of truth for schema)
  functions/          # Edge Functions (where needed)
  tests/              # pgTAP RLS, transactional RPC & concurrency tests
  seed.sql            # Development seed (categories, brands, sellers, 300 products, pincodes, roles)
  config.toml         # Local Supabase config & auth hook wiring
e2e/                  # Playwright acceptance suites (Section 17)
docs/                 # Architecture, DB, Routes, Spec, Decisions, Progress, Compliance
```

---

## 3. Authentication, Roles & Authorization Model

### 3.1 Roles (`app_role` enum)

1. `guest` (unauthenticated `anon` Postgres role)
2. `customer` (default role assigned on user signup)
3. `seller_owner` (seller entity owner; KYC, bank account, payouts, staff management + all seller ops/catalog)
4. `seller_ops` (order acceptance, packing, manifests, returns)
5. `seller_catalog` (listings, variants, pricing, inventory)
6. `super_admin` (full platform admin, user/role grants, platform settings, audit log reader)
7. `admin_catalog` (categories, brands, attributes, listing moderation, duplicate merge)
8. `admin_finance` (seller KYC/bank verification, refunds, commissions, settlements, GST/TCS reports)
9. `admin_marketing` (coupons, bank offers, sale events, CMS banners/pages, ad approvals)
10. `admin_support` (orders read/support notes, returns disputes, tickets, grievances, review abuse moderation)
11. `delivery_partner` (assigned deliveries, OTP/POD capture, COD collection, return pickups)
12. `hub_staff` (hub inward scan, sort, bag/route dispatch)

### 3.2 Auth Flow & Enforcement Layers

- **Profile & Role Bootstrap Trigger**: On `auth.users` insert, a `SECURITY DEFINER` trigger creates `public.profiles` and inserts `customer` into `public.user_roles`.
- **Custom Access Token Hook**: Postgres function in `private` schema invoked by Supabase Auth before issuing JWTs. Reads `public.user_roles` and `public.seller_members` and injects `app_roles` and `seller_ids` into `app_metadata` claims. **Never reads or trusts `user_metadata`.**
- **Proxy (`proxy.ts`)**: Calls `getClaims()` to refresh session cookies. Optionally performs convenience redirects (e.g. unauthenticated user visiting `/account` -> `/login?next=/account`), while **never** acting as the security boundary.
- **Server Components & Pages**: Guard with `supabase.auth.getClaims()`. For `/admin/**`, additionally verify `aal === 'aal2'` (TOTP MFA enrolled & verified); if `aal1`, redirect to `/mfa-verify`.
- **Server Actions & Route Handlers**: Every mutation validates Zod schemas, calls `getClaims()` (or `getUser()` for sensitive operations: payout, bank change, password/email/phone change, account deletion, role change, admin actions), **and** re-checks `user_roles` / `seller_members` directly in Postgres so role revocation is immediate even before JWT expiry.
- **Database RLS**: Enforces row-level isolation at the Postgres layer using `(select auth.uid())` and `SECURITY DEFINER` helpers in the `private` schema (`private.has_role(text[])`, `private.is_seller_member(uuid, text[])`, `private.is_aal2()`).
- **Safe Redirects**: `sanitizeNextUrl(next)` accepts only relative paths starting with `/` and not `//`, `/\`, or protocol schemes.
- **First Super Admin**: Created via a one-off CLI/server script (`scripts/bootstrap-super-admin.ts`) using `SUPABASE_SECRET_KEY`; never exposed via UI or public API.

---

## 4. Permission Matrix

Legend: **R** = Read, **W** = Create/Update, **D** = Delete/Cancel, **A** = Approve/Moderate/Override, **Own** = Scoped to own rows / own seller / own assignments, **—** = Denied.

| Domain / Resource                                                                             | `guest`       | `customer`     | `seller_catalog` | `seller_ops`  | `seller_owner`            | `admin_catalog`  | `admin_finance` | `admin_marketing` | `admin_support`     | `super_admin`  | `delivery_partner` | `hub_staff`  |
| --------------------------------------------------------------------------------------------- | ------------- | -------------- | ---------------- | ------------- | ------------------------- | ---------------- | --------------- | ----------------- | ------------------- | -------------- | ------------------ | ------------ |
| **Published Catalog (categories, brands, approved products/listings, public seller profile)** | R             | R              | R                | R             | R                         | R,W,A            | R               | R                 | R                   | R,W,A          | R                  | R            |
| **Own Profile, Addresses, Consents, Data Requests**                                           | —             | R,W (Own)      | R,W (Own)        | R,W (Own)     | R,W (Own)                 | R,W (Own)        | R,W (Own)       | R,W (Own)         | R (All DSAR)        | R,W (All)      | R,W (Own)          | R,W (Own)    |
| **User Roles & Admin Invites**                                                                | —             | —              | —                | —             | —                         | —                | —               | —                 | —                   | R,W,D          | —                  | —            |
| **Cart, Wishlist, Saved Items, Stock/Price Alerts**                                           | Local Zustand | R,W,D (Own)    | R,W,D (Own)      | R,W,D (Own)   | R,W,D (Own)               | —                | —               | —                 | R (Support)         | R              | —                  | —            |
| **Seller KYC Docs, Bank Accounts, Legal Profile**                                             | —             | —              | —                | —             | R,W (Own)                 | —                | R,A             | —                 | —                   | R,A            | —                  | —            |
| **Seller Staff (`seller_members`)**                                                           | —             | —              | R (Own)          | R (Own)       | R,W,D (Own)               | —                | R               | —                 | —                   | R,W,D          | —                  | —            |
| **Seller Listings, Variants, Inventory, Pricing**                                             | —             | —              | R,W (Own)        | R (Own)       | R,W,D (Own)               | R,A (Moderation) | R               | —                 | —                   | R,W,A          | —                  | —            |
| **Orders & Order Items (Customer View)**                                                      | —             | R,W* (Own)     | —                | —             | —                         | —                | R               | —                 | R,W* (Notes/Cancel) | R,A (Override) | —                  | —            |
| **Shipments, Packing, Labels, Manifests**                                                     | —             | R (Own)        | —                | R,W (Own)     | R,W (Own)                 | —                | R               | —                 | R                   | R,A            | R,W (Assigned)     | R,W (Hub)    |
| **Payments, Refunds & Payment Events**                                                        | —             | R (Own status) | —                | —             | —                         | —                | R,W,A           | —                 | R (Status)          | R,W,A          | —                  | —            |
| **Ledger Entries, Commissions, Settlements, Payouts**                                         | —             | —              | —                | —             | R (Own statements)        | —                | R,W,A           | —                 | —                   | R,W,A          | —                  | —            |
| **Returns & QC**                                                                              | —             | R,W (Own req)  | —                | R,W (Own ack) | R,W (Own ack)             | —                | R,A (Refund)    | —                 | R,A                 | R,A            | R,W (Pickup)       | R,W (Hub QC) |
| **Coupons, Bank Offers, Sale Events**                                                         | R (Active)    | R (Active)     | —                | —             | R,W (Seller coupons/join) | —                | R               | R,W,A             | R                   | R,W,A          | —                  | —            |
| **Sponsored Ads & Budgets**                                                                   | R (Rendered)  | R (Rendered)   | —                | —             | R,W (Own)                 | —                | R (Billing)     | R,A               | —                   | R,A            | —                  | —            |
| **Reviews, Media & Q&A**                                                                      | R (Approved)  | R,W (Verified) | R,W (Reply)      | R,W (Reply)   | R,W (Reply)               | R,A              | —               | —                 | R,A                 | R,W,A          | —                  | —            |
| **Support Tickets & Grievances**                                                              | —             | R,W (Own)      | —                | R,W (Own)     | R,W (Own)                 | —                | —               | —                 | R,W,A               | R,W,A          | R,W (Own)          | R,W (Own)    |
| **CMS (Banners, Home Sections, Pages)**                                                       | R (Published) | R (Published)  | —                | —             | —                         | —                | —               | R,W,A             | —                   | R,W,A          | —                  | —            |
| **Serviceable Pincodes, Shipping Rates, Dark Stores**                                         | R (Check)     | R (Check)      | R                | R             | R                         | —                | R,W             | —                 | —                   | R,W,D          | R                  | R            |
| **Delivery Assignments, GPS Pings, COD Collection**                                           | —             | R (Own order)  | —                | —             | —                         | —                | R (COD recon)   | —                 | R                   | R,W,A          | R,W (Own)          | R,W (Batch)  |
| **Hub Scans & Dispatches**                                                                    | —             | —              | —                | —             | —                         | —                | —               | —                 | —                   | R,A            | —                  | R,W          |
| **Platform Settings, Feature Flags, Fraud Flags**                                             | —             | —              | —                | —             | —                         | R                | R,W (Tax/Comm)  | R (Ranking)       | R (Fraud)           | R,W            | —                  | —            |
| **Audit Logs (Append-Only)**                                                                  | —             | —              | —                | —             | —                         | —                | —               | —                 | —                   | R (No U/D)     | —                  | —            |

_\*Customer `W` on orders is strictly via validated RPCs (`place_order`, `cancel_order_item`, `request_return`), never direct table `UPDATE`._

### Storage Bucket Policies

| Bucket             | Visibility | Read Access                                                                                                           | Write / Upsert Access                                                                      | Constraints                                                         |
| ------------------ | ---------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| `product-media`    | Public     | Everyone (`anon`, `authenticated`)                                                                                    | `seller_catalog`/`seller_owner` scoped to `<seller_id>/...`; `admin_catalog`/`super_admin` | Images/Video (`webp,avif,png,jpg,mp4`), max 10MB image / 50MB video |
| `avatars`          | Public     | Everyone                                                                                                              | Authenticated user scoped to `<auth.uid()>/...`                                            | Images (`webp,png,jpg`), max 2MB                                    |
| `review-media`     | Public     | Everyone (approved) / Author                                                                                          | Verified buyer scoped to `<auth.uid()>/...`                                                | Images (`webp,png,jpg`), max 5MB                                    |
| `seller-documents` | Private    | Seller owner (`<seller_id>/...`), `admin_finance`, `super_admin` (signed URLs)                                        | Seller owner (`<seller_id>/...`)                                                           | PDF/Images, max 10MB                                                |
| `return-evidence`  | Private    | Buyer (`<auth.uid()>/...`), Seller (`<seller_id>/...` via signed URL), `admin_support`, `delivery_partner` (assigned) | Buyer (`<auth.uid()>/...`), `delivery_partner` (assigned)                                  | Images/Video, max 10MB                                              |
| `invoices`         | Private    | Buyer (own order), Seller (own shipment), `admin_finance`, `super_admin` (signed URLs)                                | Server-only (`service_role` / `admin.ts`)                                                  | PDF only                                                            |

---

## 5. Money, GST, State Machines & Ledger Engine

1. **Integer Representation**: All monetary amounts are `bigint` **paise** (₹1.00 = `100` paise). Percentages/tax rates use integer **basis points** (`bps`, e.g., 18% GST = `1800` bps).
2. **Rounding Rule**: Deterministic `roundHalfUp` (`(numerator * 2 + denominator) / (2 * denominator)` using BigInt arithmetic) defined in one shared module `src/lib/money/` and mirrored in PL/pgSQL.
3. **GST Calculation (Tax-Inclusive Listing Prices)**:
   - Listed `price_paise` is GST-inclusive.
   - Base taxable value: `taxable = roundHalfUp(line_net_paise * 10000, 10000 + gst_rate_bps)`.
   - Total GST: `gst = line_net_paise - taxable`.
   - **Intra-state** (`pickup_location.state_code === shipping_address.state_code`): `cgst = floor(gst / 2)`, `sgst = gst - cgst`, `igst = 0`.
   - **Inter-state** (`pickup_location.state_code !== shipping_address.state_code`): `igst = gst`, `cgst = 0`, `sgst = 0`.
4. **Order Calculation Sequence**:
   1. Line MRP total
   2. Seller discount (`mrp_paise - price_paise`)
   3. Coupon discount (allocated proportionally across eligible `order_items` by post-seller-discount value, remainder paise assigned to largest/last line so sum is exact)
   4. Coin redemption discount (allocated proportionally across `order_items`)
   5. Delivery fee & GST on delivery
   6. Final payable total (`bigint` paise)
5. **Double-Entry Ledger (`ledger_entries`)**:
   - Every money event (capture, commission, fee, GST on fee, TCS deduction, refund, settlement payout, COD reconciliation) appends balanced debit/credit rows (`SUM(debit_paise) = SUM(credit_paise)` per `transaction_group_id`).
   - Seller payout eligibility is gated by `delivered_at + return_window_days` and absence of open return/dispute.
6. **DB-Enforced State Machines**:
   - `order_item_transitions(from_status, to_status, allowed_roles[])` and `return_transitions(...)` tables define valid jumps.
   - All transitions run inside Postgres RPCs that check `from_status`, actor role, and insert an immutable row into `order_events` / `return_events`.

---

## 6. External Integration Interfaces

| Capability              | Interface (`src/lib/`) | Dev / Test Adapter                                                                                           | Production Adapter                                                                                                  |
| ----------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| **Payments**            | `PaymentProvider`      | `MockPaymentProvider` (deterministic test signatures, UPI/Card/Netbanking simulator)                         | `RazorpayProvider` (Orders API, Checkout HMAC-SHA256, Webhook raw-body HMAC verification, Route transfers, Refunds) |
| **Courier & Logistics** | `CourierProvider`      | `MockCourierProvider` (serviceability by `serviceable_pincodes`, instant AWB, label PDF, simulated webhooks) | `ShiprocketProvider` (Serviceability, Order/Shipment creation, AWB & Label, Reverse pickup, Webhook)                |
| **Email**               | `EmailProvider`        | `ConsoleEmailProvider` / DB outbox preview                                                                   | `ResendProvider`                                                                                                    |
| **SMS / OTP**           | `SmsProvider`          | `TestSmsProvider` (fixed test numbers + outbox log)                                                          | `Msg91Provider` (DLT template IDs)                                                                                  |
| **Push**                | `PushProvider`         | `NoopPushProvider`                                                                                           | `WebPushProvider` (VAPID)                                                                                           |
| **PDF**                 | `PdfGenerator`         | Server-side pure JS/TS PDF generation (`pdf-lib` or `@react-pdf/renderer`)                                   | Same                                                                                                                |

---

## 7. Security, Observability & Compliance Guardrails

- **CSP & Security Headers**: Configured in `next.config.ts` / `proxy.ts` (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, strict `Content-Security-Policy` allowing Supabase URL & Razorpay Checkout only where used).
- **Rate Limiting**: Postgres/Redis-agnostic sliding-window rate limiter on auth, OTP, search autocomplete, coupon apply, checkout, and review submission + Turnstile/hCaptcha hook on auth/OTP.
- **Structured Logging**: JSON logs with `requestId`, `userId` (never PII/secrets/tokens), latency, and error codes; `/api/health` checks Next.js + Supabase DB connectivity.
- **India Compliance**: Built as first-class schema & UI features (30-day lowest price from `price_history`, zero dark patterns, published ranking factors & sponsored badges, country of origin/importer filter, seller legal identity parity on invoices, NCH grievance integration point, DPDP consent ledger & DSAR workflow, documented in `docs/COMPLIANCE.md` in Phase 9).
