-- Phase 2: Identity, Roles, Profiles, Addresses, Consents, Data Requests, Audit Logs & Base RLS

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated, supabase_auth_admin;

-- Shared updated_at trigger function
CREATE OR REPLACE FUNCTION private.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION private.set_updated_at() FROM PUBLIC, anon, authenticated;

-- Application Roles
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'app_role' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.app_role AS ENUM (
      'guest',
      'customer',
      'seller_owner',
      'seller_ops',
      'seller_catalog',
      'super_admin',
      'admin_catalog',
      'admin_finance',
      'admin_marketing',
      'admin_support',
      'delivery_partner',
      'hub_staff'
    );
  END IF;
END
$$;

-- 1. Profiles (1:1 with auth.users)
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text,
  phone text,
  avatar_path text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'deleted')),
  locale text NOT NULL DEFAULT 'en-IN' CHECK (locale IN ('en-IN', 'hi-IN', 'te-IN')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX profiles_phone_unique_idx
  ON public.profiles (phone)
  WHERE phone IS NOT NULL;

CREATE TRIGGER set_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- 2. User Roles
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  granted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_roles_user_role_unique UNIQUE (user_id, role),
  CONSTRAINT user_roles_no_guest CHECK (role <> 'guest')
);

CREATE INDEX user_roles_user_id_idx ON public.user_roles (user_id);
CREATE INDEX user_roles_role_idx ON public.user_roles (role);

CREATE TRIGGER set_user_roles_updated_at
  BEFORE UPDATE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- 3. Addresses
CREATE TABLE public.addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) >= 2),
  phone text NOT NULL CHECK (phone ~ '^[6-9][0-9]{9}$'),
  line1 text NOT NULL CHECK (char_length(trim(line1)) >= 3),
  line2 text,
  landmark text,
  city text NOT NULL CHECK (char_length(trim(city)) >= 2),
  state_code char(2) NOT NULL CHECK (state_code ~ '^[A-Z]{2}$'),
  pincode char(6) NOT NULL CHECK (pincode ~ '^[1-9][0-9]{5}$'),
  lat numeric(9,6),
  lng numeric(9,6),
  type text NOT NULL DEFAULT 'home' CHECK (type IN ('home', 'work', 'other')),
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX addresses_user_id_idx ON public.addresses (user_id);
CREATE UNIQUE INDEX addresses_one_default_per_user_idx
  ON public.addresses (user_id)
  WHERE is_default = true;

CREATE TRIGGER set_addresses_updated_at
  BEFORE UPDATE ON public.addresses
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- 4. Consents (DPDP Act compliance)
CREATE TABLE public.consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  purpose text NOT NULL CHECK (purpose IN ('terms_privacy', 'marketing_email', 'marketing_sms', 'abandoned_cart', 'own_brand_promo')),
  granted boolean NOT NULL,
  version text NOT NULL DEFAULT 'v1',
  at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT consents_user_purpose_unique UNIQUE (user_id, purpose)
);

CREATE INDEX consents_user_id_idx ON public.consents (user_id);

CREATE TRIGGER set_consents_updated_at
  BEFORE UPDATE ON public.consents
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- 5. Data Requests (Access, Correction, Deletion)
CREATE TABLE public.data_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('access', 'correction', 'deletion')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_review', 'completed', 'rejected')),
  notes text,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX data_requests_user_id_idx ON public.data_requests (user_id);
CREATE INDEX data_requests_status_idx ON public.data_requests (status);

CREATE TRIGGER set_data_requests_updated_at
  BEFORE UPDATE ON public.data_requests
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- 6. Audit Logs (Append-only)
CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role text,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  reason text,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX audit_logs_actor_id_idx ON public.audit_logs (actor_id);
CREATE INDEX audit_logs_entity_idx ON public.audit_logs (entity_type, entity_id);
CREATE INDEX audit_logs_created_at_idx ON public.audit_logs (created_at DESC);

