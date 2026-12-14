# DesiCart — Route Map

All private routes set `robots: { index: false, follow: false }`. Every protected route verifies `getClaims()` in its Server Component / layout, and every Server Action & Route Handler independently enforces auth + role/ownership + Zod validation.

---

## 1. Public Storefront — `src/app/(store)/`

| Route                         | Auth / Role                      | Rendering                                                                           | Purpose                                                                                                                                                   |
| ----------------------------- | -------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                           | Public                           | Cached (`"use cache"`, `cms:banners`, `catalog:home`) + Suspense personalization    | Home page: CMS banners, category strip, deals, trending, recommendations                                                                                  |
| `/c/[slug]`                   | Public                           | Cached shell + Dynamic URL-filtered query                                           | Category landing page with URL filters (`price`, `brand`, `rating`, `discount`, `origin`, `attrs`, `sort`, `page`)                                        |
| `/search`                     | Public                           | Dynamic SSR (URL `searchParams`)                                                    | Full-text + `pg_trgm` typo-tolerant search, sponsored badge separation, facets                                                                            |
| `/p/[slug]`                   | Public                           | Cached product shell (`product:<slug>`) + Dynamic pincode/stock/personalized island | Product detail: gallery/video, variants, 30-day lowest price, PIN code ETA/COD check, seller details, specs, origin/importer, other sellers, reviews, Q&A |
| `/s/[slug]`                   | Public                           | Cached (`seller-public:<slug>`)                                                     | Public seller storefront & statutory disclosure page                                                                                                      |
| `/compare`                    | Public                           | Client/Dynamic                                                                      | Side-by-side product comparison                                                                                                                           |
| `/cart`                       | Public (Guest Zustand / Auth DB) | Dynamic Client + Server quote                                                       | Cart, save for later, coupon preview, live stock/price warnings                                                                                           |
| `/pages/[slug]`               | Public                           | Cached (`cms:page:<slug>`)                                                          | CMS pages: About, Grievance Officer, Ranking Factors, Terms, Privacy, Dark-Pattern Self-Audit Certificate                                                 |
| `/sitemap.xml`, `/robots.txt` | Public                           | Dynamic / Static                                                                    | SEO sitemap (published products, categories, CMS pages) and crawler rules                                                                                 |

---

## 2. Authentication — `src/app/(auth)/`

| Route              | Auth / Role                    | Rendering | Purpose                                                                                       |
| ------------------ | ------------------------------ | --------- | --------------------------------------------------------------------------------------------- |
| `/login`           | Guest (redirects if signed in) | Dynamic   | Email+password, Magic Link, Google OAuth, Phone OTP sign-in with safe `next`                  |
| `/signup`          | Guest                          | Dynamic   | Registration with CAPTCHA, rate limiting, explicit DPDP consent checkboxes (never pre-ticked) |
| `/forgot-password` | Public                         | Dynamic   | Request password reset email                                                                  |
| `/reset-password`  | Recovery token                 | Dynamic   | Set new password                                                                              |
| `/mfa-verify`      | Authenticated (`aal1`)         | Dynamic   | TOTP challenge to upgrade session to `aal2` (required for `/admin/**`, optional for sellers)  |
| `/auth/confirm`    | Public (Route Handler)         | Dynamic   | Exchanges `token_hash` + `type` via `verifyOtp()`, validates safe relative `next`             |
| `/auth/callback`   | Public (Route Handler)         | Dynamic   | OAuth PKCE code exchange (`exchangeCodeForSession`), merges guest cart on login               |
| `/auth/signout`    | Authenticated (POST Handler)   | Dynamic   | Signs out current or all sessions                                                             |

---

## 3. Customer Account & Checkout — `src/app/account/` & `(store)/checkout`

