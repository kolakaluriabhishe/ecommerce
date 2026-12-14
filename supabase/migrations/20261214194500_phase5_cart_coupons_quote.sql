-- Phase 5: Carts, Saved Items, Wishlists, Coupons, Bank Offers, Sale Events & Authoritative Quote RPC

CREATE TABLE public.carts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_carts_updated_at
  BEFORE UPDATE ON public.carts
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.cart_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id uuid NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  qty integer NOT NULL CHECK (qty > 0 AND qty <= 20),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cart_items_unique UNIQUE (cart_id, listing_id)
);

CREATE INDEX cart_items_cart_id_idx ON public.cart_items (cart_id);
CREATE INDEX cart_items_listing_id_idx ON public.cart_items (listing_id);

CREATE TRIGGER set_cart_items_updated_at
  BEFORE UPDATE ON public.cart_items
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.saved_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT saved_items_unique UNIQUE (user_id, listing_id)
);

CREATE INDEX saved_items_user_id_idx ON public.saved_items (user_id);
CREATE INDEX saved_items_listing_id_idx ON public.saved_items (listing_id);

CREATE TRIGGER set_saved_items_updated_at
  BEFORE UPDATE ON public.saved_items
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.wishlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT 'My Wishlist',
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX wishlists_user_id_idx ON public.wishlists (user_id);

CREATE TRIGGER set_wishlists_updated_at
  BEFORE UPDATE ON public.wishlists
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.wishlist_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wishlist_id uuid NOT NULL REFERENCES public.wishlists(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT wishlist_items_unique UNIQUE (wishlist_id, listing_id)
);

CREATE INDEX wishlist_items_wishlist_id_idx ON public.wishlist_items (wishlist_id);
CREATE INDEX wishlist_items_listing_id_idx ON public.wishlist_items (listing_id);

CREATE TRIGGER set_wishlist_items_updated_at
  BEFORE UPDATE ON public.wishlist_items
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- Coupons, Bank Offers & Sale Events
CREATE TABLE public.coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code = upper(trim(code)) AND char_length(code) >= 3),
  title text NOT NULL,
  type text NOT NULL CHECK (type IN ('percent_bps', 'fixed_paise')),
  value integer NOT NULL CHECK (value > 0),
  min_order_paise bigint NOT NULL DEFAULT 0 CHECK (min_order_paise >= 0),
  max_discount_paise bigint,
  funded_by text NOT NULL DEFAULT 'platform' CHECK (funded_by IN ('platform', 'seller')),
  seller_id uuid REFERENCES public.sellers(id) ON DELETE CASCADE,
  scope text NOT NULL DEFAULT 'all' CHECK (scope IN ('all', 'category', 'seller')),
  scope_id uuid,
  usage_limit integer,
  per_user_limit integer NOT NULL DEFAULT 1,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL CHECK (ends_at > starts_at),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX coupons_seller_id_idx ON public.coupons (seller_id);
CREATE INDEX coupons_active_window_idx ON public.coupons (is_active, starts_at, ends_at);

