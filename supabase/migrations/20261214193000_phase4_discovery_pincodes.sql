-- Phase 4: Serviceable Pincodes, Shipping Rates, Alerts, Recently Viewed, Search Logs & FTS+Trigram Search RPC

CREATE TABLE public.serviceable_pincodes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pincode char(6) NOT NULL UNIQUE CHECK (pincode ~ '^[1-9][0-9]{5}$'),
  city text NOT NULL,
  state_code char(2) NOT NULL CHECK (state_code ~ '^[A-Z]{2}$'),
  is_serviceable boolean NOT NULL DEFAULT true,
  cod_available boolean NOT NULL DEFAULT true,
  delivery_days_min integer NOT NULL DEFAULT 2 CHECK (delivery_days_min >= 0),
  delivery_days_max integer NOT NULL DEFAULT 5 CHECK (delivery_days_max >= delivery_days_min),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_serviceable_pincodes_updated_at
  BEFORE UPDATE ON public.serviceable_pincodes
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.shipping_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  min_order_paise bigint NOT NULL DEFAULT 0 CHECK (min_order_paise >= 0),
  max_order_paise bigint,
  fee_paise bigint NOT NULL DEFAULT 0 CHECK (fee_paise >= 0),
  gst_rate_bps integer NOT NULL DEFAULT 1800,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_shipping_rates_updated_at
  BEFORE UPDATE ON public.shipping_rates
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

INSERT INTO public.shipping_rates (name, min_order_paise, max_order_paise, fee_paise, gst_rate_bps)
VALUES
  ('Standard Delivery Below 499', 0, 49899, 4900, 1800),
  ('Free Delivery 499 and Above', 49900, NULL, 0, 1800)
ON CONFLICT (name) DO NOTHING;

CREATE TABLE public.recently_viewed (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  viewed_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT recently_viewed_unique UNIQUE (user_id, product_id)
);

CREATE INDEX recently_viewed_user_id_idx ON public.recently_viewed (user_id, viewed_at DESC);
CREATE INDEX recently_viewed_product_id_idx ON public.recently_viewed (product_id);

CREATE TRIGGER set_recently_viewed_updated_at
  BEFORE UPDATE ON public.recently_viewed
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.stock_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  is_active boolean NOT NULL DEFAULT true,
  notified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT stock_alerts_unique UNIQUE (user_id, listing_id)
);

CREATE INDEX stock_alerts_user_id_idx ON public.stock_alerts (user_id);
CREATE INDEX stock_alerts_listing_id_idx ON public.stock_alerts (listing_id);

CREATE TRIGGER set_stock_alerts_updated_at
  BEFORE UPDATE ON public.stock_alerts
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.price_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  target_price_paise bigint NOT NULL CHECK (target_price_paise > 0),
  is_active boolean NOT NULL DEFAULT true,
  notified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT price_alerts_unique UNIQUE (user_id, listing_id)
);

CREATE INDEX price_alerts_user_id_idx ON public.price_alerts (user_id);
CREATE INDEX price_alerts_listing_id_idx ON public.price_alerts (listing_id);

CREATE TRIGGER set_price_alerts_updated_at
  BEFORE UPDATE ON public.price_alerts
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.search_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  query text NOT NULL,
  results_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX search_logs_user_id_idx ON public.search_logs (user_id);
CREATE INDEX search_logs_query_idx ON public.search_logs (query, created_at DESC);

-- RLS & Explicit Grants
ALTER TABLE public.serviceable_pincodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipping_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recently_viewed ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.search_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.serviceable_pincodes, public.shipping_rates, public.recently_viewed,
  public.stock_alerts, public.price_alerts, public.search_logs FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.serviceable_pincodes, public.shipping_rates TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.serviceable_pincodes, public.shipping_rates TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.recently_viewed, public.stock_alerts, public.price_alerts TO authenticated;
GRANT INSERT ON public.search_logs TO anon, authenticated;
GRANT SELECT ON public.search_logs TO authenticated;

CREATE POLICY "pincodes_read" ON public.serviceable_pincodes FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "pincodes_admin" ON public.serviceable_pincodes FOR ALL TO authenticated USING ((SELECT private.is_admin_aal2(ARRAY['super_admin','admin_finance']::public.app_role[]))) WITH CHECK ((SELECT private.is_admin_aal2(ARRAY['super_admin','admin_finance']::public.app_role[])));

