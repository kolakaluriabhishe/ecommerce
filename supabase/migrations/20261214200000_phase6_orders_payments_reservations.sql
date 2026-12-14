-- Phase 6: Orders, Shipments, Order Items, State Machine, Stock Reservations, Payments, Invoices & Concurrency RPCs

-- 1. Order Item State Machine Transitions
CREATE TABLE public.order_item_transitions (
  from_status text NOT NULL,
  to_status text NOT NULL,
  allowed_roles public.app_role[] NOT NULL,
  requires_reason boolean NOT NULL DEFAULT false,
  PRIMARY KEY (from_status, to_status)
);

INSERT INTO public.order_item_transitions (from_status, to_status, allowed_roles, requires_reason) VALUES
  ('pending_payment', 'placed', ARRAY['super_admin']::public.app_role[], false),
  ('pending_payment', 'payment_failed', ARRAY['super_admin']::public.app_role[], false),
  ('pending_payment', 'cancelled', ARRAY['customer','super_admin']::public.app_role[], true),
  ('payment_failed', 'placed', ARRAY['super_admin']::public.app_role[], false),
  ('placed', 'confirmed', ARRAY['seller_owner','seller_ops','super_admin']::public.app_role[], false),
  ('placed', 'cancelled', ARRAY['customer','seller_owner','seller_ops','super_admin','admin_support']::public.app_role[], true),
  ('confirmed', 'packed', ARRAY['seller_owner','seller_ops','super_admin']::public.app_role[], false),
  ('confirmed', 'cancelled', ARRAY['customer','seller_owner','seller_ops','super_admin','admin_support']::public.app_role[], true),
  ('packed', 'shipped', ARRAY['seller_owner','seller_ops','hub_staff','super_admin']::public.app_role[], false),
  ('shipped', 'out_for_delivery', ARRAY['delivery_partner','hub_staff','super_admin']::public.app_role[], false),
  ('out_for_delivery', 'delivered', ARRAY['delivery_partner','super_admin']::public.app_role[], false),
  ('out_for_delivery', 'delivery_failed', ARRAY['delivery_partner','super_admin']::public.app_role[], true),
  ('delivery_failed', 'out_for_delivery', ARRAY['delivery_partner','hub_staff','super_admin']::public.app_role[], false),
  ('delivery_failed', 'rto', ARRAY['hub_staff','super_admin']::public.app_role[], true),
  ('delivered', 'return_requested', ARRAY['customer','admin_support','super_admin']::public.app_role[], true),
  ('return_requested', 'pickup_scheduled', ARRAY['seller_owner','seller_ops','admin_support','super_admin']::public.app_role[], false),
  ('pickup_scheduled', 'picked_up', ARRAY['delivery_partner','super_admin']::public.app_role[], false),
  ('picked_up', 'qc_passed', ARRAY['hub_staff','seller_owner','seller_ops','admin_support','super_admin']::public.app_role[], false),
  ('picked_up', 'qc_failed', ARRAY['hub_staff','seller_owner','seller_ops','admin_support','super_admin']::public.app_role[], true),
  ('qc_passed', 'refunded', ARRAY['admin_finance','super_admin']::public.app_role[], false),
  ('qc_passed', 'replaced', ARRAY['seller_owner','seller_ops','admin_support','super_admin']::public.app_role[], false)
ON CONFLICT (from_status, to_status) DO NOTHING;

-- 2. Orders
CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_no text NOT NULL UNIQUE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  address_snapshot jsonb NOT NULL,
  status text NOT NULL CHECK (status IN ('pending_payment','placed','payment_failed','cancelled','completed')),
  mrp_total_paise bigint NOT NULL CHECK (mrp_total_paise >= 0),
  seller_discount_paise bigint NOT NULL DEFAULT 0 CHECK (seller_discount_paise >= 0),
  coupon_discount_paise bigint NOT NULL DEFAULT 0 CHECK (coupon_discount_paise >= 0),
  coin_discount_paise bigint NOT NULL DEFAULT 0 CHECK (coin_discount_paise >= 0),
  delivery_fee_paise bigint NOT NULL DEFAULT 0 CHECK (delivery_fee_paise >= 0),
  tax_total_paise bigint NOT NULL DEFAULT 0 CHECK (tax_total_paise >= 0),
  grand_total_paise bigint NOT NULL CHECK (grand_total_paise >= 0),
  payment_method text NOT NULL CHECK (payment_method IN ('upi','card','netbanking','cod')),
  coupon_code text,
  idempotency_key text NOT NULL,
  placed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT orders_user_idempotency_unique UNIQUE (user_id, idempotency_key)
);

