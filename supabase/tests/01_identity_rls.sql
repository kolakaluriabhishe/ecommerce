-- pgTAP RLS & Authorization verification for Phase 2 Identity tables
BEGIN;
SELECT plan(10);

-- 1. Verify RLS is enabled on all Phase 2 tables
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE relname = 'profiles' AND relnamespace = 'public'::regnamespace), 'profiles has RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE relname = 'user_roles' AND relnamespace = 'public'::regnamespace), 'user_roles has RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE relname = 'addresses' AND relnamespace = 'public'::regnamespace), 'addresses has RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE relname = 'consents' AND relnamespace = 'public'::regnamespace), 'consents has RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE relname = 'data_requests' AND relnamespace = 'public'::regnamespace), 'data_requests has RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE relname = 'audit_logs' AND relnamespace = 'public'::regnamespace), 'audit_logs has RLS enabled');

-- 2. Verify anon cannot insert into profiles or user_roles or audit_logs
SET LOCAL ROLE anon;
SELECT throws_ok(
  $$ INSERT INTO public.user_roles (user_id, role) VALUES (gen_random_uuid(), 'super_admin') $$,
  '42501',
  NULL,
  'anon cannot insert user_roles'
);
SELECT throws_ok(
  $$ INSERT INTO public.audit_logs (action, entity_type) VALUES ('hack', 'system') $$,
  '42501',
  NULL,
  'anon cannot insert audit_logs'
);
RESET ROLE;

-- 3. Verify authenticated customer A cannot read customer B addresses or self-promote in user_roles
INSERT INTO auth.users (id, email) VALUES
  ('11111111-1111-1111-1111-111111111111', 'cust_a@test.desicart.in'),
  ('22222222-2222-2222-2222-222222222222', 'cust_b@test.desicart.in')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.addresses (user_id, name, phone, line1, city, state_code, pincode, is_default)
VALUES ('22222222-2222-2222-2222-222222222222', 'Customer B', '9876543210', 'MG Road 12', 'Bengaluru', 'KA', '560001', true);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","aal":"aal1"}', true);

SELECT is(
  (SELECT count(*)::int FROM public.addresses WHERE user_id = '22222222-2222-2222-2222-222222222222'),
  0,
  'Customer A cannot read Customer B addresses'
);

SELECT throws_ok(
  $$ INSERT INTO public.user_roles (user_id, role) VALUES ('11111111-1111-1111-1111-111111111111', 'super_admin') $$,
  '42501',
  NULL,
  'Authenticated customer cannot self-promote in user_roles'
);

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