CREATE POLICY "shipping_rates_read" ON public.shipping_rates FOR SELECT TO anon, authenticated USING (is_active = true OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_finance']::public.app_role[])));
CREATE POLICY "shipping_rates_admin" ON public.shipping_rates FOR ALL TO authenticated USING ((SELECT private.is_admin_aal2(ARRAY['super_admin','admin_finance']::public.app_role[]))) WITH CHECK ((SELECT private.is_admin_aal2(ARRAY['super_admin','admin_finance']::public.app_role[])));

CREATE POLICY "recently_viewed_own" ON public.recently_viewed FOR ALL TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "stock_alerts_own" ON public.stock_alerts FOR ALL TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "price_alerts_own" ON public.price_alerts FOR ALL TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "search_logs_insert" ON public.search_logs FOR INSERT TO anon, authenticated WITH CHECK (user_id IS NULL OR user_id = (SELECT auth.uid()));
CREATE POLICY "search_logs_read_admin" ON public.search_logs FOR SELECT TO authenticated USING ((SELECT private.is_admin_aal2(ARRAY['super_admin','admin_marketing']::public.app_role[])));

-- Search RPC: Postgres FTS + pg_trgm typo tolerance + 30-day lowest price
CREATE OR REPLACE FUNCTION public.search_products(
  p_query text DEFAULT NULL,
  p_category_slug text DEFAULT NULL,
  p_brand_slug text DEFAULT NULL,
  p_min_price_paise bigint DEFAULT NULL,
  p_max_price_paise bigint DEFAULT NULL,
  p_min_rating numeric DEFAULT NULL,
  p_origin text DEFAULT NULL,
  p_in_stock_only boolean DEFAULT false,
  p_sort text DEFAULT 'relevance',
  p_limit integer DEFAULT 24,
  p_offset integer DEFAULT 0
)
RETURNS TABLE (
  product_id uuid,
  slug text,
  title text,
  brand_name text,
  category_slug text,
  country_of_origin char(2),
  rating_avg numeric,
  rating_count integer,
  listing_id uuid,
  price_paise bigint,
  mrp_paise bigint,
  lowest_30d_paise bigint,
  available_stock integer,
  image_path text,
  total_count bigint
)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  WITH active_offers AS (
    SELECT DISTINCT ON (p.id)
      p.id AS product_id,
      p.slug,
      p.title,
      b.name AS brand_name,
      b.slug AS brand_slug,
      c.slug AS category_slug,
      p.country_of_origin,
      p.rating_avg,
      p.rating_count,
      p.created_at,
      l.id AS listing_id,
      l.price_paise,
      l.mrp_paise,
      COALESCE((
        SELECT MIN(ph.price_paise)
        FROM public.price_history ph
        WHERE ph.listing_id = l.id
          AND ph.effective_from >= now() - interval '30 days'
      ), l.price_paise) AS lowest_30d_paise,
      COALESCE((
        SELECT SUM(inv.on_hand - inv.reserved)::integer
        FROM public.inventory inv
        WHERE inv.listing_id = l.id
      ), 0) AS available_stock,
      (
        SELECT pm.path
        FROM public.product_media pm
        WHERE pm.product_id = p.id
        ORDER BY pm.sort ASC
        LIMIT 1
      ) AS image_path,
      CASE
        WHEN NULLIF(trim(COALESCE(p_query, '')), '') IS NULL THEN 1.0
        ELSE (
          ts_rank(p.search_vector, websearch_to_tsquery('english', p_query)) * 2.0 +
          extensions.similarity(p.title, p_query)
        )
      END AS relevance_score
    FROM public.products p
    JOIN public.brands b ON b.id = p.brand_id
    JOIN public.categories c ON c.id = p.category_id
    JOIN public.product_variants pv ON pv.product_id = p.id AND pv.is_active = true
    JOIN public.listings l ON l.variant_id = pv.id AND l.status = 'active'
    JOIN public.sellers s ON s.id = l.seller_id AND s.status = 'active' AND s.kyc_status = 'verified'
    WHERE p.status = 'approved'
      AND (p_category_slug IS NULL OR c.slug = p_category_slug)
      AND (p_brand_slug IS NULL OR b.slug = p_brand_slug)
      AND (p_min_price_paise IS NULL OR l.price_paise >= p_min_price_paise)
      AND (p_max_price_paise IS NULL OR l.price_paise <= p_max_price_paise)
      AND (p_min_rating IS NULL OR p.rating_avg >= p_min_rating)
      AND (p_origin IS NULL OR p.country_of_origin = upper(p_origin))
      AND (
        NULLIF(trim(COALESCE(p_query, '')), '') IS NULL
        OR p.search_vector @@ websearch_to_tsquery('english', p_query)
        OR extensions.similarity(p.title, p_query) > 0.2
        OR p.title ILIKE '%' || trim(p_query) || '%'
      )
    ORDER BY p.id, l.price_paise ASC
  ),
  filtered AS (
    SELECT * FROM active_offers
    WHERE (NOT p_in_stock_only OR available_stock > 0)
  ),
  counted AS (
    SELECT *, COUNT(*) OVER () AS total_count FROM filtered
  )
  SELECT
    product_id, slug, title, brand_name, category_slug, country_of_origin,
    rating_avg, rating_count, listing_id, price_paise, mrp_paise, lowest_30d_paise,
    available_stock, image_path, total_count
  FROM counted
  ORDER BY
    CASE WHEN p_sort = 'price_asc' THEN price_paise END ASC NULLS LAST,
    CASE WHEN p_sort = 'price_desc' THEN price_paise END DESC NULLS LAST,
    CASE WHEN p_sort = 'rating' THEN rating_avg END DESC NULLS LAST,
    CASE WHEN p_sort = 'newest' THEN created_at END DESC NULLS LAST,
    relevance_score DESC
  LIMIT GREATEST(1, LEAST(p_limit, 60))
  OFFSET GREATEST(0, p_offset);
$$;

REVOKE EXECUTE ON FUNCTION public.search_products(text, text, text, bigint, bigint, numeric, text, boolean, text, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_products(text, text, text, bigint, bigint, numeric, text, boolean, text, integer, integer) TO anon, authenticated;