| Route                         | Auth / Role            | Rendering                  | Purpose                                                                                                |
| ----------------------------- | ---------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------ |
| `/checkout`                   | `customer`             | Dynamic SSR + Client steps | Address selection/creation, order summary, GST breakup, UPI/Card/Netbanking/COD, retry failed payment  |
| `/checkout/success/[orderId]` | `customer` (own order) | Dynamic SSR                | Order confirmation, payment status, GST invoice download link                                          |
| `/account`                    | Authenticated          | Dynamic SSR                | Profile overview, quick links                                                                          |
| `/account/addresses`          | Authenticated          | Dynamic SSR                | Saved delivery addresses CRUD                                                                          |
| `/account/security`           | Authenticated          | Dynamic SSR                | Password change, email/phone change (`getUser()`), TOTP MFA enrollment, sign out all devices           |
| `/account/orders`             | Authenticated          | Dynamic SSR (paginated)    | Order history with search/status filter                                                                |
| `/account/orders/[orderId]`   | Authenticated (own)    | Dynamic SSR + Realtime     | Itemized tracking timeline, delivery OTP, live rider map, invoice PDF, cancel, return/replace/exchange |
| `/account/wishlists`          | Authenticated          | Dynamic SSR                | Named wishlists, saved items, stock/price alerts                                                       |
| `/account/reviews`            | Authenticated          | Dynamic SSR                | Pending verified-purchase reviews & submitted reviews                                                  |
| `/account/coins`              | Authenticated          | Dynamic SSR                | DesiCart Coins ledger, DesiCart Plus membership, referrals, gift cards                                 |
| `/account/coupons`            | Authenticated          | Dynamic SSR                | Available coupons & bank offers                                                                        |
| `/account/notifications`      | Authenticated          | Dynamic SSR                | Notification feed & email/SMS/push preferences                                                         |
| `/account/support`            | Authenticated          | Dynamic SSR + Realtime     | Support tickets, NCH grievance filing & tracking with complaint IDs                                    |
| `/account/privacy`            | Authenticated          | Dynamic SSR                | DPDP consent toggles, data access/correction/deletion requests                                         |

---

## 4. Seller Panel — `src/app/seller/`

Requires authenticated user belonging to `seller_members` (with role-scoped sub-routes).

| Route                  | Required Seller Role             | Purpose                                                                                                         |
| ---------------------- | -------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `/seller/onboarding`   | Authenticated (new/draft seller) | Multi-step KYC wizard (business legal details, GSTIN/PAN/MSME, documents upload, bank account, pickup location) |
| `/seller`              | Any seller member                | Dashboard: KPIs, pending orders, low-stock alerts, realtime new-order alert                                     |
| `/seller/catalog`      | `seller_catalog`, `seller_owner` | Listings table, search existing platform products to match, status badges                                       |
| `/seller/catalog/new`  | `seller_catalog`, `seller_owner` | Listing wizard: match or propose product, variants, MRP/price, HSN, GST slab, origin/importer                   |
| `/seller/catalog/bulk` | `seller_catalog`, `seller_owner` | Bulk CSV upload with row-level validation & error report download                                               |
| `/seller/inventory`    | `seller_catalog`, `seller_owner` | Per-location stock (`on_hand`, `reserved`), low-stock thresholds, movement log                                  |
| `/seller/orders`       | `seller_ops`, `seller_owner`     | Seller shipments: accept, pack, generate GST invoice + shipping label + manifest, handover                      |
| `/seller/returns`      | `seller_ops`, `seller_owner`     | Return requests, pickup tracking, seller claim/dispute                                                          |
| `/seller/settlements`  | `seller_owner` (read)            | Settlement statements, payout UTRs, GST/TCS deductions, CSV/PDF export                                          |
| `/seller/promotions`   | `seller_owner`                   | Seller-funded coupons & sale event participation                                                                |
| `/seller/ads`          | `seller_owner`                   | Sponsored product campaigns, daily budget, CPC/impression reports                                               |
| `/seller/reviews`      | `seller_catalog`, `seller_owner` | Customer reviews & Q&A replies                                                                                  |
| `/seller/analytics`    | `seller_owner`                   | Sales, conversion, return rate, SLA performance metrics                                                         |
| `/seller/team`         | `seller_owner`                   | Invite/manage staff (`seller_ops`, `seller_catalog`)                                                            |
| `/seller/settings`     | `seller_owner`                   | Public profile, pickup locations, bank account (`getUser()` + optional MFA), support tickets                    |

---

## 5. Admin Panel — `src/app/admin/`

**Mandatory `aal2` (TOTP MFA) + specific admin role check on every route and action.**

| Route               | Required Admin Role                             | Purpose                                                                                             |
| ------------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `/admin`            | Any admin role                                  | Platform KPIs, queue alerts, system health                                                          |
| `/admin/users`      | `super_admin`, `admin_support`                  | User directory, role assignment (`super_admin` only), suspension                                    |
| `/admin/sellers`    | `admin_finance`, `super_admin`                  | Seller KYC verification, document review, approval/suspension                                       |
| `/admin/catalog`    | `admin_catalog`, `super_admin`                  | Categories, attributes, brands, listing moderation queue, duplicate product merge                   |
| `/admin/orders`     | `admin_support`, `admin_finance`, `super_admin` | Cross-seller orders, overrides with mandatory audit reason                                          |
| `/admin/finance`    | `admin_finance`, `super_admin`                  | Refunds, commission plans/rules, settlement generation, payouts, ledger explorer, GST & TCS reports |
| `/admin/marketing`  | `admin_marketing`, `super_admin`                | Platform coupons, bank offers, sale events, ad campaign moderation, ranking factor config           |
| `/admin/cms`        | `admin_marketing`, `super_admin`                | Home banners, home sections, statutory & CMS pages, dark-pattern self-audit record                  |
| `/admin/logistics`  | `admin_finance`, `super_admin`                  | Serviceable pincodes, shipping rates, couriers, hubs, delivery partners                             |
| `/admin/moderation` | `admin_support`, `admin_catalog`, `super_admin` | Reviews, counterfeit reports, Q&A abuse queue                                                       |
| `/admin/support`    | `admin_support`, `super_admin`                  | Escalated tickets, statutory grievances with SLA timers & NCH export                                |
| `/admin/fraud`      | `admin_support`, `admin_finance`, `super_admin` | COD abuse, return abuse, fake review detection flags                                                |
| `/admin/settings`   | `super_admin`                                   | Platform settings, feature flags, exports, immutable `audit_logs` viewer                            |

---

## 6. Delivery PWA, Hub & Quick Delivery

| Route                | Required Role                          | Purpose                                                                                                                            |
| -------------------- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `/delivery`          | `delivery_partner`                     | Mobile-first PWA: assigned forward deliveries & return pickups, route nav, call customer, OTP + photo POD, failed-delivery reasons |
| `/delivery/cod`      | `delivery_partner`                     | COD collected vs pending cash deposit reconciliation                                                                               |
| `/delivery/earnings` | `delivery_partner`                     | Trip payouts & incentives                                                                                                          |
| `/hub`               | `hub_staff`                            | Hub inward scan, sort by destination pincode, barcode batching, dispatch manifest, reverse QC inward                               |
| `/quick`             | Public (Feature Flag `quick_delivery`) | Dark-store hyperlocal storefront, radius check, separate quick cart, live store stock, ETA                                         |

---

## 7. API Route Handlers — `src/app/api/`

| Endpoint                              | Auth / Verification                                        | Purpose                                                                  |
| ------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------ |
| `GET /api/health`                     | Public (minimal status)                                    | Health probe checking Next.js + Postgres connectivity                    |
| `POST /api/webhooks/razorpay`         | Raw-body HMAC-SHA256 signature (`RAZORPAY_WEBHOOK_SECRET`) | Idempotent payment capture/failure/refund webhook -> `confirm_payment()` |
| `POST /api/webhooks/courier`          | Provider webhook token/HMAC                                | Updates shipment tracking milestones & triggers notifications            |
| `GET /api/invoices/[shipmentId]`      | Session + Buyer/Seller/Admin ownership                     | Streams or redirects to short-lived signed URL for GST invoice PDF       |
| `GET /api/seller/labels/[shipmentId]` | Session + Seller Ops/Owner                                 | Generates/fetches shipping label & manifest PDF                          |
| `POST /api/cron/*`                    | `CRON_SECRET` Bearer header                                | Scheduled fallback triggers (reconciliation, alerts, cleanup)            |
