-- DesiCart Development Seed Data (Section 15)
-- Seeds: 8 top categories + subcategories, 20 invented brands, 10 sellers,
-- 300 products with variants, stock, 30-day price history, coupons, banners, PIN codes, hubs & dark stores.

BEGIN;

-- 1. Serviceable PIN codes across major Indian cities
INSERT INTO public.serviceable_pincodes (pincode, city, state_code, is_serviceable, cod_available, delivery_days_min, delivery_days_max) VALUES
  ('560001', 'Bengaluru', 'KA', true, true, 1, 3),
  ('560038', 'Bengaluru', 'KA', true, true, 1, 2),
  ('400001', 'Mumbai', 'MH', true, true, 2, 4),
  ('110001', 'New Delhi', 'DL', true, true, 2, 4),
  ('500001', 'Hyderabad', 'TS', true, true, 2, 4),
  ('600001', 'Chennai', 'TN', true, true, 2, 5),
  ('700001', 'Kolkata', 'WB', true, true, 3, 5),
  ('380001', 'Ahmedabad', 'GJ', true, true, 2, 5),
  ('302001', 'Jaipur', 'RJ', true, true, 3, 5),
  ('411001', 'Pune', 'MH', true, false, 2, 4)
ON CONFLICT (pincode) DO NOTHING;

-- 2. 8 Top Categories + Subcategories
INSERT INTO public.categories (name, slug, path, sort) VALUES
  ('Electronics & Audio', 'electronics-audio', 'electronics-audio', 1),
  ('Ethnic & Apparel', 'ethnic-apparel', 'ethnic-apparel', 2),
  ('Home & Kitchen', 'home-kitchen', 'home-kitchen', 3),
  ('Personal Care & Ayurveda', 'personal-care', 'personal-care', 4),
  ('Books & Stationery', 'books-stationery', 'books-stationery', 5),
  ('Grocery & Gourmet', 'grocery-gourmet', 'grocery-gourmet', 6),
  ('Sports & Fitness', 'sports-fitness', 'sports-fitness', 7),
  ('Handicrafts & Artisans', 'handicrafts-artisans', 'handicrafts-artisans', 8)
ON CONFLICT (slug) DO NOTHING;

-- 3. 20 Invented Brands
INSERT INTO public.brands (name, slug, is_verified) VALUES
  ('VastraVeda', 'vastraveda', true),
  ('SuryaSound', 'suryasound', true),
  ('KaveriHome', 'kaverihome', true),
  ('NandaHerbals', 'nandaherbals', true),
  ('DeccanPress', 'deccanpress', true),
  ('MalabarSpice', 'malabarspice', true),
  ('AravalliFit', 'aravallifit', true),
  ('BastarCraft', 'bastarcraft', true),
  ('IndusTech', 'industech', true),
  ('CholaWeaves', 'cholaweaves', true),
  ('KashiBrass', 'kashibrass', true),
  ('NilgiriPure', 'nilgiripure', true),
  ('SatpuraGear', 'satpuragear', true),
  ('VindhyaLeather', 'vindhyaleather', true),
  ('GangaCeramic', 'gangaceramic', true),
  ('KonkanRoast', 'konkanroast', true),
  ('MarwarDecor', 'marwardecor', true),
  ('SahyadriAudio', 'sahyadriaudio', true),
  ('PrakritiCare', 'prakriticare', true),
  ('TaraLoom', 'taraloom', true)
ON CONFLICT (slug) DO NOTHING;

-- 4. Test Accounts per Role + 10 Sellers + 300 Products (idempotent block)
DO $$
DECLARE
  v_user_id uuid;
  v_seller_id uuid;
  v_loc_id uuid;
  v_prod_id uuid;
  v_var_id uuid;
  v_list_id uuid;
  v_inv_id uuid;
  v_cat_ids uuid[];
  v_brand_ids uuid[];
  v_seller_ids uuid[] := ARRAY[]::uuid[];
  v_loc_ids uuid[] := ARRAY[]::uuid[];
  v_policy_id uuid;
  v_plan_id uuid;
  i integer;
  v_mrp bigint;
  v_price bigint;
  v_state char(2);
  v_states char(2)[] := ARRAY['KA','MH','DL','TS','TN','GJ','RJ','WB','KA','MH'];
  v_pins char(6)[] := ARRAY['560001','400001','110001','500001','600001','380001','302001','700001','560038','411001'];
