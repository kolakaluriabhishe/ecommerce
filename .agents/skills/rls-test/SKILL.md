---
name: rls-test
description: >-
  Procedure for verifying Row Level Security policies, column protections, role isolation, and transactional RPC concurrency via pgTAP and SQL checks.
  Use after any RLS, role, or transactional Postgres function change.
---

# RLS & Concurrency Test Procedure

1. Review `.agents/rules/database.md` and the Permission Matrix in [docs/ARCHITECTURE.md](../../docs/ARCHITECTURE.md).
2. Add or update pgTAP test files in `supabase/tests/` covering:
   - Anonymous (`anon`) read access limited strictly to published/public data; all writes denied.
   - Customer A cannot read or mutate Customer B's `profiles`, `addresses`, `carts`, `orders`, `wishlists`, `tickets`, `grievances`.
   - Seller A cannot read or mutate Seller B's `listings`, `inventory`, `seller_documents`, `seller_bank_accounts`, `settlements`, or `shipments`.
   - Customer/Seller cannot insert into `user_roles` or update protected columns (`sellers.status`, `sellers.kyc_status`, `listings.status`, `reviews.status`).
   - Admin access requires `aal2` + matching admin role.
   - Transactional RPCs (`place_order`, `confirm_payment`, `cancel_order_item`) enforce state transitions and concurrency guarantees.
3. Execute pgTAP tests (against local `supabase test db` or via `execute_sql` transaction rollback test harness on `octvwrprspfzpjprojnm` when testing remotely without modifying persisted state).
4. Run MCP `get_advisors` (`security` and `performance`) and fix every finding.
