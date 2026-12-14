-- Phase 11: Delivery Partners, Assignments, Location Pings, Hubs, Hub Scans & Quick Delivery Dark Stores

CREATE TABLE public.delivery_partners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  vehicle_type text NOT NULL CHECK (vehicle_type IN ('bike','scooter','van')),
  vehicle_number text NOT NULL,
  hub_city text NOT NULL,
  is_available boolean NOT NULL DEFAULT true,
  earnings_paise bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_delivery_partners_updated_at
  BEFORE UPDATE ON public.delivery_partners
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.delivery_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id uuid NOT NULL REFERENCES public.shipments(id) ON DELETE CASCADE,
  partner_id uuid NOT NULL REFERENCES public.delivery_partners(id) ON DELETE RESTRICT,
  type text NOT NULL DEFAULT 'forward' CHECK (type IN ('forward','reverse_pickup')),
  status text NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned','accepted','en_route','completed','failed')),
  pod_photo_path text,
  failure_reason text,
  fee_paise bigint NOT NULL DEFAULT 4500,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX delivery_assignments_partner_idx ON public.delivery_assignments (partner_id, status);
CREATE INDEX delivery_assignments_shipment_idx ON public.delivery_assignments (shipment_id);

CREATE TRIGGER set_delivery_assignments_updated_at
  BEFORE UPDATE ON public.delivery_assignments
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.delivery_location_pings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid NOT NULL REFERENCES public.delivery_assignments(id) ON DELETE CASCADE,
  lat numeric(9,6) NOT NULL,
  lng numeric(9,6) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX delivery_pings_assignment_idx ON public.delivery_location_pings (assignment_id, created_at DESC);

CREATE TABLE public.hubs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  city text NOT NULL,
  state_code char(2) NOT NULL CHECK (state_code ~ '^[A-Z]{2}$'),
  pincode char(6) NOT NULL CHECK (pincode ~ '^[1-9][0-9]{5}$'),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_hubs_updated_at
  BEFORE UPDATE ON public.hubs
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.hub_scans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hub_id uuid NOT NULL REFERENCES public.hubs(id) ON DELETE RESTRICT,
  shipment_id uuid NOT NULL REFERENCES public.shipments(id) ON DELETE CASCADE,
  scanned_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  scan_type text NOT NULL CHECK (scan_type IN ('inward','sort','dispatch','reverse_qc')),
  bag_code text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX hub_scans_hub_idx ON public.hub_scans (hub_id, created_at DESC);
CREATE INDEX hub_scans_shipment_idx ON public.hub_scans (shipment_id);
CREATE INDEX hub_scans_actor_idx ON public.hub_scans (scanned_by);

-- Quick Delivery Dark Stores (feature-flagged: quick_delivery)
CREATE TABLE public.dark_stores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  city text NOT NULL,
  pincode char(6) NOT NULL,
  lat numeric(9,6) NOT NULL,
  lng numeric(9,6) NOT NULL,
  service_radius_km numeric(5,2) NOT NULL DEFAULT 5.00,
  eta_minutes integer NOT NULL DEFAULT 20,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_dark_stores_updated_at
  BEFORE UPDATE ON public.dark_stores
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.dark_store_inventory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dark_store_id uuid NOT NULL REFERENCES public.dark_stores(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  on_hand integer NOT NULL DEFAULT 0 CHECK (on_hand >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT dark_store_inventory_unique UNIQUE (dark_store_id, listing_id)
);

CREATE INDEX dark_store_inv_store_idx ON public.dark_store_inventory (dark_store_id);
CREATE INDEX dark_store_inv_listing_idx ON public.dark_store_inventory (listing_id);

CREATE TRIGGER set_dark_store_inventory_updated_at
  BEFORE UPDATE ON public.dark_store_inventory
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- RLS & Explicit Grants
ALTER TABLE public.delivery_partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_location_pings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hubs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hub_scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dark_stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dark_store_inventory ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.delivery_partners, public.delivery_assignments, public.delivery_location_pings,
  public.hubs, public.hub_scans, public.dark_stores, public.dark_store_inventory FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.hubs, public.dark_stores, public.dark_store_inventory TO anon, authenticated;
GRANT SELECT, UPDATE ON public.delivery_partners, public.delivery_assignments TO authenticated;
GRANT SELECT, INSERT ON public.delivery_location_pings, public.hub_scans TO authenticated;

CREATE POLICY "delivery_partners_own" ON public.delivery_partners FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()) OR (SELECT private.is_admin_aal2(ARRAY['super_admin']::public.app_role[])));
CREATE POLICY "delivery_partners_update_own" ON public.delivery_partners FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "assignments_select" ON public.delivery_assignments FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.delivery_partners dp WHERE dp.id = partner_id AND dp.user_id = (SELECT auth.uid()))
  OR (SELECT private.is_admin_aal2(ARRAY['super_admin']::public.app_role[]))
);
CREATE POLICY "assignments_partner_update" ON public.delivery_assignments FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.delivery_partners dp WHERE dp.id = partner_id AND dp.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.delivery_partners dp WHERE dp.id = partner_id AND dp.user_id = (SELECT auth.uid())));
CREATE POLICY "pings_insert_partner" ON public.delivery_location_pings FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM public.delivery_assignments da JOIN public.delivery_partners dp ON dp.id = da.partner_id WHERE da.id = assignment_id AND dp.user_id = (SELECT auth.uid()))
);
CREATE POLICY "pings_read" ON public.delivery_location_pings FOR SELECT TO authenticated USING (true);
CREATE POLICY "hubs_read" ON public.hubs FOR SELECT TO anon, authenticated USING (is_active = true);
CREATE POLICY "hub_scans_staff" ON public.hub_scans FOR ALL TO authenticated
  USING ((SELECT private.has_role(ARRAY['hub_staff','super_admin']::public.app_role[])))
  WITH CHECK ((SELECT private.has_role(ARRAY['hub_staff','super_admin']::public.app_role[])));
CREATE POLICY "dark_stores_read" ON public.dark_stores FOR SELECT TO anon, authenticated USING (is_active = true);
CREATE POLICY "dark_store_inv_read" ON public.dark_store_inventory FOR SELECT TO anon, authenticated USING (true);