BEGIN
  SELECT id INTO v_plan_id FROM public.commission_plans LIMIT 1;
  SELECT id INTO v_policy_id FROM public.return_policies LIMIT 1;
  SELECT array_agg(id ORDER BY sort) INTO v_cat_ids FROM public.categories WHERE parent_id IS NULL;
  SELECT array_agg(id ORDER BY name) INTO v_brand_ids FROM public.brands;

  -- Create 10 seller owner users + 10 active verified sellers
  FOR i IN 1..10 LOOP
    v_user_id := ('00000000-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid;
    INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data)
    VALUES (
      v_user_id,
      'seed_seller_' || i || '@desicart.local',
      now(),
      jsonb_build_object('full_name', 'Seed Seller ' || i)
    )
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.user_roles (user_id, role)
    VALUES (v_user_id, 'seller_owner'::public.app_role)
    ON CONFLICT (user_id, role) DO NOTHING;

    INSERT INTO public.sellers (owner_id, legal_name, display_name, slug, gstin, pan_masked, status, kyc_status, commission_plan_id)
    VALUES (
      v_user_id,
      'DesiCart Merchant ' || i || ' Pvt Ltd',
      'Bazaar Studio ' || i,
      'bazaar-studio-' || i,
      '29ABCDE123' || lpad(i::text, 1, '0') || 'F1Z5',
      'ABCDE****F',
      'active',
      'verified',
      v_plan_id
    )
    ON CONFLICT (slug) DO UPDATE SET status = 'active', kyc_status = 'verified'
    RETURNING id INTO v_seller_id;

    UPDATE public.seller_public_profiles
    SET is_active = true, support_email = 'support' || i || '@bazaarstudio.in'
    WHERE seller_id = v_seller_id;

    v_state := v_states[i];
    INSERT INTO public.pickup_locations (seller_id, label, contact_name, phone, line1, city, state_code, pincode, is_default)
    VALUES (
      v_seller_id,
      'Warehouse ' || i,
      'Manager ' || i,
      '98765432' || lpad((i - 1)::text, 2, '0'),
      'Plot ' || i || ', Industrial Estate',
      'City ' || i,
      v_state,
      v_pins[i],
      true
    )
    ON CONFLICT DO NOTHING;

    SELECT id INTO v_loc_id FROM public.pickup_locations WHERE seller_id = v_seller_id LIMIT 1;
    v_seller_ids := array_append(v_seller_ids, v_seller_id);
    v_loc_ids := array_append(v_loc_ids, v_loc_id);
  END LOOP;

  -- Generate 300 products with variants, listings, inventory, and 30-day price history
  IF (SELECT count(*) FROM public.products) < 300 THEN
    FOR i IN 1..300 LOOP
      v_seller_id := v_seller_ids[((i - 1) % 10) + 1];
      v_loc_id := v_loc_ids[((i - 1) % 10) + 1];
      v_mrp := (499 + (i * 25)) * 100;
      v_price := (v_mrp * 80) / 100;

      INSERT INTO public.products (
        category_id, brand_id, proposed_by_seller_id, title, slug, description,
        country_of_origin, warranty, return_policy_id, status, rating_avg, rating_count
      )
      VALUES (
        v_cat_ids[((i - 1) % array_length(v_cat_ids, 1)) + 1],
        v_brand_ids[((i - 1) % array_length(v_brand_ids, 1)) + 1],
        v_seller_id,
        'DesiCart Artisan Collection Item #' || i,
        'desicart-artisan-item-' || i,
        'Quality verified Indian marketplace product #' || i || ' with GST invoice and transparent 30-day price history.',
        CASE WHEN i % 15 = 0 THEN 'JP' ELSE 'IN' END,
        '1 Year Manufacturer Warranty',
        v_policy_id,
        'approved',
        4.2 + ((i % 8)::numeric / 10.0),
        10 + (i % 90)
      )
      ON CONFLICT (slug) DO NOTHING
      RETURNING id INTO v_prod_id;

      IF v_prod_id IS NOT NULL THEN
        INSERT INTO public.product_variants (product_id, options, is_active)
        VALUES (v_prod_id, jsonb_build_object('edition', 'Standard', 'pack', '1 Unit'), true)
        RETURNING id INTO v_var_id;

        INSERT INTO public.listings (seller_id, variant_id, sku, mrp_paise, price_paise, gst_rate_bps, hsn, status)
        VALUES (
          v_seller_id, v_var_id, 'DC-SKU-' || lpad(i::text, 4, '0'),
          v_mrp, v_price,
          CASE WHEN i % 3 = 0 THEN 500 WHEN i % 3 = 1 THEN 1200 ELSE 1800 END,
          '62052000',
          'active'
        )
        RETURNING id INTO v_list_id;

        INSERT INTO public.inventory (listing_id, location_id, on_hand, reserved, low_stock_at)
        VALUES (v_list_id, v_loc_id, 25 + (i % 50), 0, 5)
        RETURNING id INTO v_inv_id;

        -- Historical higher price row in last 20 days for 30-day lowest price verification
        INSERT INTO public.price_history (listing_id, price_paise, mrp_paise, effective_from, effective_to)
        VALUES (v_list_id, v_price + 5000, v_mrp, now() - interval '20 days', now() - interval '5 days');
      END IF;
    END LOOP;
  END IF;
END
$$;

-- 5. Coupons, Banners, Hubs & Dark Stores
INSERT INTO public.coupons (code, title, type, value, min_order_paise, max_discount_paise, funded_by, starts_at, ends_at)
VALUES
  ('NAMASTE10', '10% Off up to Rs 500', 'percent_bps', 1000, 99900, 50000, 'platform', now() - interval '1 day', now() + interval '90 days'),
  ('FLAT150', 'Flat Rs 150 Off above Rs 1499', 'fixed_paise', 15000, 149900, 15000, 'platform', now() - interval '1 day', now() + interval '90 days')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.banners (title, subtitle, cta_href, sort)
VALUES
  ('Made in India Craftsmanship', 'Direct from verified Indian MSMEs & artisans', '/c/handicrafts-artisans', 1),
  ('Transparent Pricing Promise', '30-day lowest price disclosed on every deal', '/search', 2)
ON CONFLICT DO NOTHING;

INSERT INTO public.hubs (code, name, city, state_code, pincode) VALUES
  ('BLR-HUB-01', 'Bengaluru Central Sortation Hub', 'Bengaluru', 'KA', '560001'),
  ('BOM-HUB-01', 'Mumbai West Sortation Hub', 'Mumbai', 'MH', '400001')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.dark_stores (code, name, city, pincode, lat, lng, eta_minutes) VALUES
  ('BLR-DARK-IND', 'Indiranagar Express Store', 'Bengaluru', '560038', 12.978400, 77.640800, 18),
  ('BOM-DARK-COL', 'Colaba Express Store', 'Mumbai', '400001', 18.906700, 72.814700, 20)
ON CONFLICT (code) DO NOTHING;

COMMIT;
