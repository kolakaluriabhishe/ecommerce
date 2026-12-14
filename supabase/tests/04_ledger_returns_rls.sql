-- pgTAP tests for Phase 8 Double-Entry Ledger Balance & Return Window Enforcement
BEGIN;
SELECT plan(4);

SELECT ok((SELECT relrowsecurity FROM pg_class WHERE relname = 'ledger_entries' AND relnamespace = 'public'::regnamespace), 'ledger_entries RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE relname = 'settlements' AND relnamespace = 'public'::regnamespace), 'settlements RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE relname = 'return_requests' AND relnamespace = 'public'::regnamespace), 'return_requests RLS enabled');

-- Verify unbalanced double-entry ledger transaction fails at commit/constraint check
SELECT throws_ok(
  $$
    INSERT INTO public.ledger_entries (tx_group_id, account_code, entity_type, debit_paise, credit_paise, memo)
    VALUES ('99999999-9999-4999-8999-999999999999', 'ESCROW_LIABILITY', 'test', 5000, 0, 'unbalanced');
    SET CONSTRAINTS public.enforce_ledger_balance IMMEDIATE;
  $$,
  NULL,
  NULL,
  'Unbalanced ledger transaction group is rejected'
);

SELECT * FROM finish();
ROLLBACK;
