---
trigger: model_decision
description: Database, Postgres, SQL migration, RLS, and Supabase rules for DesiCart. Load before creating or modifying migrations, tables, functions, triggers, or RLS policies.
---

# DesiCart Database Rules

1. **Migrations Only**: Never edit schema ad-hoc without a numbered SQL file in `supabase/migrations/`. Keep `supabase/migrations/` as the source of truth.
2. **Table Standards**: Every table has `id uuid primary key default gen_random_uuid()` (except 1:1 `profiles.id` / `seller_public_profiles.seller_id`), `created_at timestamptz not null default now()`, and `updated_at timestamptz` maintained by `private.set_updated_at()` (except immutable append-only event/ledger/audit tables).
3. **Money & Precision**: Store all money as `bigint` **paise** (₹1 = 100 paise) and rates/percentages as `integer` **bps** (18% = 1800). Never use `float`/`numeric` for currency amounts.
4. **RLS Everywhere**: Enable RLS on every table in `public` (and any exposed schema). Grant only needed operations. Always provide both `USING` and `WITH CHECK` on `UPDATE`/`INSERT`. Wrap `auth.uid()` as `(select auth.uid())`. Specify `TO authenticated` or `TO anon` instead of deprecated `auth.role()`.
5. **Private Helpers**: Put `SECURITY DEFINER` helpers (`has_role`, `is_seller_member`, `is_aal2`) in `private` schema with `SET search_path = ''`, explicit `auth.uid()` check, and `REVOKE EXECUTE ... FROM PUBLIC, anon, authenticated`.
6. **Views & Indexes**: Views must use `WITH (security_invoker = true)`. Index every foreign key and every column referenced in RLS policies.
7. **Post-Migration Checks**: Generate `src/types/database.ts`, run Supabase security & performance advisors (`get_advisors`), and write pgTAP tests in `supabase/tests/`.