CREATE INDEX orders_user_id_idx ON public.orders (user_id, created_at DESC);
CREATE INDEX orders_status_idx ON public.orders (status);

CREATE TRIGGER set_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- 3. Shipments
CREATE TABLE public.shipments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES public.sellers(id) ON DELETE RESTRICT,
  pickup_location_id uuid REFERENCES public.pickup_locations(id) ON DELETE RESTRICT,
  courier text,
  awb text,
  label_path text,
  manifest_id text,
  status text NOT NULL DEFAULT 'pending_payment' CHECK (status IN ('pending_payment','placed','confirmed','packed','shipped','out_for_delivery','delivered','delivery_failed','rto','cancelled','payment_failed')),
  promised_at timestamptz,
  delivered_at timestamptz,
  delivery_otp_hash text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX shipments_order_id_idx ON public.shipments (order_id);
CREATE INDEX shipments_seller_id_idx ON public.shipments (seller_id, status);
CREATE INDEX shipments_pickup_loc_idx ON public.shipments (pickup_location_id);

CREATE TRIGGER set_shipments_updated_at
  BEFORE UPDATE ON public.shipments
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- 4. Order Items
CREATE TABLE public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  shipment_id uuid NOT NULL REFERENCES public.shipments(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE RESTRICT,
  seller_id uuid NOT NULL REFERENCES public.sellers(id) ON DELETE RESTRICT,
  snapshot jsonb NOT NULL,
  qty integer NOT NULL CHECK (qty > 0),
  mrp_paise bigint NOT NULL CHECK (mrp_paise > 0),
  unit_price_paise bigint NOT NULL CHECK (unit_price_paise > 0),
  seller_discount_paise bigint NOT NULL DEFAULT 0,
  coupon_discount_paise bigint NOT NULL DEFAULT 0,
  coin_discount_paise bigint NOT NULL DEFAULT 0,
  taxable_paise bigint NOT NULL DEFAULT 0,
  cgst_paise bigint NOT NULL DEFAULT 0,
  sgst_paise bigint NOT NULL DEFAULT 0,
  igst_paise bigint NOT NULL DEFAULT 0,
  total_paise bigint NOT NULL CHECK (total_paise >= 0),
  status text NOT NULL DEFAULT 'pending_payment',
  return_window_ends_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX order_items_order_id_idx ON public.order_items (order_id);
CREATE INDEX order_items_shipment_id_idx ON public.order_items (shipment_id);
CREATE INDEX order_items_listing_id_idx ON public.order_items (listing_id);
CREATE INDEX order_items_seller_id_idx ON public.order_items (seller_id);

CREATE TRIGGER set_order_items_updated_at
  BEFORE UPDATE ON public.order_items
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- 5. Order Events (Append-only)
CREATE TABLE public.order_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  shipment_id uuid REFERENCES public.shipments(id) ON DELETE CASCADE,
  order_item_id uuid REFERENCES public.order_items(id) ON DELETE CASCADE,
  from_status text,
  to_status text NOT NULL,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role text,
  reason text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX order_events_order_id_idx ON public.order_events (order_id, created_at ASC);
CREATE INDEX order_events_shipment_id_idx ON public.order_events (shipment_id);
CREATE INDEX order_events_item_id_idx ON public.order_events (order_item_id);

-- 6. Stock Reservations
CREATE TABLE public.stock_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE RESTRICT,
  inventory_id uuid NOT NULL REFERENCES public.inventory(id) ON DELETE RESTRICT,
  qty integer NOT NULL CHECK (qty > 0),
  expires_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','committed','released','expired')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX stock_reservations_order_id_idx ON public.stock_reservations (order_id);
CREATE INDEX stock_reservations_active_exp_idx ON public.stock_reservations (expires_at) WHERE status = 'active';
CREATE INDEX stock_reservations_inventory_id_idx ON public.stock_reservations (inventory_id);

CREATE TRIGGER set_stock_reservations_updated_at
  BEFORE UPDATE ON public.stock_reservations
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- 7. Payments & Payment Events
CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  provider text NOT NULL CHECK (provider IN ('razorpay','mock','cod')),
  provider_order_id text,
  provider_payment_id text,
  amount_paise bigint NOT NULL CHECK (amount_paise >= 0),
  status text NOT NULL DEFAULT 'created' CHECK (status IN ('created','authorized','captured','failed','refunded','refund_required')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX payments_order_id_idx ON public.payments (order_id);
CREATE INDEX payments_provider_order_idx ON public.payments (provider_order_id);

CREATE TRIGGER set_payments_updated_at
  BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.payment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  provider_event_id text NOT NULL UNIQUE,
  event_type text NOT NULL,
  payload jsonb NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT now()
);

-- 8. Invoices
CREATE TABLE public.invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  shipment_id uuid NOT NULL UNIQUE REFERENCES public.shipments(id) ON DELETE CASCADE,
  invoice_no text NOT NULL UNIQUE,
  storage_path text NOT NULL,
  issued_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX invoices_order_id_idx ON public.invoices (order_id);

CREATE TRIGGER set_invoices_updated_at
  BEFORE UPDATE ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- 9. Atomic place_order() RPC with ascending inventory lock order
CREATE OR REPLACE FUNCTION public.place_order(
  p_address_id uuid,
  p_payment_method text,
  p_coupon_code text DEFAULT NULL,
  p_idempotency_key text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_existing_order public.orders%ROWTYPE;
  v_addr public.addresses%ROWTYPE;
  v_pin public.serviceable_pincodes%ROWTYPE;
  v_cart_id uuid;
  v_idem text := COALESCE(NULLIF(trim(p_idempotency_key), ''), gen_random_uuid()::text);
  v_rec record;
  v_inv public.inventory%ROWTYPE;
  v_mrp_total bigint := 0;
  v_subtotal bigint := 0;
  v_seller_discount bigint := 0;
  v_coupon_discount bigint := 0;
  v_delivery_fee bigint := 0;
  v_tax_total bigint := 0;
  v_grand_total bigint := 0;
  v_order_id uuid;
  v_order_no text;
  v_initial_status text;
  v_shipment_id uuid;
  v_coupon public.coupons%ROWTYPE;
  v_remaining_coupon bigint;
  v_item_count integer := 0;
  v_idx integer := 0;
  v_line_coupon bigint;
  v_line_net bigint;
  v_taxable bigint;
  v_gst bigint;
  v_cgst bigint;
  v_sgst bigint;
  v_igst bigint;
  v_is_intra boolean;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_payment_method NOT IN ('upi','card','netbanking','cod') THEN
    RAISE EXCEPTION 'Unsupported payment method';
  END IF;

  -- Idempotency check
  SELECT * INTO v_existing_order
  FROM public.orders
  WHERE user_id = v_uid AND idempotency_key = v_idem;
  IF FOUND THEN
    RETURN jsonb_build_object(
      'order_id', v_existing_order.id,
      'order_no', v_existing_order.order_no,
      'status', v_existing_order.status,
      'grand_total_paise', v_existing_order.grand_total_paise,
      'idempotent_replay', true
    );
  END IF;

  -- Verify address ownership & pincode serviceability
  SELECT * INTO v_addr FROM public.addresses WHERE id = p_address_id AND user_id = v_uid;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Delivery address not found';
  END IF;

  SELECT * INTO v_pin FROM public.serviceable_pincodes WHERE pincode = v_addr.pincode AND is_serviceable = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Delivery is not available for PIN %', v_addr.pincode;
  END IF;
  IF p_payment_method = 'cod' AND NOT v_pin.cod_available THEN
    RAISE EXCEPTION 'Cash on Delivery is not available for PIN %', v_addr.pincode;
  END IF;

  SELECT id INTO v_cart_id FROM public.carts WHERE user_id = v_uid;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cart is empty';
  END IF;

  -- Lock inventory rows strictly in ascending listing_id order to prevent deadlocks
  FOR v_rec IN
    SELECT ci.listing_id, ci.qty, l.seller_id, l.mrp_paise, l.price_paise, l.gst_rate_bps, l.hsn, l.sku,
           p.title, p.slug, s.display_name AS seller_name, s.gstin AS seller_gstin
    FROM public.cart_items ci
    JOIN public.listings l ON l.id = ci.listing_id AND l.status = 'active'
    JOIN public.product_variants pv ON pv.id = l.variant_id
    JOIN public.products p ON p.id = pv.product_id AND p.status = 'approved'
    JOIN public.sellers s ON s.id = l.seller_id AND s.status = 'active' AND s.kyc_status = 'verified'
    WHERE ci.cart_id = v_cart_id
    ORDER BY ci.listing_id ASC
  LOOP
    SELECT * INTO v_inv
    FROM public.inventory
    WHERE listing_id = v_rec.listing_id
    ORDER BY id ASC
    LIMIT 1
    FOR UPDATE;

    IF NOT FOUND OR (v_inv.on_hand - v_inv.reserved) < v_rec.qty THEN
      RAISE EXCEPTION 'OUT_OF_STOCK: Insufficient stock for %', v_rec.title;
    END IF;

    v_item_count := v_item_count + 1;
    v_mrp_total := v_mrp_total + (v_rec.mrp_paise * v_rec.qty);
    v_subtotal := v_subtotal + (v_rec.price_paise * v_rec.qty);
    v_seller_discount := v_seller_discount + ((v_rec.mrp_paise - v_rec.price_paise) * v_rec.qty);
  END LOOP;

  IF v_item_count = 0 THEN
    RAISE EXCEPTION 'No active items in cart';
  END IF;

  -- Evaluate coupon if supplied
  IF NULLIF(trim(COALESCE(p_coupon_code, '')), '') IS NOT NULL THEN
    SELECT * INTO v_coupon
    FROM public.coupons c
    WHERE c.code = upper(trim(p_coupon_code))
      AND c.is_active = true
      AND now() BETWEEN c.starts_at AND c.ends_at
    FOR UPDATE;

    IF FOUND AND v_subtotal >= v_coupon.min_order_paise THEN
      IF v_coupon.type = 'percent_bps' THEN
        v_coupon_discount := private.round_half_up(v_subtotal * v_coupon.value, 10000);
      ELSE
        v_coupon_discount := v_coupon.value;
      END IF;
      IF v_coupon.max_discount_paise IS NOT NULL THEN
        v_coupon_discount := LEAST(v_coupon_discount, v_coupon.max_discount_paise);
      END IF;
      v_coupon_discount := LEAST(v_coupon_discount, v_subtotal);
    END IF;
  END IF;

  SELECT COALESCE(sr.fee_paise, 0) INTO v_delivery_fee
  FROM public.shipping_rates sr
  WHERE sr.is_active = true
    AND (v_subtotal - v_coupon_discount) >= sr.min_order_paise
    AND (sr.max_order_paise IS NULL OR (v_subtotal - v_coupon_discount) <= sr.max_order_paise)
  ORDER BY sr.fee_paise ASC
  LIMIT 1;
  v_delivery_fee := COALESCE(v_delivery_fee, 0);

  v_initial_status := CASE WHEN p_payment_method = 'cod' THEN 'placed' ELSE 'pending_payment' END;
  v_order_no := 'DC-' || to_char(now() AT TIME ZONE 'Asia/Kolkata', 'YYYYMMDD') || '-' || upper(substring(gen_random_uuid()::text, 1, 6));
  v_grand_total := GREATEST(0, v_subtotal - v_coupon_discount + v_delivery_fee);

  INSERT INTO public.orders (
    order_no, user_id, address_snapshot, status,
    mrp_total_paise, seller_discount_paise, coupon_discount_paise, coin_discount_paise,
    delivery_fee_paise, tax_total_paise, grand_total_paise,
    payment_method, coupon_code, idempotency_key, placed_at
  )
  VALUES (
    v_order_no, v_uid, to_jsonb(v_addr), v_initial_status,
    v_mrp_total, v_seller_discount, v_coupon_discount, 0,
    v_delivery_fee, 0, v_grand_total,
    p_payment_method, NULLIF(upper(trim(COALESCE(p_coupon_code, ''))), ''), v_idem,
    CASE WHEN p_payment_method = 'cod' THEN now() ELSE NULL END
  )
  RETURNING id INTO v_order_id;

  -- Create shipments per seller & insert order_items + reservations
  v_remaining_coupon := v_coupon_discount;
  FOR v_rec IN
    SELECT ci.listing_id, ci.qty, l.seller_id, l.mrp_paise, l.price_paise, l.gst_rate_bps, l.hsn, l.sku,
           p.title, p.slug, s.display_name AS seller_name, s.gstin AS seller_gstin,
           (SELECT pl.id FROM public.pickup_locations pl WHERE pl.seller_id = l.seller_id AND pl.is_active = true ORDER BY pl.is_default DESC LIMIT 1) AS pickup_id,
           COALESCE((SELECT pl.state_code FROM public.pickup_locations pl WHERE pl.seller_id = l.seller_id AND pl.is_active = true ORDER BY pl.is_default DESC LIMIT 1), 'KA') AS seller_state
    FROM public.cart_items ci
    JOIN public.listings l ON l.id = ci.listing_id AND l.status = 'active'
    JOIN public.product_variants pv ON pv.id = l.variant_id
    JOIN public.products p ON p.id = pv.product_id AND p.status = 'approved'
    JOIN public.sellers s ON s.id = l.seller_id
    WHERE ci.cart_id = v_cart_id
    ORDER BY ci.listing_id ASC
  LOOP
    v_idx := v_idx + 1;
    SELECT id INTO v_shipment_id FROM public.shipments WHERE order_id = v_order_id AND seller_id = v_rec.seller_id LIMIT 1;
    IF NOT FOUND THEN
      INSERT INTO public.shipments (order_id, seller_id, pickup_location_id, status, promised_at)
      VALUES (v_order_id, v_rec.seller_id, v_rec.pickup_id, v_initial_status, now() + make_interval(days => v_pin.delivery_days_max))
      RETURNING id INTO v_shipment_id;
    END IF;

    v_line_net := v_rec.price_paise * v_rec.qty;
    IF v_idx = v_item_count THEN
      v_line_coupon := LEAST(v_line_net, v_remaining_coupon);
    ELSE
      v_line_coupon := LEAST(v_line_net, private.round_half_up(v_line_net * v_coupon_discount, v_subtotal));
      v_remaining_coupon := v_remaining_coupon - v_line_coupon;
    END IF;
    v_line_net := v_line_net - v_line_coupon;

    v_taxable := private.round_half_up(v_line_net * 10000, 10000 + v_rec.gst_rate_bps);
    v_gst := v_line_net - v_taxable;
    v_is_intra := (v_rec.seller_state = v_addr.state_code);
    IF v_is_intra THEN
      v_cgst := v_gst / 2;
      v_sgst := v_gst - v_cgst;
      v_igst := 0;
    ELSE
      v_cgst := 0;
      v_sgst := 0;
      v_igst := v_gst;
    END IF;
    v_tax_total := v_tax_total + v_gst;

    INSERT INTO public.order_items (
      order_id, shipment_id, listing_id, seller_id, snapshot, qty,
      mrp_paise, unit_price_paise, seller_discount_paise, coupon_discount_paise,
      taxable_paise, cgst_paise, sgst_paise, igst_paise, total_paise, status
    )
    VALUES (
      v_order_id, v_shipment_id, v_rec.listing_id, v_rec.seller_id,
      jsonb_build_object('title', v_rec.title, 'slug', v_rec.slug, 'sku', v_rec.sku, 'hsn', v_rec.hsn, 'gst_rate_bps', v_rec.gst_rate_bps, 'seller_name', v_rec.seller_name, 'seller_gstin', v_rec.seller_gstin),
      v_rec.qty, v_rec.mrp_paise, v_rec.price_paise, (v_rec.mrp_paise - v_rec.price_paise) * v_rec.qty, v_line_coupon,
      v_taxable, v_cgst, v_sgst, v_igst, v_line_net, v_initial_status
    );

    SELECT * INTO v_inv FROM public.inventory WHERE listing_id = v_rec.listing_id ORDER BY id ASC LIMIT 1;

    IF p_payment_method = 'cod' THEN
      UPDATE public.inventory SET on_hand = on_hand - v_rec.qty WHERE id = v_inv.id;
      INSERT INTO public.inventory_movements (inventory_id, delta_on_hand, reason, ref_type, ref_id, actor_id)
      VALUES (v_inv.id, -v_rec.qty, 'cod_order_placed', 'order', v_order_id, v_uid);
    ELSE
      UPDATE public.inventory SET reserved = reserved + v_rec.qty WHERE id = v_inv.id;
      INSERT INTO public.stock_reservations (order_id, listing_id, inventory_id, qty, expires_at, status)
      VALUES (v_order_id, v_rec.listing_id, v_inv.id, v_rec.qty, now() + interval '15 minutes', 'active');
    END IF;
  END LOOP;

  UPDATE public.orders SET tax_total_paise = v_tax_total WHERE id = v_order_id;

  IF v_coupon.id IS NOT NULL AND v_coupon_discount > 0 THEN
    INSERT INTO public.coupon_redemptions (coupon_id, user_id, order_id, discount_paise)
    VALUES (v_coupon.id, v_uid, v_order_id, v_coupon_discount);
  END IF;

  INSERT INTO public.payments (order_id, provider, amount_paise, status)
  VALUES (v_order_id, CASE WHEN p_payment_method = 'cod' THEN 'cod' ELSE 'razorpay' END, v_grand_total, 'created');

  INSERT INTO public.order_events (order_id, to_status, actor_id, actor_role)
  VALUES (v_order_id, v_initial_status, v_uid, 'customer');

  DELETE FROM public.cart_items WHERE cart_id = v_cart_id;

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'order_no', v_order_no,
    'status', v_initial_status,
    'grand_total_paise', v_grand_total,
    'idempotent_replay', false
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.place_order(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.place_order(uuid, text, text, text) TO authenticated;

-- 10. Confirm Payment RPC (service_role only, idempotent, handles expired reservations)
CREATE OR REPLACE FUNCTION public.confirm_payment(
  p_provider text,
  p_provider_order_id text,
  p_provider_payment_id text,
  p_provider_event_id text,
  p_amount_paise bigint,
  p_payload jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_event_inserted integer := 0;
  v_payment public.payments%ROWTYPE;
  v_res record;
  v_inv public.inventory%ROWTYPE;
  v_all_available boolean := true;
BEGIN
  INSERT INTO public.payment_events (provider, provider_event_id, event_type, payload)
  VALUES (p_provider, p_provider_event_id, 'payment.captured', p_payload)
  ON CONFLICT (provider_event_id) DO NOTHING;
  GET DIAGNOSTICS v_event_inserted = ROW_COUNT;

  IF v_event_inserted = 0 THEN
    RETURN jsonb_build_object('status', 'duplicate_event');
  END IF;

  SELECT * INTO v_payment FROM public.payments WHERE provider_order_id = p_provider_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'payment_not_found');
  END IF;

  IF v_payment.status = 'captured' THEN
    RETURN jsonb_build_object('status', 'already_captured', 'order_id', v_payment.order_id);
  END IF;

  -- Check reservations in deterministic order
  FOR v_res IN
    SELECT * FROM public.stock_reservations
    WHERE order_id = v_payment.order_id
    ORDER BY listing_id ASC
    FOR UPDATE
  LOOP
    SELECT * INTO v_inv FROM public.inventory WHERE id = v_res.inventory_id FOR UPDATE;
    IF v_res.status = 'active' THEN
      CONTINUE;
    ELSIF v_res.status IN ('expired','released') AND (v_inv.on_hand - v_inv.reserved) >= v_res.qty THEN
      UPDATE public.inventory SET reserved = reserved + v_res.qty WHERE id = v_inv.id;
      UPDATE public.stock_reservations SET status = 'active' WHERE id = v_res.id;
    ELSE
      v_all_available := false;
    END IF;
  END LOOP;

  IF NOT v_all_available THEN
    UPDATE public.payments SET status = 'refund_required', provider_payment_id = p_provider_payment_id WHERE id = v_payment.id;
    UPDATE public.orders SET status = 'payment_failed' WHERE id = v_payment.order_id;
    UPDATE public.shipments SET status = 'payment_failed' WHERE order_id = v_payment.order_id;
    UPDATE public.order_items SET status = 'payment_failed' WHERE order_id = v_payment.order_id;
    INSERT INTO public.order_events (order_id, to_status, actor_role, reason)
    VALUES (v_payment.order_id, 'payment_failed', 'system', 'Late payment arrived after reservation expired and stock sold out; automatic refund queued.');
    RETURN jsonb_build_object('status', 'refund_required', 'order_id', v_payment.order_id);
  END IF;

  -- Commit stock & mark order placed
  FOR v_res IN SELECT * FROM public.stock_reservations WHERE order_id = v_payment.order_id AND status = 'active'
  LOOP
    UPDATE public.inventory
    SET on_hand = on_hand - v_res.qty,
        reserved = reserved - v_res.qty
    WHERE id = v_res.inventory_id;

    UPDATE public.stock_reservations SET status = 'committed' WHERE id = v_res.id;
    INSERT INTO public.inventory_movements (inventory_id, delta_on_hand, delta_reserved, reason, ref_type, ref_id)
    VALUES (v_res.inventory_id, -v_res.qty, -v_res.qty, 'payment_captured', 'order', v_payment.order_id);
  END LOOP;

  UPDATE public.payments
  SET status = 'captured', provider_payment_id = p_provider_payment_id
  WHERE id = v_payment.id;

  UPDATE public.orders SET status = 'placed', placed_at = now() WHERE id = v_payment.order_id;
  UPDATE public.shipments SET status = 'placed' WHERE order_id = v_payment.order_id;
  UPDATE public.order_items SET status = 'placed' WHERE order_id = v_payment.order_id;

  INSERT INTO public.order_events (order_id, from_status, to_status, actor_role)
  VALUES (v_payment.order_id, 'pending_payment', 'placed', 'system');

  RETURN jsonb_build_object('status', 'placed', 'order_id', v_payment.order_id);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.confirm_payment(text, text, text, text, bigint, jsonb) FROM PUBLIC, anon, authenticated;

-- 11. Release Expired Reservations (scheduled every minute)
CREATE OR REPLACE FUNCTION public.release_expired_reservations()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_res record;
  v_count integer := 0;
BEGIN
  FOR v_res IN
    SELECT * FROM public.stock_reservations
    WHERE status = 'active' AND expires_at < now()
    ORDER BY listing_id ASC
    FOR UPDATE SKIP LOCKED
  LOOP
    UPDATE public.inventory SET reserved = GREATEST(0, reserved - v_res.qty) WHERE id = v_res.inventory_id;
    UPDATE public.stock_reservations SET status = 'expired' WHERE id = v_res.id;
    UPDATE public.orders SET status = 'payment_failed' WHERE id = v_res.order_id AND status = 'pending_payment';
    UPDATE public.shipments SET status = 'payment_failed' WHERE order_id = v_res.order_id AND status = 'pending_payment';
    UPDATE public.order_items SET status = 'payment_failed' WHERE order_id = v_res.order_id AND status = 'pending_payment';
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.release_expired_reservations() FROM PUBLIC, anon, authenticated;

-- RLS & Explicit Grants
ALTER TABLE public.order_item_transitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.order_item_transitions, public.orders, public.shipments, public.order_items,
  public.order_events, public.stock_reservations, public.payments, public.payment_events, public.invoices
  FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.order_item_transitions TO authenticated;
GRANT SELECT ON public.orders, public.shipments, public.order_items, public.order_events, public.payments, public.invoices TO authenticated;

CREATE POLICY "transitions_read" ON public.order_item_transitions FOR SELECT TO authenticated USING (true);
CREATE POLICY "orders_select" ON public.orders FOR SELECT TO authenticated USING (
  user_id = (SELECT auth.uid())
  OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_support','admin_finance']::public.app_role[]))
);
CREATE POLICY "shipments_select" ON public.shipments FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = (SELECT auth.uid()))
  OR (SELECT private.is_seller_member(seller_id))
  OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_support','admin_finance']::public.app_role[]))
);
CREATE POLICY "order_items_select" ON public.order_items FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = (SELECT auth.uid()))
  OR (SELECT private.is_seller_member(seller_id))
  OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_support','admin_finance']::public.app_role[]))
);
CREATE POLICY "order_events_select" ON public.order_events FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = (SELECT auth.uid()))
  OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_support','admin_finance']::public.app_role[]))
);
CREATE POLICY "payments_select" ON public.payments FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = (SELECT auth.uid()))
  OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_finance']::public.app_role[]))
);
CREATE POLICY "invoices_select" ON public.invoices FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = (SELECT auth.uid()))
  OR EXISTS (SELECT 1 FROM public.shipments s WHERE s.id = shipment_id AND (SELECT private.is_seller_member(s.seller_id)))
  OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_finance']::public.app_role[]))
);

-- Storage bucket: invoices (private, signed URLs)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('invoices', 'invoices', false, 5242880, ARRAY['application/pdf'])
ON CONFLICT (id) DO NOTHING;
