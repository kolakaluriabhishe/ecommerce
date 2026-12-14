-- Phase 3: Sellers, KYC, Catalogue, Variants, Listings, Inventory, Price History & Admin Moderation

CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

-- 1. Commission Plans
CREATE TABLE public.commission_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  default_rate_bps integer NOT NULL CHECK (default_rate_bps >= 0 AND default_rate_bps <= 5000),
  fixed_fee_paise bigint NOT NULL DEFAULT 0 CHECK (fixed_fee_paise >= 0),
  tcs_rate_bps integer NOT NULL DEFAULT 100 CHECK (tcs_rate_bps >= 0 AND tcs_rate_bps <= 500),
  fee_gst_bps integer NOT NULL DEFAULT 1800 CHECK (fee_gst_bps >= 0 AND fee_gst_bps <= 2800),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_commission_plans_updated_at
  BEFORE UPDATE ON public.commission_plans
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

INSERT INTO public.commission_plans (name, default_rate_bps, fixed_fee_paise, tcs_rate_bps, fee_gst_bps)
VALUES ('Standard Marketplace Plan', 800, 1000, 100, 1800)
ON CONFLICT (name) DO NOTHING;

-- 2. Sellers
CREATE TABLE public.sellers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  legal_name text NOT NULL CHECK (char_length(trim(legal_name)) >= 2),
  display_name text NOT NULL CHECK (char_length(trim(display_name)) >= 2),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  gstin text CHECK (gstin IS NULL OR gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$'),
  msme_no text,
  pan_masked text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending', 'active', 'suspended')),
  kyc_status text NOT NULL DEFAULT 'draft' CHECK (kyc_status IN ('draft', 'submitted', 'verified', 'rejected')),
  kyc_rejection_reason text,
  commission_plan_id uuid REFERENCES public.commission_plans(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX sellers_owner_id_idx ON public.sellers (owner_id);
CREATE INDEX sellers_commission_plan_id_idx ON public.sellers (commission_plan_id);
CREATE INDEX sellers_status_idx ON public.sellers (status, kyc_status);

CREATE TRIGGER set_sellers_updated_at
  BEFORE UPDATE ON public.sellers
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- 3. Seller Public Profiles (India compliance disclosure)
CREATE TABLE public.seller_public_profiles (
  seller_id uuid PRIMARY KEY REFERENCES public.sellers(id) ON DELETE CASCADE,
  display_name text NOT NULL,
  slug text NOT NULL UNIQUE,
  gstin text,
  msme_no text,
  support_website text,
  support_email text,
  rating_avg numeric(3,2) NOT NULL DEFAULT 0.00,
  rating_count integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_seller_public_profiles_updated_at
  BEFORE UPDATE ON public.seller_public_profiles
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- 4. Seller Members
CREATE TABLE public.seller_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES public.sellers(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('seller_owner', 'seller_ops', 'seller_catalog')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('invited', 'active', 'revoked')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT seller_members_unique UNIQUE (seller_id, user_id)
);

CREATE INDEX seller_members_seller_id_idx ON public.seller_members (seller_id);
CREATE INDEX seller_members_user_id_idx ON public.seller_members (user_id);

CREATE TRIGGER set_seller_members_updated_at
  BEFORE UPDATE ON public.seller_members
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- Private seller membership helper
CREATE OR REPLACE FUNCTION private.is_seller_member(
  p_seller_id uuid,
  p_roles text[] DEFAULT ARRAY['seller_owner', 'seller_ops', 'seller_catalog']
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.seller_members sm
    WHERE sm.seller_id = p_seller_id
      AND sm.user_id = (SELECT auth.uid())
      AND sm.status = 'active'
      AND sm.role = ANY(p_roles)
  );
$$;

REVOKE EXECUTE ON FUNCTION private.is_seller_member(uuid, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_seller_member(uuid, text[]) TO authenticated;

-- Auto-insert owner into seller_members on seller creation
CREATE OR REPLACE FUNCTION private.handle_new_seller()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.seller_members (seller_id, user_id, role, status)
  VALUES (NEW.id, NEW.owner_id, 'seller_owner', 'active')
  ON CONFLICT (seller_id, user_id) DO NOTHING;

  INSERT INTO public.seller_public_profiles (seller_id, display_name, slug, gstin, msme_no, is_active)
  VALUES (NEW.id, NEW.display_name, NEW.slug, NEW.gstin, NEW.msme_no, false)
  ON CONFLICT (seller_id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION private.handle_new_seller() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER on_seller_created
  AFTER INSERT ON public.sellers
  FOR EACH ROW EXECUTE FUNCTION private.handle_new_seller();

-- 5. Seller Documents
CREATE TABLE public.seller_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES public.sellers(id) ON DELETE CASCADE,
  doc_type text NOT NULL CHECK (doc_type IN ('gstin', 'pan', 'cancelled_cheque', 'msme', 'brand_auth')),
  storage_path text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
  rejection_reason text,
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX seller_documents_seller_id_idx ON public.seller_documents (seller_id);
CREATE INDEX seller_documents_reviewed_by_idx ON public.seller_documents (reviewed_by);

CREATE TRIGGER set_seller_documents_updated_at
  BEFORE UPDATE ON public.seller_documents
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- 6. Seller Bank Accounts
CREATE TABLE public.seller_bank_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES public.sellers(id) ON DELETE CASCADE,
  account_holder text NOT NULL,
  account_no_masked text NOT NULL,
  ifsc text NOT NULL CHECK (ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  provider_account_id text,
  is_primary boolean NOT NULL DEFAULT true,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX seller_bank_accounts_seller_id_idx ON public.seller_bank_accounts (seller_id);

CREATE TRIGGER set_seller_bank_accounts_updated_at
  BEFORE UPDATE ON public.seller_bank_accounts
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- 7. Pickup Locations
CREATE TABLE public.pickup_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES public.sellers(id) ON DELETE CASCADE,
  label text NOT NULL,
  contact_name text NOT NULL,
  phone text NOT NULL CHECK (phone ~ '^[6-9][0-9]{9}$'),
  line1 text NOT NULL,
  line2 text,
  city text NOT NULL,
  state_code char(2) NOT NULL CHECK (state_code ~ '^[A-Z]{2}$'),
  pincode char(6) NOT NULL CHECK (pincode ~ '^[1-9][0-9]{5}$'),
  lat numeric(9,6),
  lng numeric(9,6),
  is_default boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX pickup_locations_seller_id_idx ON public.pickup_locations (seller_id);

CREATE TRIGGER set_pickup_locations_updated_at
  BEFORE UPDATE ON public.pickup_locations
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- 8. Categories, Attributes, Brands, Return Policies
CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  name text NOT NULL,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  path text NOT NULL DEFAULT '',
  image_path text,
  sort integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX categories_parent_id_idx ON public.categories (parent_id);

CREATE TRIGGER set_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.attributes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  data_type text NOT NULL CHECK (data_type IN ('text', 'number', 'boolean', 'enum')),
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_filterable boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_attributes_updated_at
  BEFORE UPDATE ON public.attributes
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.category_attributes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  attribute_id uuid NOT NULL REFERENCES public.attributes(id) ON DELETE CASCADE,
  is_required boolean NOT NULL DEFAULT false,
  is_variant_axis boolean NOT NULL DEFAULT false,
  sort integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT category_attributes_unique UNIQUE (category_id, attribute_id)
);

CREATE INDEX category_attributes_category_id_idx ON public.category_attributes (category_id);
CREATE INDEX category_attributes_attribute_id_idx ON public.category_attributes (attribute_id);

CREATE TRIGGER set_category_attributes_updated_at
  BEFORE UPDATE ON public.category_attributes
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.brands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  logo_path text,
  is_verified boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_brands_updated_at
  BEFORE UPDATE ON public.brands
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.return_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  window_days integer NOT NULL CHECK (window_days >= 0 AND window_days <= 30),
  is_returnable boolean NOT NULL DEFAULT true,
  is_replaceable boolean NOT NULL DEFAULT true,
  conditions text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_return_policies_updated_at
  BEFORE UPDATE ON public.return_policies
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

INSERT INTO public.return_policies (name, window_days, is_returnable, is_replaceable, conditions)
VALUES
  ('7-Day Easy Return & Replacement', 7, true, true, 'Original packaging, tags, and invoice required.'),
  ('10-Day Brand Replacement Only', 10, false, true, 'Eligible for replacement against manufacturing defects.'),
  ('Non-Returnable Essential', 0, false, false, 'Hygiene/perishable item; non-returnable unless damaged on arrival.')
ON CONFLICT (name) DO NOTHING;

-- 9. Products, Variants, Media
CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  brand_id uuid NOT NULL REFERENCES public.brands(id) ON DELETE RESTRICT,
  proposed_by_seller_id uuid REFERENCES public.sellers(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (char_length(trim(title)) >= 3),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  description text NOT NULL DEFAULT '',
  highlights jsonb NOT NULL DEFAULT '[]'::jsonb,
  specs jsonb NOT NULL DEFAULT '{}'::jsonb,
  country_of_origin char(2) NOT NULL DEFAULT 'IN' CHECK (country_of_origin ~ '^[A-Z]{2}$'),
  importer_details text,
  warranty text,
  return_policy_id uuid REFERENCES public.return_policies(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending_review', 'approved', 'rejected', 'archived')),
  rating_avg numeric(3,2) NOT NULL DEFAULT 0.00,
  rating_count integer NOT NULL DEFAULT 0,
  search_vector tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(description, '')), 'B')
  ) STORED,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX products_category_id_idx ON public.products (category_id);
CREATE INDEX products_brand_id_idx ON public.products (brand_id);
CREATE INDEX products_proposed_by_seller_id_idx ON public.products (proposed_by_seller_id);
CREATE INDEX products_status_idx ON public.products (status);
CREATE INDEX products_search_vector_gin_idx ON public.products USING gin (search_vector);
CREATE INDEX products_title_trgm_idx ON public.products USING gin (title extensions.gin_trgm_ops);

CREATE TRIGGER set_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  options jsonb NOT NULL DEFAULT '{}'::jsonb,
  barcode text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX product_variants_product_id_idx ON public.product_variants (product_id);

CREATE TRIGGER set_product_variants_updated_at
  BEFORE UPDATE ON public.product_variants
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.product_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id uuid REFERENCES public.product_variants(id) ON DELETE SET NULL,
  path text NOT NULL,
  type text NOT NULL DEFAULT 'image' CHECK (type IN ('image', 'video')),
  alt text NOT NULL DEFAULT '',
  sort integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX product_media_product_id_idx ON public.product_media (product_id);
CREATE INDEX product_media_variant_id_idx ON public.product_media (variant_id);

CREATE TRIGGER set_product_media_updated_at
  BEFORE UPDATE ON public.product_media
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- 10. Listings, Inventory, Movements, Price History
CREATE TABLE public.listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES public.sellers(id) ON DELETE CASCADE,
  variant_id uuid NOT NULL REFERENCES public.product_variants(id) ON DELETE RESTRICT,
  sku text NOT NULL,
  mrp_paise bigint NOT NULL CHECK (mrp_paise > 0),
  price_paise bigint NOT NULL CHECK (price_paise > 0 AND price_paise <= mrp_paise),
  gst_rate_bps integer NOT NULL CHECK (gst_rate_bps IN (0, 500, 1200, 1800, 2800)),
  hsn text NOT NULL CHECK (char_length(trim(hsn)) >= 4),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending_review', 'active', 'paused', 'rejected')),
  best_before date,
  dispatch_days integer NOT NULL DEFAULT 2 CHECK (dispatch_days >= 0 AND dispatch_days <= 30),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT listings_seller_variant_unique UNIQUE (seller_id, variant_id)
);

CREATE INDEX listings_seller_id_idx ON public.listings (seller_id);
CREATE INDEX listings_variant_id_idx ON public.listings (variant_id);
CREATE INDEX listings_status_price_idx ON public.listings (status, price_paise);

CREATE TRIGGER set_listings_updated_at
  BEFORE UPDATE ON public.listings
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.inventory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  location_id uuid NOT NULL REFERENCES public.pickup_locations(id) ON DELETE RESTRICT,
  on_hand integer NOT NULL DEFAULT 0 CHECK (on_hand >= 0),
  reserved integer NOT NULL DEFAULT 0 CHECK (reserved >= 0 AND reserved <= on_hand),
  low_stock_at integer NOT NULL DEFAULT 5 CHECK (low_stock_at >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT inventory_listing_location_unique UNIQUE (listing_id, location_id)
);

CREATE INDEX inventory_listing_id_idx ON public.inventory (listing_id);
CREATE INDEX inventory_location_id_idx ON public.inventory (location_id);

CREATE TRIGGER set_inventory_updated_at
  BEFORE UPDATE ON public.inventory
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.inventory_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inventory_id uuid NOT NULL REFERENCES public.inventory(id) ON DELETE CASCADE,
  delta_on_hand integer NOT NULL DEFAULT 0,
  delta_reserved integer NOT NULL DEFAULT 0,
  reason text NOT NULL,
  ref_type text,
  ref_id uuid,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX inventory_movements_inventory_id_idx ON public.inventory_movements (inventory_id);
CREATE INDEX inventory_movements_actor_id_idx ON public.inventory_movements (actor_id);

CREATE TABLE public.price_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  price_paise bigint NOT NULL CHECK (price_paise > 0),
  mrp_paise bigint NOT NULL CHECK (mrp_paise > 0),
  effective_from timestamptz NOT NULL DEFAULT now(),
  effective_to timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX price_history_listing_effective_idx ON public.price_history (listing_id, effective_from DESC);

-- Automatic price_history tracking trigger for 30-day lowest price compliance
CREATE OR REPLACE FUNCTION private.track_listing_price_history()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.price_history (listing_id, price_paise, mrp_paise, effective_from)
    VALUES (NEW.id, NEW.price_paise, NEW.mrp_paise, now());
  ELSIF TG_OP = 'UPDATE' AND (NEW.price_paise IS DISTINCT FROM OLD.price_paise OR NEW.mrp_paise IS DISTINCT FROM OLD.mrp_paise) THEN
    UPDATE public.price_history
    SET effective_to = now()
    WHERE listing_id = NEW.id AND effective_to IS NULL;

    INSERT INTO public.price_history (listing_id, price_paise, mrp_paise, effective_from)
    VALUES (NEW.id, NEW.price_paise, NEW.mrp_paise, now());
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION private.track_listing_price_history() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER on_listing_price_change
  AFTER INSERT OR UPDATE ON public.listings
  FOR EACH ROW EXECUTE FUNCTION private.track_listing_price_history();

-- Admin Moderation & KYC RPCs (aal2 enforced in DB)
CREATE OR REPLACE FUNCTION public.admin_review_seller(
  p_seller_id uuid,
  p_kyc_status text,
  p_status text,
  p_reason text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_seller public.sellers%ROWTYPE;
BEGIN
  IF NOT private.is_admin_aal2(ARRAY['super_admin', 'admin_finance']::public.app_role[]) THEN
    RAISE EXCEPTION 'Forbidden: requires admin_finance or super_admin with MFA (aal2)' USING ERRCODE = '42501';
  END IF;

  IF p_kyc_status NOT IN ('verified', 'rejected', 'submitted') THEN
    RAISE EXCEPTION 'Invalid kyc_status: %', p_kyc_status;
  END IF;
  IF p_status NOT IN ('active', 'suspended', 'pending') THEN
    RAISE EXCEPTION 'Invalid status: %', p_status;
  END IF;

  SELECT * INTO v_seller FROM public.sellers WHERE id = p_seller_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Seller not found';
  END IF;

  UPDATE public.sellers
  SET kyc_status = p_kyc_status,
      status = p_status,
      kyc_rejection_reason = CASE WHEN p_kyc_status = 'rejected' THEN p_reason ELSE NULL END
  WHERE id = p_seller_id;

  UPDATE public.seller_public_profiles
  SET is_active = (p_status = 'active' AND p_kyc_status = 'verified'),
      display_name = v_seller.display_name,
      gstin = v_seller.gstin,
      msme_no = v_seller.msme_no
  WHERE seller_id = p_seller_id;

  IF p_kyc_status = 'verified' AND p_status = 'active' THEN
    INSERT INTO public.user_roles (user_id, role, granted_by)
    VALUES (v_seller.owner_id, 'seller_owner'::public.app_role, (SELECT auth.uid()))
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;

  INSERT INTO public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, reason, before_data, after_data)
  VALUES (
    (SELECT auth.uid()),
    'admin',
    'admin_review_seller',
    'sellers',
    p_seller_id::text,
    p_reason,
    jsonb_build_object('status', v_seller.status, 'kyc_status', v_seller.kyc_status),
    jsonb_build_object('status', p_status, 'kyc_status', p_kyc_status)
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_review_seller(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_review_seller(uuid, text, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_moderate_listing(
  p_listing_id uuid,
  p_listing_status text,
  p_product_status text DEFAULT NULL,
  p_reason text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_listing public.listings%ROWTYPE;
  v_product_id uuid;
BEGIN
  IF NOT private.is_admin_aal2(ARRAY['super_admin', 'admin_catalog']::public.app_role[]) THEN
    RAISE EXCEPTION 'Forbidden: requires admin_catalog or super_admin with MFA (aal2)' USING ERRCODE = '42501';
  END IF;

  IF p_listing_status NOT IN ('active', 'paused', 'rejected', 'pending_review') THEN
    RAISE EXCEPTION 'Invalid listing status';
  END IF;

  SELECT * INTO v_listing FROM public.listings WHERE id = p_listing_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Listing not found';
  END IF;

  UPDATE public.listings SET status = p_listing_status WHERE id = p_listing_id;

  IF p_product_status IS NOT NULL THEN
    IF p_product_status NOT IN ('approved', 'rejected', 'pending_review', 'archived') THEN
      RAISE EXCEPTION 'Invalid product status';
    END IF;
    SELECT product_id INTO v_product_id FROM public.product_variants WHERE id = v_listing.variant_id;
    UPDATE public.products SET status = p_product_status WHERE id = v_product_id;
  END IF;

  INSERT INTO public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, reason, before_data, after_data)
  VALUES (
    (SELECT auth.uid()),
    'admin',
    'admin_moderate_listing',
    'listings',
    p_listing_id::text,
    p_reason,
    jsonb_build_object('status', v_listing.status),
    jsonb_build_object('status', p_listing_status, 'product_status', p_product_status)
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_moderate_listing(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_moderate_listing(uuid, text, text, text) TO authenticated;

-- Enable RLS on every Phase 3 table
ALTER TABLE public.commission_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sellers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_public_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_bank_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pickup_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attributes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.category_attributes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.return_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_history ENABLE ROW LEVEL SECURITY;

-- Revoke default privileges and grant explicitly
REVOKE ALL ON public.commission_plans, public.sellers, public.seller_public_profiles,
  public.seller_members, public.seller_documents, public.seller_bank_accounts,
  public.pickup_locations, public.categories, public.attributes, public.category_attributes,
  public.brands, public.return_policies, public.products, public.product_variants,
  public.product_media, public.listings, public.inventory, public.inventory_movements,
  public.price_history FROM PUBLIC, anon, authenticated;

-- Public catalogue read grants
GRANT SELECT ON public.seller_public_profiles, public.categories, public.attributes,
  public.category_attributes, public.brands, public.return_policies, public.products,
  public.product_variants, public.product_media, public.listings, public.inventory,
  public.price_history, public.commission_plans TO anon, authenticated;

-- Authenticated seller write grants (column-restricted for protected status/kyc/plan columns!)
GRANT SELECT ON public.sellers, public.seller_members, public.seller_documents,
  public.seller_bank_accounts, public.pickup_locations, public.inventory_movements TO authenticated;

GRANT INSERT (owner_id, legal_name, display_name, slug, gstin, msme_no, pan_masked) ON public.sellers TO authenticated;
GRANT UPDATE (legal_name, display_name, gstin, msme_no, pan_masked) ON public.sellers TO authenticated;

GRANT INSERT (display_name, slug, gstin, msme_no, support_website, support_email) ON public.seller_public_profiles TO authenticated;
GRANT UPDATE (display_name, support_website, support_email) ON public.seller_public_profiles TO authenticated;

GRANT INSERT, UPDATE, DELETE ON public.seller_members, public.seller_documents,
  public.seller_bank_accounts, public.pickup_locations TO authenticated;

GRANT INSERT (category_id, brand_id, proposed_by_seller_id, title, slug, description, highlights, specs, country_of_origin, importer_details, warranty, return_policy_id) ON public.products TO authenticated;
GRANT UPDATE (title, description, highlights, specs, country_of_origin, importer_details, warranty, return_policy_id) ON public.products TO authenticated;

GRANT INSERT, UPDATE ON public.product_variants, public.product_media TO authenticated;
GRANT DELETE ON public.product_media TO authenticated;

GRANT INSERT (seller_id, variant_id, sku, mrp_paise, price_paise, gst_rate_bps, hsn, best_before, dispatch_days) ON public.listings TO authenticated;
GRANT UPDATE (sku, mrp_paise, price_paise, gst_rate_bps, hsn, best_before, dispatch_days) ON public.listings TO authenticated;

GRANT INSERT (listing_id, location_id, on_hand, low_stock_at) ON public.inventory TO authenticated;
GRANT UPDATE (on_hand, low_stock_at) ON public.inventory TO authenticated;

GRANT INSERT (inventory_id, delta_on_hand, reason, ref_type, ref_id, actor_id) ON public.inventory_movements TO authenticated;

-- Admin catalogue management grants (protected by aal2 policies)
GRANT INSERT, UPDATE, DELETE ON public.categories, public.attributes, public.category_attributes, public.brands, public.return_policies, public.commission_plans TO authenticated;

-- Policies
CREATE POLICY "commission_plans_read" ON public.commission_plans FOR SELECT TO anon, authenticated USING (is_active = true OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_finance']::public.app_role[])));
CREATE POLICY "commission_plans_admin_write" ON public.commission_plans FOR ALL TO authenticated USING ((SELECT private.is_admin_aal2(ARRAY['super_admin','admin_finance']::public.app_role[]))) WITH CHECK ((SELECT private.is_admin_aal2(ARRAY['super_admin','admin_finance']::public.app_role[])));

CREATE POLICY "sellers_select" ON public.sellers FOR SELECT TO authenticated USING (owner_id = (SELECT auth.uid()) OR (SELECT private.is_seller_member(id)) OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_finance','admin_catalog','admin_support']::public.app_role[])));
CREATE POLICY "sellers_insert_own" ON public.sellers FOR INSERT TO authenticated WITH CHECK (owner_id = (SELECT auth.uid()));
CREATE POLICY "sellers_update_owner" ON public.sellers FOR UPDATE TO authenticated USING (owner_id = (SELECT auth.uid())) WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY "seller_public_profiles_read" ON public.seller_public_profiles FOR SELECT TO anon, authenticated USING (is_active = true OR (SELECT private.is_seller_member(seller_id)) OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_finance','admin_catalog']::public.app_role[])));
CREATE POLICY "seller_public_profiles_owner_write" ON public.seller_public_profiles FOR UPDATE TO authenticated USING ((SELECT private.is_seller_member(seller_id, ARRAY['seller_owner']))) WITH CHECK ((SELECT private.is_seller_member(seller_id, ARRAY['seller_owner'])));

CREATE POLICY "seller_members_select" ON public.seller_members FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()) OR (SELECT private.is_seller_member(seller_id)) OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_finance']::public.app_role[])));
CREATE POLICY "seller_members_owner_manage" ON public.seller_members FOR ALL TO authenticated USING ((SELECT private.is_seller_member(seller_id, ARRAY['seller_owner']))) WITH CHECK ((SELECT private.is_seller_member(seller_id, ARRAY['seller_owner'])));

CREATE POLICY "seller_documents_select" ON public.seller_documents FOR SELECT TO authenticated USING ((SELECT private.is_seller_member(seller_id, ARRAY['seller_owner'])) OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_finance']::public.app_role[])));
CREATE POLICY "seller_documents_owner_write" ON public.seller_documents FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_seller_member(seller_id, ARRAY['seller_owner'])));
CREATE POLICY "seller_documents_owner_update" ON public.seller_documents FOR UPDATE TO authenticated USING ((SELECT private.is_seller_member(seller_id, ARRAY['seller_owner']))) WITH CHECK ((SELECT private.is_seller_member(seller_id, ARRAY['seller_owner'])));

CREATE POLICY "seller_bank_accounts_select" ON public.seller_bank_accounts FOR SELECT TO authenticated USING ((SELECT private.is_seller_member(seller_id, ARRAY['seller_owner'])) OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_finance']::public.app_role[])));
CREATE POLICY "seller_bank_accounts_owner_write" ON public.seller_bank_accounts FOR ALL TO authenticated USING ((SELECT private.is_seller_member(seller_id, ARRAY['seller_owner']))) WITH CHECK ((SELECT private.is_seller_member(seller_id, ARRAY['seller_owner'])));

CREATE POLICY "pickup_locations_select" ON public.pickup_locations FOR SELECT TO authenticated USING ((SELECT private.is_seller_member(seller_id)) OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_finance','admin_support']::public.app_role[])));
CREATE POLICY "pickup_locations_owner_write" ON public.pickup_locations FOR ALL TO authenticated USING ((SELECT private.is_seller_member(seller_id, ARRAY['seller_owner','seller_ops']))) WITH CHECK ((SELECT private.is_seller_member(seller_id, ARRAY['seller_owner','seller_ops'])));

CREATE POLICY "categories_read" ON public.categories FOR SELECT TO anon, authenticated USING (is_active = true OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_catalog']::public.app_role[])));
CREATE POLICY "categories_admin" ON public.categories FOR ALL TO authenticated USING ((SELECT private.is_admin_aal2(ARRAY['super_admin','admin_catalog']::public.app_role[]))) WITH CHECK ((SELECT private.is_admin_aal2(ARRAY['super_admin','admin_catalog']::public.app_role[])));

CREATE POLICY "attributes_read" ON public.attributes FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "attributes_admin" ON public.attributes FOR ALL TO authenticated USING ((SELECT private.is_admin_aal2(ARRAY['super_admin','admin_catalog']::public.app_role[]))) WITH CHECK ((SELECT private.is_admin_aal2(ARRAY['super_admin','admin_catalog']::public.app_role[])));

CREATE POLICY "category_attributes_read" ON public.category_attributes FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "category_attributes_admin" ON public.category_attributes FOR ALL TO authenticated USING ((SELECT private.is_admin_aal2(ARRAY['super_admin','admin_catalog']::public.app_role[]))) WITH CHECK ((SELECT private.is_admin_aal2(ARRAY['super_admin','admin_catalog']::public.app_role[])));

CREATE POLICY "brands_read" ON public.brands FOR SELECT TO anon, authenticated USING (is_active = true OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_catalog']::public.app_role[])));
CREATE POLICY "brands_admin" ON public.brands FOR ALL TO authenticated USING ((SELECT private.is_admin_aal2(ARRAY['super_admin','admin_catalog']::public.app_role[]))) WITH CHECK ((SELECT private.is_admin_aal2(ARRAY['super_admin','admin_catalog']::public.app_role[])));

CREATE POLICY "return_policies_read" ON public.return_policies FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "return_policies_admin" ON public.return_policies FOR ALL TO authenticated USING ((SELECT private.is_admin_aal2(ARRAY['super_admin','admin_catalog']::public.app_role[]))) WITH CHECK ((SELECT private.is_admin_aal2(ARRAY['super_admin','admin_catalog']::public.app_role[])));

CREATE POLICY "products_read" ON public.products FOR SELECT TO anon, authenticated USING (
  status = 'approved'
  OR (proposed_by_seller_id IS NOT NULL AND (SELECT private.is_seller_member(proposed_by_seller_id)))
  OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_catalog']::public.app_role[]))
);
CREATE POLICY "products_seller_insert" ON public.products FOR INSERT TO authenticated WITH CHECK (
  (proposed_by_seller_id IS NOT NULL AND (SELECT private.is_seller_member(proposed_by_seller_id, ARRAY['seller_owner','seller_catalog'])))
  OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_catalog']::public.app_role[]))
);
CREATE POLICY "products_seller_update" ON public.products FOR UPDATE TO authenticated USING (
  (proposed_by_seller_id IS NOT NULL AND status IN ('draft','pending_review','rejected') AND (SELECT private.is_seller_member(proposed_by_seller_id, ARRAY['seller_owner','seller_catalog'])))
  OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_catalog']::public.app_role[]))
) WITH CHECK (
  (proposed_by_seller_id IS NOT NULL AND status IN ('draft','pending_review','rejected') AND (SELECT private.is_seller_member(proposed_by_seller_id, ARRAY['seller_owner','seller_catalog'])))
  OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_catalog']::public.app_role[]))
);

CREATE POLICY "product_variants_read" ON public.product_variants FOR SELECT TO anon, authenticated USING (
  EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND (p.status = 'approved' OR (p.proposed_by_seller_id IS NOT NULL AND (SELECT private.is_seller_member(p.proposed_by_seller_id))) OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_catalog']::public.app_role[]))))
);
CREATE POLICY "product_variants_write" ON public.product_variants FOR ALL TO authenticated USING (
  EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND ((p.proposed_by_seller_id IS NOT NULL AND (SELECT private.is_seller_member(p.proposed_by_seller_id, ARRAY['seller_owner','seller_catalog']))) OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_catalog']::public.app_role[]))))
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND ((p.proposed_by_seller_id IS NOT NULL AND (SELECT private.is_seller_member(p.proposed_by_seller_id, ARRAY['seller_owner','seller_catalog']))) OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_catalog']::public.app_role[]))))
);

CREATE POLICY "product_media_read" ON public.product_media FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "product_media_write" ON public.product_media FOR ALL TO authenticated USING (
  EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND ((p.proposed_by_seller_id IS NOT NULL AND (SELECT private.is_seller_member(p.proposed_by_seller_id, ARRAY['seller_owner','seller_catalog']))) OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_catalog']::public.app_role[]))))
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND ((p.proposed_by_seller_id IS NOT NULL AND (SELECT private.is_seller_member(p.proposed_by_seller_id, ARRAY['seller_owner','seller_catalog']))) OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_catalog']::public.app_role[]))))
);

CREATE POLICY "listings_read" ON public.listings FOR SELECT TO anon, authenticated USING (
  status = 'active'
  OR (SELECT private.is_seller_member(seller_id))
  OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_catalog','admin_finance']::public.app_role[]))
);
CREATE POLICY "listings_seller_insert" ON public.listings FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_seller_member(seller_id, ARRAY['seller_owner','seller_catalog'])));
CREATE POLICY "listings_seller_update" ON public.listings FOR UPDATE TO authenticated USING ((SELECT private.is_seller_member(seller_id, ARRAY['seller_owner','seller_catalog']))) WITH CHECK ((SELECT private.is_seller_member(seller_id, ARRAY['seller_owner','seller_catalog'])));

CREATE POLICY "inventory_read" ON public.inventory FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "inventory_seller_write" ON public.inventory FOR ALL TO authenticated USING (
  EXISTS (SELECT 1 FROM public.listings l WHERE l.id = listing_id AND (SELECT private.is_seller_member(l.seller_id, ARRAY['seller_owner','seller_catalog','seller_ops'])))
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.listings l WHERE l.id = listing_id AND (SELECT private.is_seller_member(l.seller_id, ARRAY['seller_owner','seller_catalog','seller_ops'])))
);

CREATE POLICY "inventory_movements_read" ON public.inventory_movements FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.inventory i JOIN public.listings l ON l.id = i.listing_id WHERE i.id = inventory_id AND (SELECT private.is_seller_member(l.seller_id)))
  OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_catalog','admin_finance']::public.app_role[]))
);
CREATE POLICY "inventory_movements_insert" ON public.inventory_movements FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM public.inventory i JOIN public.listings l ON l.id = i.listing_id WHERE i.id = inventory_id AND (SELECT private.is_seller_member(l.seller_id)))
);

CREATE POLICY "price_history_read" ON public.price_history FOR SELECT TO anon, authenticated USING (true);

-- Storage Buckets: product-media (public) & seller-documents (private)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('product-media', 'product-media', true, 10485760, ARRAY['image/jpeg','image/png','image/webp','image/avif','video/mp4']),
  ('seller-documents', 'seller-documents', false, 10485760, ARRAY['application/pdf','image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "product_media_bucket_read" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'product-media');
CREATE POLICY "product_media_bucket_seller_insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK (
  bucket_id = 'product-media'
  AND (SELECT private.is_seller_member(((storage.foldername(name))[1])::uuid, ARRAY['seller_owner','seller_catalog']))
);
CREATE POLICY "product_media_bucket_seller_update" ON storage.objects FOR UPDATE TO authenticated USING (
  bucket_id = 'product-media'
  AND (SELECT private.is_seller_member(((storage.foldername(name))[1])::uuid, ARRAY['seller_owner','seller_catalog']))
) WITH CHECK (
  bucket_id = 'product-media'
  AND (SELECT private.is_seller_member(((storage.foldername(name))[1])::uuid, ARRAY['seller_owner','seller_catalog']))
);

CREATE POLICY "seller_documents_bucket_read" ON storage.objects FOR SELECT TO authenticated USING (
  bucket_id = 'seller-documents'
  AND (
    (SELECT private.is_seller_member(((storage.foldername(name))[1])::uuid, ARRAY['seller_owner']))
    OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_finance']::public.app_role[]))
  )
);
CREATE POLICY "seller_documents_bucket_insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK (
  bucket_id = 'seller-documents'
  AND (SELECT private.is_seller_member(((storage.foldername(name))[1])::uuid, ARRAY['seller_owner']))
);
