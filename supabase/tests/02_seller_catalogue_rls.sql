-- pgTAP RLS & Column Protection tests for Phase 3 Sellers & Catalogue
BEGIN;
SELECT plan(6);

-- 1. RLS enabled on sellers, listings, inventory, price_history
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE relname = 'sellers' AND relnamespace = 'public'::regnamespace), 'sellers RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE relname = 'listings' AND relnamespace = 'public'::regnamespace), 'listings RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE relname = 'seller_bank_accounts' AND relnamespace = 'public'::regnamespace), 'seller_bank_accounts RLS enabled');

-- 2. Create Seller A and Seller B
INSERT INTO auth.users (id, email) VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'seller_a@test.desicart.in'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'seller_b@test.desicart.in')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.sellers (id, owner_id, legal_name, display_name, slug, gstin)
VALUES
  ('aaaa0000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Alpha Co', 'Alpha Store', 'alpha-store', '29ABCDE1234F1Z5'),
  ('bbbb0000-0000-0000-0000-000000000002', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Beta Co', 'Beta Store', 'beta-store', '27ABCDE1234F1Z9');

INSERT INTO public.seller_bank_accounts (seller_id, account_holder, account_no_masked, ifsc)
VALUES ('bbbb0000-0000-0000-0000-000000000002', 'Beta Co', 'XXXX9999', 'SBIN0001234');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated","aal":"aal1"}', true);

-- Seller A cannot read Seller B bank account
SELECT is(
  (SELECT count(*)::int FROM public.seller_bank_accounts WHERE seller_id = 'bbbb0000-0000-0000-0000-000000000002'),
  0,
  'Seller A cannot read Seller B bank account'
);

-- Seller A cannot self-verify KYC or activate status via UPDATE
SELECT throws_ok(
  $$ UPDATE public.sellers SET kyc_status = 'verified', status = 'active' WHERE id = 'aaaa0000-0000-0000-0000-000000000001' $$,
  '42501',
  NULL,
  'Seller cannot self-approve kyc_status or status'
);

-- Admin without aal2 cannot execute admin_review_seller
SELECT throws_ok(
  $$ SELECT public.admin_review_seller('aaaa0000-0000-0000-0000-000000000001', 'verified', 'active', 'test') $$,
  '42501',
  NULL,
  'Non-aal2 cannot call admin_review_seller'
);

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
