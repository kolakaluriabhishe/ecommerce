-- pgTAP tests for Phase 6 Order Idempotency, Stock Locking & RLS
BEGIN;
SELECT plan(5);

SELECT ok((SELECT relrowsecurity FROM pg_class WHERE relname = 'orders' AND relnamespace = 'public'::regnamespace), 'orders RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE relname = 'payments' AND relnamespace = 'public'::regnamespace), 'payments RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE relname = 'stock_reservations' AND relnamespace = 'public'::regnamespace), 'stock_reservations RLS enabled');

-- Verify confirm_payment cannot be executed by authenticated role
SET LOCAL ROLE authenticated;
SELECT throws_ok(
  $$ SELECT public.confirm_payment('mock', 'ord_1', 'pay_1', 'evt_1', 1000, '{}'::jsonb) $$,
  '42501',
  NULL,
  'authenticated users cannot call confirm_payment directly'
);

-- Verify customer cannot insert directly into orders table (must use place_order RPC)
SELECT throws_ok(
  $$ INSERT INTO public.orders (order_no, user_id, address_snapshot, status, mrp_total_paise, grand_total_paise, payment_method, idempotency_key)
     VALUES ('FAKE-1', gen_random_uuid(), '{}'::jsonb, 'placed', 100, 1, 'upi', 'fake-key') $$,
  '42501',
  NULL,
  'Customer cannot bypass place_order() to insert fake orders/prices'
);

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
