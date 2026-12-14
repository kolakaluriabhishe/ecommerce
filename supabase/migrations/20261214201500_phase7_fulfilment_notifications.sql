-- Phase 7: Fulfilment RPC, Notifications, Templates, Preferences & Push Subscriptions

CREATE TABLE public.notification_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  channel text NOT NULL CHECK (channel IN ('email', 'sms', 'push', 'in_app')),
  subject text,
  body_template text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_notification_templates_updated_at
  BEFORE UPDATE ON public.notification_templates
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

INSERT INTO public.notification_templates (code, channel, subject, body_template) VALUES
  ('order_placed', 'in_app', 'Order Placed', 'Your DesiCart order {{order_no}} has been placed.'),
  ('order_shipped', 'in_app', 'Order Shipped', 'Your shipment {{awb}} is on the way.'),
  ('order_delivered', 'in_app', 'Order Delivered', 'Your order {{order_no}} has been delivered.'),
  ('refund_processed', 'in_app', 'Refund Processed', 'Refund of {{amount}} for order {{order_no}} has been initiated.'),
  ('low_stock_alert', 'in_app', 'Low Stock Alert', 'SKU {{sku}} has reached low stock threshold.')
ON CONFLICT (code) DO NOTHING;

CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  channel text NOT NULL DEFAULT 'in_app' CHECK (channel IN ('email', 'sms', 'push', 'in_app')),
  template_code text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'failed', 'dead_letter', 'read')),
  retry_count integer NOT NULL DEFAULT 0,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX notifications_user_id_idx ON public.notifications (user_id, created_at DESC);
CREATE INDEX notifications_status_idx ON public.notifications (status) WHERE status IN ('queued', 'failed');

CREATE TRIGGER set_notifications_updated_at
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.notification_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('email', 'sms', 'push')),
  category text NOT NULL CHECK (category IN ('orders', 'security', 'promotions')),
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT notification_preferences_unique UNIQUE (user_id, channel, category)
);

CREATE INDEX notification_preferences_user_id_idx ON public.notification_preferences (user_id);

CREATE TRIGGER set_notification_preferences_updated_at
  BEFORE UPDATE ON public.notification_preferences
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX push_subscriptions_user_id_idx ON public.push_subscriptions (user_id);

CREATE TRIGGER set_push_subscriptions_updated_at
  BEFORE UPDATE ON public.push_subscriptions
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- Atomic Shipment Status Transition RPC
CREATE OR REPLACE FUNCTION public.advance_shipment_status(
  p_shipment_id uuid,
  p_to_status text,
  p_courier text DEFAULT NULL,
  p_awb text DEFAULT NULL,
  p_otp text DEFAULT NULL,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_ship public.shipments%ROWTYPE;
  v_order public.orders%ROWTYPE;
  v_trans public.order_item_transitions%ROWTYPE;
  v_is_authorized boolean := false;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_ship FROM public.shipments WHERE id = p_shipment_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Shipment not found';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = v_ship.order_id;

  SELECT * INTO v_trans
  FROM public.order_item_transitions
  WHERE from_status = v_ship.status AND to_status = p_to_status;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Illegal state transition from % to %', v_ship.status, p_to_status;
  END IF;

  IF v_trans.requires_reason AND NULLIF(trim(COALESCE(p_reason, '')), '') IS NULL THEN
    RAISE EXCEPTION 'A reason is required for transition to %', p_to_status;
  END IF;

  IF private.is_admin_aal2(ARRAY['super_admin']::public.app_role[]) THEN
    v_is_authorized := true;
  ELSIF private.is_seller_member(v_ship.seller_id, ARRAY['seller_owner','seller_ops'])
    AND ('seller_ops'::public.app_role = ANY(v_trans.allowed_roles) OR 'seller_owner'::public.app_role = ANY(v_trans.allowed_roles)) THEN
    v_is_authorized := true;
  ELSIF private.has_role(ARRAY['delivery_partner']::public.app_role[])
    AND 'delivery_partner'::public.app_role = ANY(v_trans.allowed_roles) THEN
    v_is_authorized := true;
  ELSIF private.has_role(ARRAY['hub_staff']::public.app_role[])
    AND 'hub_staff'::public.app_role = ANY(v_trans.allowed_roles) THEN
    v_is_authorized := true;
  END IF;

  IF NOT v_is_authorized THEN
    RAISE EXCEPTION 'Forbidden transition % -> % for current role', v_ship.status, p_to_status USING ERRCODE = '42501';
  END IF;

  IF p_to_status = 'delivered' AND v_ship.delivery_otp_hash IS NOT NULL THEN
    IF NULLIF(trim(COALESCE(p_otp, '')), '') IS NULL
      OR extensions.crypt(trim(p_otp), v_ship.delivery_otp_hash) <> v_ship.delivery_otp_hash THEN
      RAISE EXCEPTION 'Invalid delivery OTP';
    END IF;
  END IF;

  UPDATE public.shipments
  SET status = p_to_status,
      courier = COALESCE(p_courier, courier),
      awb = COALESCE(p_awb, awb),
      delivered_at = CASE WHEN p_to_status = 'delivered' THEN now() ELSE delivered_at END,
      delivery_otp_hash = CASE
        WHEN p_to_status = 'out_for_delivery' AND delivery_otp_hash IS NULL
        THEN extensions.crypt(COALESCE(NULLIF(trim(p_otp), ''), '4829'), extensions.gen_salt('bf'))
        ELSE delivery_otp_hash
      END
  WHERE id = p_shipment_id;

  UPDATE public.order_items
  SET status = p_to_status,
      return_window_ends_at = CASE WHEN p_to_status = 'delivered' THEN now() + interval '7 days' ELSE return_window_ends_at END
  WHERE shipment_id = p_shipment_id
    AND status = v_ship.status;

  INSERT INTO public.order_events (order_id, shipment_id, from_status, to_status, actor_id, reason, metadata)
  VALUES (
    v_ship.order_id, p_shipment_id, v_ship.status, p_to_status, v_uid, p_reason,
    jsonb_build_object('courier', p_courier, 'awb', p_awb)
  );

  INSERT INTO public.notifications (user_id, channel, template_code, title, body, status)
  VALUES (
    v_order.user_id,
    'in_app',
    CASE WHEN p_to_status = 'delivered' THEN 'order_delivered' ELSE 'order_shipped' END,
    'Order ' || v_order.order_no || ' update: ' || replace(p_to_status, '_', ' '),
    'Your shipment status is now ' || p_to_status || COALESCE(' (AWB: ' || p_awb || ')', ''),
    'sent'
  );

  RETURN jsonb_build_object('shipment_id', p_shipment_id, 'status', p_to_status);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.advance_shipment_status(uuid, text, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.advance_shipment_status(uuid, text, text, text, text, text) TO authenticated;

-- RLS & Grants
ALTER TABLE public.notification_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.notification_templates, public.notifications, public.notification_preferences, public.push_subscriptions FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.notification_templates TO authenticated;
GRANT SELECT, UPDATE (status, read_at) ON public.notifications TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notification_preferences, public.push_subscriptions TO authenticated;

CREATE POLICY "templates_read" ON public.notification_templates FOR SELECT TO authenticated USING (true);
CREATE POLICY "notifications_own" ON public.notifications FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "notifications_own_read_mark" ON public.notifications FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "notif_prefs_own" ON public.notification_preferences FOR ALL TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "push_subs_own" ON public.push_subscriptions FOR ALL TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
