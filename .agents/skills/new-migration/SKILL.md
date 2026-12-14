---
name: new-migration
description: >-
  Procedure for authoring, testing, advising, and committing a new Supabase Postgres SQL migration in DesiCart.
  Use whenever changing database tables, columns, indexes, functions, triggers, RLS policies, or storage buckets.
---

# New Migration Procedure

1. Read [docs/DATABASE.md](../../docs/DATABASE.md) and `.agents/rules/database.md` before drafting SQL.
2. Create an ordered migration file in `supabase/migrations/` (e.g., `YYYYMMDDHHMMSS_<descriptive_name>.sql` or via `supabase migration new <name>`).
3. Ensure every new table has:
   - `id uuid primary key default gen_random_uuid()`, `created_at`, `updated_at` trigger (unless append-only).
   - Explicit FKs, `CHECK` constraints, and B-tree indexes on all FK and RLS predicate columns.
   - `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`, explicit `GRANT`s, and `USING` + `WITH CHECK` policies wrapping `(select auth.uid())`.
4. Apply to the target database cleanly (via local `supabase db reset` / `supabase migration up` and/or Supabase MCP `apply_migration` on dev project `octvwrprspfzpjprojnm`).
5. Run Supabase security and performance advisors via MCP `get_advisors` (and `supabase db advisors` if CLI installed) and resolve any warnings.
6. Regenerate TypeScript types into `src/types/database.ts` (via MCP `generate_typescript_types` or CLI).
7. Add/update pgTAP assertions in `supabase/tests/` and run them.
8. Update `docs/DATABASE.md` if schema changed, then commit with `feat(db): ...`.