CREATE TRIGGER set_coupons_updated_at
  BEFORE UPDATE ON public.coupons
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.coupon_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id uuid NOT NULL REFERENCES public.coupons(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  order_id uuid,
  discount_paise bigint NOT NULL CHECK (discount_paise >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX coupon_redemptions_coupon_id_idx ON public.coupon_redemptions (coupon_id);
CREATE INDEX coupon_redemptions_user_id_idx ON public.coupon_redemptions (user_id);

CREATE TABLE public.bank_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bank_name text NOT NULL,
  payment_method text NOT NULL CHECK (payment_method IN ('upi', 'card', 'netbanking')),
  discount_bps integer NOT NULL CHECK (discount_bps > 0 AND discount_bps <= 5000),
  min_order_paise bigint NOT NULL DEFAULT 0,
  max_discount_paise bigint NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_bank_offers_updated_at
  BEFORE UPDATE ON public.bank_offers
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.sale_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL CHECK (ends_at > starts_at),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_sale_events_updated_at
  BEFORE UPDATE ON public.sale_events
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.sale_event_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_event_id uuid NOT NULL REFERENCES public.sale_events(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  sale_price_paise bigint NOT NULL CHECK (sale_price_paise > 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sale_event_listings_unique UNIQUE (sale_event_id, listing_id)
);

CREATE INDEX sale_event_listings_event_idx ON public.sale_event_listings (sale_event_id);
CREATE INDEX sale_event_listings_listing_idx ON public.sale_event_listings (listing_id);

CREATE TRIGGER set_sale_event_listings_updated_at
  BEFORE UPDATE ON public.sale_event_listings
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- Deterministic HALF_UP integer division helper in private schema
CREATE OR REPLACE FUNCTION private.round_half_up(p_num bigint, p_den bigint)
RETURNS bigint
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT CASE
    WHEN p_den <= 0 THEN 0::bigint
    WHEN p_num < 0 THEN -(((-p_num * 2 + p_den) / (2 * p_den))::bigint)
    ELSE ((p_num * 2 + p_den) / (2 * p_den))::bigint
  END;
$$;

REVOKE EXECUTE ON FUNCTION private.round_half_up(bigint, bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.round_half_up(bigint, bigint) TO authenticated, anon;

-- Merge guest cart items atomically on login
CREATE OR REPLACE FUNCTION public.merge_guest_cart(p_items jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_cart_id uuid;
  v_elem jsonb;
  v_listing_id uuid;
  v_qty integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.carts (user_id) VALUES (v_uid)
  ON CONFLICT (user_id) DO UPDATE SET updated_at = now()
  RETURNING id INTO v_cart_id;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' THEN
    RETURN;
  END IF;

  FOR v_elem IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_listing_id := (v_elem ->> 'listing_id')::uuid;
    v_qty := LEAST(20, GREATEST(1, COALESCE((v_elem ->> 'qty')::integer, 1)));

    IF EXISTS (SELECT 1 FROM public.listings l WHERE l.id = v_listing_id AND l.status = 'active') THEN
      INSERT INTO public.cart_items (cart_id, listing_id, qty)
      VALUES (v_cart_id, v_listing_id, v_qty)
      ON CONFLICT (cart_id, listing_id) DO UPDATE
      SET qty = LEAST(20, public.cart_items.qty + EXCLUDED.qty);
    END IF;
  END LOOP;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.merge_guest_cart(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.merge_guest_cart(jsonb) TO authenticated;

-- Authoritative Quote RPC (never trusts client prices/discounts/taxes)
CREATE OR REPLACE FUNCTION public.quote_cart(
  p_items jsonb,
  p_pincode text DEFAULT NULL,
  p_coupon_code text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_buyer_state char(2) := NULL;
  v_serviceable boolean := true;
  v_cod_available boolean := true;
  v_elem jsonb;
  v_listing record;
  v_qty integer;
  v_avail integer;
  v_mrp_total bigint := 0;
  v_subtotal bigint := 0;
  v_seller_discount bigint := 0;
  v_coupon_discount bigint := 0;
  v_delivery_fee bigint := 0;
  v_tax_total bigint := 0;
  v_coupon record;
  v_coupon_error text := NULL;
  v_line_items jsonb := '[]'::jsonb;
  v_line_net bigint;
  v_taxable bigint;
  v_gst bigint;
BEGIN
  IF p_pincode IS NOT NULL AND char_length(trim(p_pincode)) = 6 THEN
    SELECT sp.state_code, sp.is_serviceable, sp.cod_available
    INTO v_buyer_state, v_serviceable, v_cod_available
    FROM public.serviceable_pincodes sp
    WHERE sp.pincode = trim(p_pincode);

    IF NOT FOUND THEN
      v_serviceable := false;
      v_cod_available := false;
    END IF;
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RETURN jsonb_build_object(
      'items', '[]'::jsonb,
      'mrp_total_paise', 0,
      'seller_discount_paise', 0,
      'subtotal_paise', 0,
      'coupon_discount_paise', 0,
      'delivery_fee_paise', 0,
      'tax_total_paise', 0,
      'grand_total_paise', 0,
      'serviceable', v_serviceable,
      'cod_available', v_cod_available,
      'coupon_error', NULL
    );
  END IF;

  FOR v_elem IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := LEAST(20, GREATEST(1, COALESCE((v_elem ->> 'qty')::integer, 1)));
    SELECT
      l.id AS listing_id,
      l.seller_id,
      l.mrp_paise,
      l.price_paise,
      l.gst_rate_bps,
      l.sku,
      p.title,
      p.slug,
      s.display_name AS seller_name,
      COALESCE((
        SELECT pl.state_code FROM public.pickup_locations pl
        WHERE pl.seller_id = l.seller_id AND pl.is_active = true
        ORDER BY pl.is_default DESC LIMIT 1
      ), 'KA') AS seller_state,
      COALESCE((
        SELECT SUM(inv.on_hand - inv.reserved)::integer
        FROM public.inventory inv WHERE inv.listing_id = l.id
      ), 0) AS available_stock
    INTO v_listing
    FROM public.listings l
    JOIN public.product_variants pv ON pv.id = l.variant_id
    JOIN public.products p ON p.id = pv.product_id
    JOIN public.sellers s ON s.id = l.seller_id
    WHERE l.id = (v_elem ->> 'listing_id')::uuid
      AND l.status = 'active'
      AND p.status = 'approved'
      AND s.status = 'active';

    IF NOT FOUND THEN
      CONTINUE;
    END IF;

    v_avail := v_listing.available_stock;
    v_line_net := v_listing.price_paise * v_qty;
    v_mrp_total := v_mrp_total + (v_listing.mrp_paise * v_qty);
    v_subtotal := v_subtotal + v_line_net;
    v_seller_discount := v_seller_discount + ((v_listing.mrp_paise - v_listing.price_paise) * v_qty);

    v_taxable := private.round_half_up(v_line_net * 10000, 10000 + v_listing.gst_rate_bps);
    v_gst := v_line_net - v_taxable;
    v_tax_total := v_tax_total + v_gst;

    v_line_items := v_line_items || jsonb_build_object(
      'listing_id', v_listing.listing_id,
      'seller_id', v_listing.seller_id,
      'seller_name', v_listing.seller_name,
      'seller_state', v_listing.seller_state,
      'title', v_listing.title,
      'slug', v_listing.slug,
      'sku', v_listing.sku,
      'qty', v_qty,
      'available_stock', v_avail,
      'mrp_paise', v_listing.mrp_paise,
      'unit_price_paise', v_listing.price_paise,
      'line_total_paise', v_line_net,
      'gst_rate_bps', v_listing.gst_rate_bps,
      'taxable_paise', v_taxable,
      'gst_paise', v_gst,
      'is_intra_state', (v_buyer_state IS NOT NULL AND v_buyer_state = v_listing.seller_state)
    );
  END LOOP;

  -- Coupon evaluation
  IF NULLIF(trim(COALESCE(p_coupon_code, '')), '') IS NOT NULL AND v_subtotal > 0 THEN
    SELECT * INTO v_coupon
    FROM public.coupons c
    WHERE c.code = upper(trim(p_coupon_code))
      AND c.is_active = true
      AND now() BETWEEN c.starts_at AND c.ends_at;

    IF NOT FOUND THEN
      v_coupon_error := 'Invalid or expired coupon code.';
    ELSIF v_subtotal < v_coupon.min_order_paise THEN
      v_coupon_error := 'Order subtotal is below the coupon minimum.';
    ELSIF v_uid IS NOT NULL AND (
      SELECT COUNT(*) FROM public.coupon_redemptions cr
      WHERE cr.coupon_id = v_coupon.id AND cr.user_id = v_uid
    ) >= v_coupon.per_user_limit THEN
      v_coupon_error := 'Coupon usage limit reached for your account.';
    ELSE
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

  -- Delivery fee lookup based on post-coupon order value
  IF v_subtotal > 0 THEN
    SELECT COALESCE(sr.fee_paise, 0) INTO v_delivery_fee
    FROM public.shipping_rates sr
    WHERE sr.is_active = true
      AND (v_subtotal - v_coupon_discount) >= sr.min_order_paise
      AND (sr.max_order_paise IS NULL OR (v_subtotal - v_coupon_discount) <= sr.max_order_paise)
    ORDER BY sr.fee_paise ASC
    LIMIT 1;
    v_delivery_fee := COALESCE(v_delivery_fee, 0);
  END IF;

  RETURN jsonb_build_object(
    'items', v_line_items,
    'mrp_total_paise', v_mrp_total,
    'seller_discount_paise', v_seller_discount,
    'subtotal_paise', v_subtotal,
    'coupon_discount_paise', v_coupon_discount,
    'delivery_fee_paise', v_delivery_fee,
    'tax_total_paise', v_tax_total,
    'grand_total_paise', GREATEST(0, v_subtotal - v_coupon_discount + v_delivery_fee),
    'serviceable', v_serviceable,
    'cod_available', v_cod_available,
    'coupon_error', v_coupon_error
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.quote_cart(jsonb, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.quote_cart(jsonb, text, text) TO anon, authenticated;

-- RLS & Grants
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bank_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_event_listings ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.carts, public.cart_items, public.saved_items, public.wishlists,
  public.wishlist_items, public.coupons, public.coupon_redemptions, public.bank_offers,
  public.sale_events, public.sale_event_listings FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.carts, public.cart_items, public.saved_items, public.wishlists, public.wishlist_items TO authenticated;
GRANT SELECT ON public.coupons, public.bank_offers, public.sale_events, public.sale_event_listings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.coupons, public.bank_offers, public.sale_events, public.sale_event_listings TO authenticated;
GRANT SELECT ON public.coupon_redemptions TO authenticated;

CREATE POLICY "carts_own" ON public.carts FOR ALL TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "cart_items_own" ON public.cart_items FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = (SELECT auth.uid())));
CREATE POLICY "saved_items_own" ON public.saved_items FOR ALL TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "wishlists_own" ON public.wishlists FOR ALL TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "wishlist_items_own" ON public.wishlist_items FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.wishlists w WHERE w.id = wishlist_id AND w.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.wishlists w WHERE w.id = wishlist_id AND w.user_id = (SELECT auth.uid())));

CREATE POLICY "coupons_read" ON public.coupons FOR SELECT TO anon, authenticated USING (is_active = true OR (seller_id IS NOT NULL AND (SELECT private.is_seller_member(seller_id))) OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_marketing']::public.app_role[])));
CREATE POLICY "coupons_manage" ON public.coupons FOR ALL TO authenticated
  USING ((seller_id IS NOT NULL AND (SELECT private.is_seller_member(seller_id, ARRAY['seller_owner']))) OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_marketing']::public.app_role[])))
  WITH CHECK ((seller_id IS NOT NULL AND (SELECT private.is_seller_member(seller_id, ARRAY['seller_owner']))) OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_marketing']::public.app_role[])));

CREATE POLICY "coupon_redemptions_read" ON public.coupon_redemptions FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()) OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_finance','admin_marketing']::public.app_role[])));
CREATE POLICY "bank_offers_read" ON public.bank_offers FOR SELECT TO anon, authenticated USING (is_active = true OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_marketing']::public.app_role[])));
CREATE POLICY "bank_offers_admin" ON public.bank_offers FOR ALL TO authenticated USING ((SELECT private.is_admin_aal2(ARRAY['super_admin','admin_marketing']::public.app_role[]))) WITH CHECK ((SELECT private.is_admin_aal2(ARRAY['super_admin','admin_marketing']::public.app_role[])));
CREATE POLICY "sale_events_read" ON public.sale_events FOR SELECT TO anon, authenticated USING (is_active = true OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_marketing']::public.app_role[])));
CREATE POLICY "sale_events_admin" ON public.sale_events FOR ALL TO authenticated USING ((SELECT private.is_admin_aal2(ARRAY['super_admin','admin_marketing']::public.app_role[]))) WITH CHECK ((SELECT private.is_admin_aal2(ARRAY['super_admin','admin_marketing']::public.app_role[])));
CREATE POLICY "sale_event_listings_read" ON public.sale_event_listings FOR SELECT TO anon, authenticated USING (status = 'approved' OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_marketing']::public.app_role[])));
CREATE POLICY "sale_event_listings_write" ON public.sale_event_listings FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.listings l WHERE l.id = listing_id AND (SELECT private.is_seller_member(l.seller_id, ARRAY['seller_owner']))) OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_marketing']::public.app_role[])))
  WITH CHECK (EXISTS (SELECT 1 FROM public.listings l WHERE l.id = listing_id AND (SELECT private.is_seller_member(l.seller_id, ARRAY['seller_owner']))) OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_marketing']::public.app_role[])));