-- Private RLS helper functions (always check caller's auth.uid() directly)
CREATE OR REPLACE FUNCTION private.has_role(required_roles public.app_role[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = (SELECT auth.uid())
      AND ur.role = ANY(required_roles)
  );
$$;

CREATE OR REPLACE FUNCTION private.is_aal2()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT COALESCE((SELECT auth.jwt() ->> 'aal') = 'aal2', false);
$$;

CREATE OR REPLACE FUNCTION private.is_admin_aal2(required_roles public.app_role[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT private.is_aal2() AND private.has_role(required_roles);
$$;

REVOKE EXECUTE ON FUNCTION private.has_role(public.app_role[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.has_role(public.app_role[]) TO authenticated;

REVOKE EXECUTE ON FUNCTION private.is_aal2() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_aal2() TO authenticated;

REVOKE EXECUTE ON FUNCTION private.is_admin_aal2(public.app_role[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_admin_aal2(public.app_role[]) TO authenticated;

-- Trigger: auto-create profile + default customer role on signup
CREATE OR REPLACE FUNCTION private.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone)
  VALUES (
    NEW.id,
    NULLIF(trim(COALESCE(NEW.raw_user_meta_data ->> 'full_name', '')), ''),
    NULLIF(trim(COALESCE(NEW.phone, '')), '')
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'customer'::public.app_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION private.handle_new_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION private.handle_new_user();

-- Custom Access Token Hook: enriches app_metadata.app_roles from user_roles (never user_metadata)
CREATE OR REPLACE FUNCTION private.custom_access_token_hook(event jsonb)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  claims jsonb;
  roles_json jsonb;
  target_user_id uuid;
BEGIN
  target_user_id := (event ->> 'user_id')::uuid;
  claims := COALESCE(event -> 'claims', '{}'::jsonb);

  SELECT COALESCE(jsonb_agg(ur.role::text ORDER BY ur.role::text), '["customer"]'::jsonb)
  INTO roles_json
  FROM public.user_roles ur
  WHERE ur.user_id = target_user_id;

  claims := jsonb_set(
    claims,
    '{app_metadata}',
    COALESCE(claims -> 'app_metadata', '{}'::jsonb) || jsonb_build_object('app_roles', roles_json),
    true
  );

  RETURN jsonb_set(event, '{claims}', claims, true);
END;
$$;

REVOKE EXECUTE ON FUNCTION private.custom_access_token_hook(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.custom_access_token_hook(jsonb) TO supabase_auth_admin;

-- Enable RLS & set explicit GRANTs on every table
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.data_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.profiles, public.user_roles, public.addresses, public.consents, public.data_requests, public.audit_logs FROM PUBLIC, anon, authenticated;

-- Profiles grants & policies (column-level UPDATE prevents status self-modification)
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (full_name, phone, avatar_path, locale) ON public.profiles TO authenticated;

CREATE POLICY "profiles_select_own_or_admin"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    (SELECT auth.uid()) = id
    OR (SELECT private.is_admin_aal2(ARRAY['super_admin', 'admin_support', 'admin_finance']::public.app_role[]))
  );

CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

-- User Roles grants & policies (no direct client writes)
GRANT SELECT ON public.user_roles TO authenticated;

CREATE POLICY "user_roles_select_own_or_super_admin"
  ON public.user_roles FOR SELECT
  TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    OR (SELECT private.is_admin_aal2(ARRAY['super_admin']::public.app_role[]))
  );

-- Addresses grants & policies
GRANT SELECT, INSERT, UPDATE, DELETE ON public.addresses TO authenticated;

CREATE POLICY "addresses_select_own_or_support"
  ON public.addresses FOR SELECT
  TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    OR (SELECT private.is_admin_aal2(ARRAY['super_admin', 'admin_support']::public.app_role[]))
  );

CREATE POLICY "addresses_insert_own"
  ON public.addresses FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "addresses_update_own"
  ON public.addresses FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "addresses_delete_own"
  ON public.addresses FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- Consents grants & policies
GRANT SELECT, INSERT, UPDATE ON public.consents TO authenticated;

CREATE POLICY "consents_select_own_or_admin"
  ON public.consents FOR SELECT
  TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    OR (SELECT private.is_admin_aal2(ARRAY['super_admin', 'admin_support']::public.app_role[]))
  );

CREATE POLICY "consents_insert_own"
  ON public.consents FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "consents_update_own"
  ON public.consents FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- Data Requests grants & policies (column-level INSERT prevents setting status/resolved_at)
GRANT SELECT ON public.data_requests TO authenticated;
GRANT INSERT (user_id, type, notes) ON public.data_requests TO authenticated;

CREATE POLICY "data_requests_select_own_or_support"
  ON public.data_requests FOR SELECT
  TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    OR (SELECT private.is_admin_aal2(ARRAY['super_admin', 'admin_support']::public.app_role[]))
  );

CREATE POLICY "data_requests_insert_own"
  ON public.data_requests FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- Audit Logs grants & policies (super_admin read only, append-only via service_role/RPC)
GRANT SELECT ON public.audit_logs TO authenticated;

CREATE POLICY "audit_logs_select_super_admin"
  ON public.audit_logs FOR SELECT
  TO authenticated
  USING ((SELECT private.is_admin_aal2(ARRAY['super_admin']::public.app_role[])));

-- Storage bucket: avatars (public read, owner folder write/upsert/delete)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'avatars',
  'avatars',
  true,
  2097152,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "avatars_public_read"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'avatars');

CREATE POLICY "avatars_owner_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

CREATE POLICY "avatars_owner_update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  )
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

CREATE POLICY "avatars_owner_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );
