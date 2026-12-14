# DesiCart — Database Design & ER Diagram

Target Engine: **Supabase Postgres 17.12** (`octvwrprspfzpjprojnm`)
Extensions used: `pgcrypto`, `pg_trgm`, `pg_cron`, `pgmq`, `pg_net`, `pgtap` (dev/test), `postgis` or Haversine for Phase 11 dark-store radius.

---

## 1. Global Schema Standards

- Every table in `public` has:
  - `id uuid primary key default gen_random_uuid()` (except 1:1 `profiles.id` referencing `auth.users(id)` and `seller_public_profiles.seller_id`).
  - `created_at timestamptz not null default now()`
  - `updated_at timestamptz not null default now()` maintained by a shared `private.set_updated_at()` trigger (omitted on immutable append-only event/ledger/audit tables).
- Money columns are `bigint` **paise** (₹1 = 100 paise); tax/commission rates are `integer` **basis points** (`bps`, e.g., 18% = `1800`).
- All timestamps stored in **UTC**; formatted in `Asia/Kolkata` in the UI.
- Every foreign key column and every RLS policy predicate column has an explicit B-tree index.
- All views use `WITH (security_invoker = true)`.
- All helper functions (`has_role`, `is_seller_member`, `is_aal2`, `custom_access_token_hook`) live in the unexposed `private` schema with `SECURITY DEFINER`, `SET search_path = ''`, and `REVOKE EXECUTE ... FROM PUBLIC, anon, authenticated`.
- Row Level Security is enabled (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`) on **every** table in `public` (and exposed schemas), with explicit `GRANT`s and `USING` + `WITH CHECK` policies wrapping auth calls as `(select auth.uid())`.

---

## 2. Mermaid Entity-Relationship Diagrams

### 2.1 Core Identity, Sellers, Catalogue & Shopping

```mermaid
erDiagram
    AUTH_USERS ||--|| profiles : "creates via trigger"
    profiles ||--o{ user_roles : "holds"
    profiles ||--o{ addresses : "owns"
    profiles ||--o{ consents : "records"
    profiles ||--o{ data_requests : "submits"

    profiles ||--o{ sellers : "owns"
    commission_plans ||--o{ sellers : "governs"
    sellers ||--|| seller_public_profiles : "publishes"
    sellers ||--o{ seller_members : "employs"
    profiles ||--o{ seller_members : "belongs_to"
    sellers ||--o{ seller_documents : "submits"
    sellers ||--o{ seller_bank_accounts : "receives_to"
    sellers ||--o{ pickup_locations : "dispatches_from"

    categories ||--o{ categories : "parent_of"
    categories ||--o{ category_attributes : "defines"
    attributes ||--o{ category_attributes : "mapped_to"
    categories ||--o{ products : "categorizes"
    brands ||--o{ products : "brands"
    return_policies ||--o{ products : "applies_to"

    products ||--o{ product_variants : "has"
    products ||--o{ product_media : "displays"
    product_variants ||--o{ product_media : "optionally_displays"
    product_variants ||--o{ listings : "sold_as"
    sellers ||--o{ listings : "lists"

    listings ||--o{ inventory : "stocked_at"
    pickup_locations ||--o{ inventory : "holds"
    inventory ||--o{ inventory_movements : "logs"
    listings ||--o{ stock_reservations : "reserves"
    listings ||--o{ price_history : "tracks_30d_low"

    profiles ||--o| carts : "owns"
    carts ||--o{ cart_items : "contains"
    listings ||--o{ cart_items : "added_to"
    profiles ||--o{ saved_items : "saves"
    profiles ||--o{ wishlists : "owns"
    wishlists ||--o{ wishlist_items : "contains"
    profiles ||--o{ recently_viewed : "browses"
    profiles ||--o{ stock_alerts : "subscribes"
    profiles ||--o{ price_alerts : "subscribes"
```

### 2.2 Orders, Payments, Ledger, Settlements & Returns

```mermaid
erDiagram
    profiles ||--o{ orders : "places"
    orders ||--o{ shipments : "splits_into"
    sellers ||--o{ shipments : "fulfils"
    pickup_locations ||--o{ shipments : "ships_from"
    orders ||--o{ order_items : "contains"
    shipments ||--o{ order_items : "groups"
    listings ||--o{ order_items : "purchased_from"
    orders ||--o{ order_events : "audits"
    shipments ||--o{ invoices : "generates"
    orders ||--o{ credit_notes : "adjusts"
    orders ||--o{ stock_reservations : "holds"

    orders ||--o{ payments : "paid_by"
    payments ||--o{ payment_events : "receives_webhooks"
    orders ||--o{ refunds : "refunded_via"
    payments ||--o{ refunds : "sourced_from"

    order_items ||--o{ return_requests : "initiates"
    return_requests ||--o{ return_events : "tracks"
    return_requests ||--o| refunds : "triggers"

    sellers ||--o{ settlements : "receives"
    settlements ||--o{ settlement_items : "breaks_down"
    order_items ||--o{ settlement_items : "settled_in"
    settlements ||--o{ payouts : "disbursed_via"
    seller_bank_accounts ||--o{ payouts : "credited_to"
    shipments ||--o{ cod_collections : "collects_cash"

    orders ||--o{ ledger_entries : "records"
    settlements ||--o{ ledger_entries : "balances"
```

### 2.3 Offers, Loyalty, Trust & Operations

```mermaid
erDiagram
    coupons ||--o{ coupon_redemptions : "redeemed_in"
    orders ||--o{ coupon_redemptions : "uses"
    sale_events ||--o{ sale_event_listings : "features"
    listings ||--o{ sale_event_listings : "enrolled_in"
    profiles ||--o{ coin_ledger : "earns_spends"
    membership_plans ||--o{ memberships : "subscribed_as"
    profiles ||--o{ memberships : "holds"
    profiles ||--o{ referrals : "refers"
    profiles ||--o{ gift_cards : "owns"

    order_items ||--o| reviews : "verified_review"
    reviews ||--o{ review_media : "attaches"
    reviews ||--o{ review_votes : "helpful_votes"
    products ||--o{ questions : "asked_on"
    questions ||--o{ answers : "answered_by"
    profiles ||--o{ abuse_reports : "flags"
    sellers ||--o{ seller_ratings : "rated_by"

    delivery_partners ||--o{ delivery_assignments : "assigned"
    shipments ||--o{ delivery_assignments : "delivered_via"
    delivery_assignments ||--o{ delivery_location_pings : "streams_gps"
    hubs ||--o{ hub_scans : "scans"
    shipments ||--o{ hub_scans : "routed_through"

    profiles ||--o{ tickets : "opens"
    tickets ||--o{ ticket_messages : "discusses"
    profiles ||--o{ grievances : "escalates_nch"
    sellers ||--o{ ad_campaigns : "sponsors"
    ad_campaigns ||--o{ ad_events : "tracks_clicks"
    profiles ||--o{ notifications : "receives"
    profiles ||--o{ notification_preferences : "configures"
    profiles ||--o{ push_subscriptions : "registers"
```

---

## 3. Complete Table Inventory by Domain

### 3.1 Identity & Privacy (`auth` + `public`)

| Table           | Key Columns & Types                                                                                                                                                                                                                      | Constraints / Notes                                                               |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `profiles`      | `id uuid PK = auth.users.id`, `full_name text`, `phone text`, `avatar_path text`, `status text check (active, suspended, deleted)`, `locale text default 'en-IN'`                                                                        | Created by `auth.users` insert trigger. Phone unique when non-null.               |
| `user_roles`    | `id uuid PK`, `user_id uuid FK -> profiles`, `role app_role not null`, `granted_by uuid FK -> profiles`                                                                                                                                  | Unique `(user_id, role)`. Customer cannot insert/update/delete.                   |
| `addresses`     | `id uuid PK`, `user_id uuid FK -> profiles`, `name`, `phone`, `line1`, `line2`, `landmark`, `city`, `state_code char(2)`, `pincode char(6)`, `lat numeric(9,6)`, `lng numeric(9,6)`, `type text (home,work,other)`, `is_default boolean` | Check `pincode ~ '^[1-9][0-9]{5}$'`. Partial unique `(user_id) where is_default`. |
| `consents`      | `id uuid PK`, `user_id uuid FK -> profiles`, `purpose text`, `granted boolean`, `version text`, `at timestamptz`                                                                                                                         | DPDP consent trail (marketing, personalization, own-brand promo).                 |
| `data_requests` | `id uuid PK`, `user_id uuid FK -> profiles`, `type text (access,correction,deletion)`, `status text`, `notes text`, `resolved_at timestamptz`                                                                                            | Tracks DPDP requests; anonymization retains tax/invoice legal records.            |

### 3.2 Sellers

| Table                    | Key Columns & Types                                                                                                                                                                                                                                              | Constraints / Notes                                                           |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `commission_plans`       | `id uuid PK`, `name text`, `default_rate_bps integer`, `is_active boolean`                                                                                                                                                                                       | Referenced by `sellers`.                                                      |
| `sellers`                | `id uuid PK`, `owner_id uuid FK -> profiles`, `legal_name`, `display_name`, `slug unique`, `gstin`, `msme_no`, `pan_masked`, `status text (draft,pending,active,suspended)`, `kyc_status text (draft,submitted,verified,rejected)`, `commission_plan_id uuid FK` | Column grants / RPC protect `status`, `kyc_status`, `commission_plan_id`.     |
| `seller_public_profiles` | `seller_id uuid PK FK -> sellers`, `display_name`, `slug unique`, `gstin`, `msme_no`, `support_website`, `support_email`, `rating_avg numeric(3,2)`, `rating_count integer`                                                                                      | Publicly readable for India e-commerce compliance.                            |
| `seller_members`         | `id uuid PK`, `seller_id uuid FK -> sellers`, `user_id uuid FK -> profiles`, `role text check (seller_owner,seller_ops,seller_catalog)`, `status text`                                                                                                           | Unique `(seller_id, user_id)`.                                                |
| `seller_documents`       | `id uuid PK`, `seller_id uuid FK`, `doc_type text (gstin,pan,cancelled_cheque,msme,brand_auth)`, `storage_path text`, `status text`, `rejection_reason text`, `reviewed_by uuid`                                                                                 | Private storage path in `seller-documents`.                                   |
| `seller_bank_accounts`   | `id uuid PK`, `seller_id uuid FK`, `account_holder`, `account_no_masked`, `ifsc`, `provider_account_id`, `is_primary boolean`, `verified_at timestamptz`                                                                                                         | Owner + `admin_finance` + `super_admin` only. `getUser()` required to mutate. |
| `pickup_locations`       | `id uuid PK`, `seller_id uuid FK`, `label`, `contact_name`, `phone`, `line1`, `line2`, `city`, `state_code char(2)`, `pincode char(6)`, `lat`, `lng`, `is_default boolean`, `is_active boolean`                                                                  | Used for GST intra/inter-state calculation & courier pickup.                  |

### 3.3 Catalogue & Inventory

| Table                 | Key Columns & Types                                                                                                                                                                                                                                                                                                                                                                | Constraints / Notes                                                                |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `categories`          | `id uuid PK`, `parent_id uuid FK -> categories`, `name`, `slug unique`, `path ltree/text`, `image_path`, `sort integer`, `is_active boolean`                                                                                                                                                                                                                                       | Hierarchical category tree.                                                        |
| `attributes`          | `id uuid PK`, `code unique`, `name`, `data_type text (text,number,boolean,enum)`, `options jsonb`, `is_filterable boolean`                                                                                                                                                                                                                                                         | E.g., Size, Color, RAM, Fabric.                                                    |
| `category_attributes` | `id uuid PK`, `category_id uuid FK`, `attribute_id uuid FK`, `is_required boolean`, `is_variant_axis boolean`, `sort integer`                                                                                                                                                                                                                                                      | Unique `(category_id, attribute_id)`.                                              |
| `brands`              | `id uuid PK`, `name`, `slug unique`, `logo_path`, `is_verified boolean`, `is_active boolean`                                                                                                                                                                                                                                                                                       | Brand directory.                                                                   |
| `return_policies`     | `id uuid PK`, `name`, `window_days integer check (>=0)`, `is_returnable boolean`, `is_replaceable boolean`, `conditions text`                                                                                                                                                                                                                                                      | Default 7/10-day or non-returnable policy.                                         |
| `products`            | `id uuid PK`, `category_id uuid FK`, `brand_id uuid FK`, `title`, `slug unique`, `description`, `highlights jsonb`, `specs jsonb`, `country_of_origin char(2)`, `importer_details text`, `warranty text`, `return_policy_id uuid FK`, `status text (draft,pending_review,approved,rejected,archived)`, `rating_avg numeric(3,2)`, `rating_count integer`, `search_vector tsvector` | GIN index on `search_vector` + `pg_trgm` GIN index on `title`.                     |
| `product_variants`    | `id uuid PK`, `product_id uuid FK`, `options jsonb`, `barcode text`, `is_active boolean`                                                                                                                                                                                                                                                                                           | E.g., `{"color":"Indigo","size":"M"}`.                                             |
| `product_media`       | `id uuid PK`, `product_id uuid FK`, `variant_id uuid FK null`, `path text`, `type text (image,video)`, `alt text`, `sort integer`                                                                                                                                                                                                                                                  | Stored in `product-media` bucket.                                                  |
| `listings`            | `id uuid PK`, `seller_id uuid FK`, `variant_id uuid FK`, `sku text`, `mrp_paise bigint check (>0)`, `price_paise bigint check (>0 and <= mrp_paise)`, `gst_rate_bps integer check (gst_rate_bps in (0,500,1200,1800,2800))`, `hsn text`, `status text (draft,pending_review,active,paused,rejected)`, `best_before date null`, `dispatch_days integer check (>=0)`                 | Unique `(seller_id, variant_id)`.                                                  |
| `inventory`           | `id uuid PK`, `listing_id uuid FK`, `location_id uuid FK -> pickup_locations`, `on_hand integer check (>=0)`, `reserved integer check (>=0)`, `low_stock_at integer default 5`                                                                                                                                                                                                     | Check `reserved <= on_hand`. Unique `(listing_id, location_id)`.                   |
| `inventory_movements` | `id uuid PK`, `inventory_id uuid FK`, `delta_on_hand integer`, `delta_reserved integer`, `reason text`, `ref_type text`, `ref_id uuid`, `actor_id uuid`                                                                                                                                                                                                                            | Append-only audit trail of stock changes.                                          |
| `stock_reservations`  | `id uuid PK`, `order_id uuid FK`, `listing_id uuid FK`, `location_id uuid FK`, `qty integer check (>0)`, `expires_at timestamptz`, `status text (active,committed,released,expired)`                                                                                                                                                                                               | Released by `pg_cron` every minute.                                                |
| `price_history`       | `id uuid PK`, `listing_id uuid FK`, `price_paise bigint`, `mrp_paise bigint`, `effective_from timestamptz`, `effective_to timestamptz null`                                                                                                                                                                                                                                        | Indexed on `(listing_id, effective_from desc)` for 30-day lowest price compliance. |

### 3.4 Shopping

| Table             | Key Columns & Types                                                                                                                | Notes                                                                                             |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `carts`           | `id uuid PK`, `user_id uuid unique FK -> profiles`                                                                                 | One persistent server cart per authenticated user; guest cart lives in Zustand & merges on login. |
| `cart_items`      | `id uuid PK`, `cart_id uuid FK`, `listing_id uuid FK`, `qty integer check (>0 and <= 20)`                                          | Unique `(cart_id, listing_id)`.                                                                   |
| `saved_items`     | `id uuid PK`, `user_id uuid FK`, `listing_id uuid FK`                                                                              | Save for later from cart.                                                                         |
| `wishlists`       | `id uuid PK`, `user_id uuid FK`, `name text`, `is_default boolean`                                                                 | Supports multiple named lists.                                                                    |
| `wishlist_items`  | `id uuid PK`, `wishlist_id uuid FK`, `listing_id uuid FK`                                                                          | Unique `(wishlist_id, listing_id)`.                                                               |
| `recently_viewed` | `id uuid PK`, `user_id uuid FK`, `product_id uuid FK`, `viewed_at timestamptz`                                                     | Unique `(user_id, product_id)`.                                                                   |
| `stock_alerts`    | `id uuid PK`, `user_id uuid FK`, `listing_id uuid FK`, `is_active boolean`, `notified_at timestamptz`                              | Back-in-stock alerts.                                                                             |
| `price_alerts`    | `id uuid PK`, `user_id uuid FK`, `listing_id uuid FK`, `target_price_paise bigint`, `is_active boolean`, `notified_at timestamptz` | Price-drop alerts.                                                                                |

### 3.5 Orders, State Machines & Fulfilment

| Table                    | Key Columns & Types                                                                                                                                                                                                                                                                                                                                                                                                                               | Notes                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `order_item_transitions` | `from_status text`, `to_status text`, `allowed_roles app_role[]`, `requires_reason boolean`                                                                                                                                                                                                                                                                                                                                                       | Reference state machine table (PK `(from_status, to_status)`).                       |
| `orders`                 | `id uuid PK`, `order_no text unique`, `user_id uuid FK`, `address_snapshot jsonb`, `status text`, `mrp_total_paise bigint`, `seller_discount_paise bigint`, `coupon_discount_paise bigint`, `coin_discount_paise bigint`, `delivery_fee_paise bigint`, `tax_total_paise bigint`, `grand_total_paise bigint`, `payment_method text (upi,card,netbanking,cod)`, `idempotency_key text unique`, `placed_at timestamptz`                              | `idempotency_key` unique per `(user_id, idempotency_key)` prevents duplicate orders. |
| `shipments`              | `id uuid PK`, `order_id uuid FK`, `seller_id uuid FK`, `pickup_location_id uuid FK`, `courier text`, `awb text`, `label_path text`, `manifest_id text`, `status text`, `promised_at timestamptz`, `delivered_at timestamptz`, `delivery_otp_hash text`                                                                                                                                                                                            | One shipment per seller per order (or split if multi-location).                      |
| `order_items`            | `id uuid PK`, `order_id uuid FK`, `shipment_id uuid FK`, `listing_id uuid FK`, `seller_id uuid FK`, `snapshot jsonb`, `qty integer`, `mrp_paise bigint`, `unit_price_paise bigint`, `seller_discount_paise bigint`, `coupon_discount_paise bigint`, `coin_discount_paise bigint`, `taxable_paise bigint`, `cgst_paise bigint`, `sgst_paise bigint`, `igst_paise bigint`, `total_paise bigint`, `status text`, `return_window_ends_at timestamptz` | Exact line-level tax & proportional discount snapshot for partial refunds.           |
| `order_events`           | `id uuid PK`, `order_id uuid FK`, `shipment_id uuid FK null`, `order_item_id uuid FK null`, `from_status text`, `to_status text`, `actor_id uuid`, `actor_role text`, `reason text`, `metadata jsonb`, `created_at timestamptz`                                                                                                                                                                                                                   | Append-only; no UPDATE/DELETE.                                                       |
| `invoices`               | `id uuid PK`, `order_id uuid FK`, `shipment_id uuid FK unique`, `invoice_no text unique`, `storage_path text`, `issued_at timestamptz`                                                                                                                                                                                                                                                                                                            | Server-generated GST invoice PDF stored in `invoices` bucket.                        |
| `credit_notes`           | `id uuid PK`, `order_id uuid FK`, `invoice_id uuid FK`, `refund_id uuid FK`, `credit_note_no text unique`, `amount_paise bigint`, `storage_path text`                                                                                                                                                                                                                                                                                             | Issued on post-invoice returns/refunds.                                              |

### 3.6 Money, Ledger & Settlements

| Table              | Key Columns & Types                                                                                                                                                                                                                                                                                               | Notes                                                                                                                                                                           |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `payments`         | `id uuid PK`, `order_id uuid FK`, `provider text (razorpay,mock,cod)`, `provider_order_id text`, `provider_payment_id text`, `amount_paise bigint`, `status text (created,authorized,captured,failed,refunded)`                                                                                                   | Verified only server-side.                                                                                                                                                      |
| `payment_events`   | `id uuid PK`, `provider text`, `provider_event_id text unique`, `event_type text`, `payload jsonb`, `processed_at timestamptz`                                                                                                                                                                                    | Webhook replay & out-of-order protection.                                                                                                                                       |
| `refunds`          | `id uuid PK`, `order_id uuid FK`, `order_item_id uuid FK null`, `payment_id uuid FK`, `return_request_id uuid null`, `provider_refund_id text`, `amount_paise bigint`, `reason text`, `status text (pending,processed,failed)`, `initiated_by uuid`                                                               | Enforces sum of refunds <= captured amount.                                                                                                                                     |
| `commission_rules` | `id uuid PK`, `plan_id uuid FK`, `category_id uuid FK null`, `rate_bps integer`, `fixed_fee_paise bigint`, `tcs_rate_bps integer`, `fee_gst_bps integer`                                                                                                                                                          | Configurable rates; never hard-coded.                                                                                                                                           |
| `ledger_entries`   | `id uuid PK`, `tx_group_id uuid not null`, `account_code text not null`, `entity_type text`, `entity_id uuid`, `debit_paise bigint check (>=0)`, `credit_paise bigint check (>=0)`, `order_id uuid null`, `settlement_id uuid null`, `memo text`, `created_at timestamptz`                                        | Append-only double-entry ledger; constraint check `(debit_paise > 0) <> (credit_paise > 0)`; deferred constraint trigger verifies `SUM(debit) = SUM(credit)` per `tx_group_id`. |
| `settlements`      | `id uuid PK`, `seller_id uuid FK`, `period_start timestamptz`, `period_end timestamptz`, `gross_paise bigint`, `commission_paise bigint`, `fees_paise bigint`, `fee_gst_paise bigint`, `tcs_paise bigint`, `return_deduction_paise bigint`, `net_payout_paise bigint`, `status text (draft,approved,paid,failed)` | Generated by `generate_settlement()`.                                                                                                                                           |
| `settlement_items` | `id uuid PK`, `settlement_id uuid FK`, `order_item_id uuid FK unique`, `type text (sale,return_clawback)`, `gross_paise bigint`, `deductions_paise bigint`, `net_paise bigint`                                                                                                                                    | Prevents settling the same `order_item` twice.                                                                                                                                  |
| `payouts`          | `id uuid PK`, `settlement_id uuid FK`, `seller_id uuid FK`, `bank_account_id uuid FK`, `provider_transfer_id text`, `amount_paise bigint`, `status text`, `paid_at timestamptz`                                                                                                                                   | Tracks UTR / Razorpay Route transfer.                                                                                                                                           |
| `cod_collections`  | `id uuid PK`, `shipment_id uuid FK unique`, `delivery_partner_id uuid FK`, `expected_paise bigint`, `collected_paise bigint`, `status text (pending,collected,deposited,reconciled)`, `deposited_at timestamptz`                                                                                                  | Reconciles cash on delivery.                                                                                                                                                    |

### 3.7 Returns, Offers & Loyalty, Trust & Operations

- **Returns**: `return_requests`, `return_events`, `return_transitions`
- **Offers & Loyalty**: `coupons`, `coupon_redemptions`, `bank_offers`, `sale_events`, `sale_event_listings`, `coin_ledger`, `membership_plans`, `memberships`, `referrals`, `gift_cards`
- **Trust & Engagement**: `reviews` (unique `order_item_id` enforcing verified purchase), `review_media`, `review_votes`, `questions`, `answers`, `abuse_reports`, `seller_ratings`
- **Operations & Compliance**: `serviceable_pincodes`, `shipping_rates`, `delivery_partners`, `delivery_assignments`, `delivery_location_pings`, `hubs`, `hub_scans`, `tickets`, `ticket_messages`, `grievances` (with SLA deadlines + NCH reference), `notification_templates`, `notifications`, `notification_preferences`, `push_subscriptions`, `banners`, `home_sections`, `cms_pages`, `ad_campaigns`, `ad_events`, `search_logs`, `platform_settings` (ranking factors, dark-pattern self-audit record), `feature_flags`, `audit_logs` (append-only), `dark_stores` + `dark_store_inventory` (Phase 11).

---

## 4. Transactional Postgres Functions & Concurrency

All critical business state transitions run atomically in Postgres RPCs:

1. `quote_cart(p_cart_id uuid, p_pincode text, p_coupon_code text, p_use_coins boolean)` -> returns authoritative JSONB breakup (line MRP, seller discount, coupon discount, coin discount, delivery fee, CGST/SGST/IGST, grand total, serviceability & ETA).
2. `place_order(p_address_id uuid, p_payment_method text, p_coupon_code text, p_use_coins boolean, p_idempotency_key text)`:
   - Checks idempotency key first (returns existing order if already created).
   - Locks `inventory` rows **sorted by `listing_id ASC`** (`FOR UPDATE`) to prevent deadlocks under concurrent contention.
   - Verifies `on_hand - reserved >= qty`, pincode serviceability, and listing active status.
   - Increments `inventory.reserved`, writes `inventory_movements` and `stock_reservations` (15-min TTL), snapshots address/prices/taxes, creates `orders`, `shipments` (grouped by `seller_id`), `order_items`, `order_events`, and clears ordered items from `cart_items`.
   - For COD: transitions directly to `placed` and enqueues notification; for online payment: `pending_payment` until `confirm_payment()`.
3. `confirm_payment(p_provider text, p_provider_order_id text, p_provider_payment_id text, p_provider_event_id text, p_amount_paise bigint, p_payload jsonb)` -> `service_role` only. Inserts `payment_events` (idempotent on `provider_event_id`), checks reservation status: if expired, attempts atomic re-reservation; if out of stock, marks payment for automatic refund! Otherwise commits reservation (`on_hand -= qty`, `reserved -= qty`), transitions items `pending_payment -> placed`, writes balanced `ledger_entries`.
4. `release_expired_reservations()` -> runs via `pg_cron` every minute (`* * * * *`), locks expired `stock_reservations`, decrements `inventory.reserved`, transitions unpaid orders past TTL to `payment_failed`.
5. `cancel_order_item(p_order_item_id uuid, p_reason text)` -> validates allowed transition + role/ownership, releases stock, triggers refund if prepaid.
6. `advance_shipment_status(...)` -> validates `order_item_transitions`, verifies delivery OTP hash on `delivered`, records `order_events`.
7. `request_return(...)`, `complete_return_qc(...)`, `create_refund(...)`, `generate_settlement(...)`, `redeem_coins(...)`, `apply_coupon(...)`.

---

## 5. RLS & pgTAP Verification Strategy

Every migration touching tables or RLS is paired with pgTAP assertions in `supabase/tests/`:

- Customer A cannot `SELECT`/`INSERT`/`UPDATE`/`DELETE` Customer B's `profiles`, `addresses`, `carts`, `orders`, `wishlists`, `tickets`, `grievances`.
- Seller A cannot read or mutate Seller B's `listings`, `inventory`, `seller_documents`, `seller_bank_accounts`, `settlements`, or another seller's `shipments`.
- `anon` cannot write to any operational table (`products`, `orders`, `reviews`, `audit_logs`, etc.).
- No user can insert into `user_roles` or update protected columns (`sellers.status`, `sellers.kyc_status`, `listings.status`, `reviews.status`).
- Concurrency test: 50 parallel `place_order` calls on `on_hand = 1` produce **1** `orders` row and **49** `OUT_OF_STOCK` errors; duplicate `idempotency_key` returns the same single order.
