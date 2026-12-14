-- Phase 8: Cancellations, Returns, Refunds, Credit Notes, Double-Entry Ledger, Settlements & COD Reconciliation

-- 1. Returns & Return Transitions
CREATE TABLE public.return_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_item_id uuid NOT NULL UNIQUE REFERENCES public.order_items(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  seller_id uuid NOT NULL REFERENCES public.sellers(id) ON DELETE RESTRICT,
  type text NOT NULL CHECK (type IN ('return', 'replace', 'exchange')),
  reason text NOT NULL,
  photos jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'return_requested' CHECK (status IN ('return_requested','pickup_scheduled','picked_up','qc_passed','qc_failed','refunded','replaced','rejected')),
  pickup_at timestamptz,
  qc_result text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX return_requests_user_id_idx ON public.return_requests (user_id);
CREATE INDEX return_requests_seller_id_idx ON public.return_requests (seller_id);

CREATE TRIGGER set_return_requests_updated_at
  BEFORE UPDATE ON public.return_requests
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.return_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  return_request_id uuid NOT NULL REFERENCES public.return_requests(id) ON DELETE CASCADE,
  from_status text,
  to_status text NOT NULL,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX return_events_req_id_idx ON public.return_events (return_request_id, created_at ASC);

-- 2. Refunds & Credit Notes
CREATE TABLE public.refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  order_item_id uuid REFERENCES public.order_items(id) ON DELETE RESTRICT,
  payment_id uuid NOT NULL REFERENCES public.payments(id) ON DELETE RESTRICT,
  return_request_id uuid REFERENCES public.return_requests(id) ON DELETE SET NULL,
  provider_refund_id text,
  amount_paise bigint NOT NULL CHECK (amount_paise > 0),
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processed', 'failed')),
  initiated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX refunds_order_id_idx ON public.refunds (order_id);
CREATE INDEX refunds_payment_id_idx ON public.refunds (payment_id);
CREATE INDEX refunds_item_id_idx ON public.refunds (order_item_id);

CREATE TRIGGER set_refunds_updated_at
  BEFORE UPDATE ON public.refunds
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.credit_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  refund_id uuid NOT NULL UNIQUE REFERENCES public.refunds(id) ON DELETE RESTRICT,
  credit_note_no text NOT NULL UNIQUE,
  amount_paise bigint NOT NULL CHECK (amount_paise > 0),
  storage_path text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX credit_notes_order_id_idx ON public.credit_notes (order_id);

-- 3. Commission Rules & Double-Entry Ledger
CREATE TABLE public.commission_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL REFERENCES public.commission_plans(id) ON DELETE CASCADE,
  category_id uuid REFERENCES public.categories(id) ON DELETE CASCADE,
  rate_bps integer NOT NULL CHECK (rate_bps >= 0 AND rate_bps <= 5000),
  fixed_fee_paise bigint NOT NULL DEFAULT 0 CHECK (fixed_fee_paise >= 0),
  tcs_rate_bps integer NOT NULL DEFAULT 100 CHECK (tcs_rate_bps >= 0 AND tcs_rate_bps <= 500),
  fee_gst_bps integer NOT NULL DEFAULT 1800,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX commission_rules_plan_idx ON public.commission_rules (plan_id);
CREATE INDEX commission_rules_cat_idx ON public.commission_rules (category_id);

CREATE TRIGGER set_commission_rules_updated_at
  BEFORE UPDATE ON public.commission_rules
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.ledger_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tx_group_id uuid NOT NULL,
  account_code text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  debit_paise bigint NOT NULL DEFAULT 0 CHECK (debit_paise >= 0),
  credit_paise bigint NOT NULL DEFAULT 0 CHECK (credit_paise >= 0),
  order_id uuid REFERENCES public.orders(id) ON DELETE RESTRICT,
  settlement_id uuid,
  memo text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ledger_one_sided_entry CHECK ((debit_paise > 0) <> (credit_paise > 0))
);

CREATE INDEX ledger_entries_tx_group_idx ON public.ledger_entries (tx_group_id);
CREATE INDEX ledger_entries_order_id_idx ON public.ledger_entries (order_id);
CREATE INDEX ledger_entries_settlement_id_idx ON public.ledger_entries (settlement_id);

-- Deferred constraint trigger enforcing SUM(debit_paise) = SUM(credit_paise) on every transaction group
CREATE OR REPLACE FUNCTION private.verify_ledger_balance()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_imbalance bigint;
BEGIN
  SELECT COALESCE(SUM(debit_paise - credit_paise), 0)
  INTO v_imbalance
  FROM public.ledger_entries
  WHERE tx_group_id = NEW.tx_group_id;

  IF v_imbalance <> 0 THEN
    RAISE EXCEPTION 'Unbalanced ledger transaction group %: net imbalance % paise', NEW.tx_group_id, v_imbalance;
  END IF;
  RETURN NULL;
END;
$$;

REVOKE EXECUTE ON FUNCTION private.verify_ledger_balance() FROM PUBLIC, anon, authenticated;

CREATE CONSTRAINT TRIGGER enforce_ledger_balance
  AFTER INSERT ON public.ledger_entries
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION private.verify_ledger_balance();

-- 4. Settlements, Payouts & COD Collections
CREATE TABLE public.settlements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES public.sellers(id) ON DELETE RESTRICT,
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL,
  gross_paise bigint NOT NULL DEFAULT 0,
  commission_paise bigint NOT NULL DEFAULT 0,
  fees_paise bigint NOT NULL DEFAULT 0,
  fee_gst_paise bigint NOT NULL DEFAULT 0,
  tcs_paise bigint NOT NULL DEFAULT 0,
  return_deduction_paise bigint NOT NULL DEFAULT 0,
  net_payout_paise bigint NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','approved','paid','failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX settlements_seller_id_idx ON public.settlements (seller_id, created_at DESC);

CREATE TRIGGER set_settlements_updated_at
  BEFORE UPDATE ON public.settlements
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.settlement_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  settlement_id uuid NOT NULL REFERENCES public.settlements(id) ON DELETE CASCADE,
  order_item_id uuid NOT NULL UNIQUE REFERENCES public.order_items(id) ON DELETE RESTRICT,
  type text NOT NULL CHECK (type IN ('sale','return_clawback')),
  gross_paise bigint NOT NULL,
  deductions_paise bigint NOT NULL,
  net_paise bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX settlement_items_settlement_idx ON public.settlement_items (settlement_id);

CREATE TABLE public.payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  settlement_id uuid NOT NULL UNIQUE REFERENCES public.settlements(id) ON DELETE RESTRICT,
  seller_id uuid NOT NULL REFERENCES public.sellers(id) ON DELETE RESTRICT,
  bank_account_id uuid NOT NULL REFERENCES public.seller_bank_accounts(id) ON DELETE RESTRICT,
  provider_transfer_id text,
  amount_paise bigint NOT NULL CHECK (amount_paise >= 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processed','failed')),
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX payouts_seller_id_idx ON public.payouts (seller_id);

CREATE TRIGGER set_payouts_updated_at
  BEFORE UPDATE ON public.payouts
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.cod_collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id uuid NOT NULL UNIQUE REFERENCES public.shipments(id) ON DELETE RESTRICT,
  delivery_partner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  expected_paise bigint NOT NULL CHECK (expected_paise >= 0),
  collected_paise bigint NOT NULL DEFAULT 0 CHECK (collected_paise >= 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','collected','deposited','reconciled')),
  deposited_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX cod_collections_partner_idx ON public.cod_collections (delivery_partner_id, status);

CREATE TRIGGER set_cod_collections_updated_at
  BEFORE UPDATE ON public.cod_collections
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- 5. Transactional Cancel, Return, QC, Refund & Settlement RPCs
CREATE OR REPLACE FUNCTION public.cancel_order_item(p_order_item_id uuid, p_reason text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_item public.order_items%ROWTYPE;
  v_order public.orders%ROWTYPE;
  v_inv public.inventory%ROWTYPE;
  v_allowed boolean := false;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_item FROM public.order_items WHERE id = p_order_item_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order item not found';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = v_item.order_id;

  IF v_order.user_id = v_uid
    OR private.is_seller_member(v_item.seller_id, ARRAY['seller_owner','seller_ops'])
    OR private.is_admin_aal2(ARRAY['super_admin','admin_support']::public.app_role[]) THEN
    v_allowed := true;
  END IF;

  IF NOT v_allowed THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;

  IF v_item.status NOT IN ('pending_payment','placed','confirmed') THEN
    RAISE EXCEPTION 'Cannot cancel item in status %', v_item.status;
  END IF;

  UPDATE public.order_items SET status = 'cancelled' WHERE id = p_order_item_id;

  SELECT * INTO v_inv FROM public.inventory WHERE listing_id = v_item.listing_id ORDER BY id ASC LIMIT 1 FOR UPDATE;
  IF FOUND THEN
    IF v_item.status = 'pending_payment' THEN
      UPDATE public.inventory SET reserved = GREATEST(0, reserved - v_item.qty) WHERE id = v_inv.id;
    ELSE
      UPDATE public.inventory SET on_hand = on_hand + v_item.qty WHERE id = v_inv.id;
      INSERT INTO public.inventory_movements (inventory_id, delta_on_hand, reason, ref_type, ref_id, actor_id)
      VALUES (v_inv.id, v_item.qty, 'order_item_cancelled', 'order_item', p_order_item_id, v_uid);
    END IF;
  END IF;

  INSERT INTO public.order_events (order_id, shipment_id, order_item_id, from_status, to_status, actor_id, reason)
  VALUES (v_item.order_id, v_item.shipment_id, p_order_item_id, v_item.status, 'cancelled', v_uid, p_reason);

  RETURN jsonb_build_object('order_item_id', p_order_item_id, 'status', 'cancelled', 'refund_eligible', (v_order.payment_method <> 'cod' AND v_item.status <> 'pending_payment'));
END;
$$;

REVOKE EXECUTE ON FUNCTION public.cancel_order_item(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_order_item(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.request_return(
  p_order_item_id uuid,
  p_type text,
  p_reason text,
  p_photos jsonb DEFAULT '[]'::jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_item public.order_items%ROWTYPE;
  v_order public.orders%ROWTYPE;
  v_return_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_item FROM public.order_items WHERE id = p_order_item_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order item not found';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = v_item.order_id;
  IF v_order.user_id <> v_uid THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;

  IF v_item.status <> 'delivered' THEN
    RAISE EXCEPTION 'Returns allowed only after delivery';
  END IF;

  IF v_item.return_window_ends_at IS NOT NULL AND now() > v_item.return_window_ends_at THEN
    RAISE EXCEPTION 'Return window has expired';
  END IF;

  INSERT INTO public.return_requests (order_item_id, user_id, seller_id, type, reason, photos)
  VALUES (p_order_item_id, v_uid, v_item.seller_id, p_type, p_reason, p_photos)
  RETURNING id INTO v_return_id;

  UPDATE public.order_items SET status = 'return_requested' WHERE id = p_order_item_id;
  INSERT INTO public.return_events (return_request_id, to_status, actor_id, notes)
  VALUES (v_return_id, 'return_requested', v_uid, p_reason);

  RETURN v_return_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.request_return(uuid, text, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_return(uuid, text, text, jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.create_refund(
  p_order_id uuid,
  p_order_item_id uuid,
  p_amount_paise bigint,
  p_reason text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_payment public.payments%ROWTYPE;
  v_already_refunded bigint;
  v_refund_id uuid;
  v_tx_group uuid := gen_random_uuid();
BEGIN
  IF NOT private.is_admin_aal2(ARRAY['super_admin','admin_finance']::public.app_role[]) THEN
    RAISE EXCEPTION 'Forbidden: requires admin_finance or super_admin with MFA' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_payment FROM public.payments WHERE order_id = p_order_id AND status = 'captured' FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'No captured payment found for order';
  END IF;

  SELECT COALESCE(SUM(amount_paise), 0) INTO v_already_refunded
  FROM public.refunds WHERE payment_id = v_payment.id AND status <> 'failed';

  IF v_already_refunded + p_amount_paise > v_payment.amount_paise THEN
    RAISE EXCEPTION 'Refund exceeds captured amount';
  END IF;

  INSERT INTO public.refunds (order_id, order_item_id, payment_id, amount_paise, reason, status, initiated_by)
  VALUES (p_order_id, p_order_item_id, v_payment.id, p_amount_paise, p_reason, 'processed', v_uid)
  RETURNING id INTO v_refund_id;

  INSERT INTO public.credit_notes (order_id, refund_id, credit_note_no, amount_paise)
  VALUES (p_order_id, v_refund_id, 'CN-' || upper(substring(v_refund_id::text, 1, 8)), p_amount_paise);

  IF p_order_item_id IS NOT NULL THEN
    UPDATE public.order_items SET status = 'refunded' WHERE id = p_order_item_id;
  END IF;

  -- Balanced double-entry ledger rows
  INSERT INTO public.ledger_entries (tx_group_id, account_code, entity_type, entity_id, debit_paise, credit_paise, order_id, memo)
  VALUES
    (v_tx_group, 'ESCROW_LIABILITY', 'refund', v_refund_id, p_amount_paise, 0, p_order_id, 'Refund debit from escrow'),
    (v_tx_group, 'GATEWAY_REFUND_CLEARING', 'refund', v_refund_id, 0, p_amount_paise, p_order_id, 'Refund payable to buyer');

  INSERT INTO public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, reason, after_data)
  VALUES (v_uid, 'admin_finance', 'create_refund', 'refunds', v_refund_id::text, p_reason, jsonb_build_object('amount_paise', p_amount_paise));

  RETURN v_refund_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_refund(uuid, uuid, bigint, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_refund(uuid, uuid, bigint, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.generate_settlement(
  p_seller_id uuid,
  p_period_end timestamptz DEFAULT now()
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_plan public.commission_plans%ROWTYPE;
  v_seller public.sellers%ROWTYPE;
  v_bank public.seller_bank_accounts%ROWTYPE;
  v_settlement_id uuid;
  v_tx_group uuid := gen_random_uuid();
  v_gross bigint := 0;
  v_comm bigint := 0;
  v_fees bigint := 0;
  v_fee_gst bigint := 0;
  v_tcs bigint := 0;
  v_net bigint := 0;
  v_item record;
  v_item_comm bigint;
  v_item_fee bigint;
  v_item_fee_gst bigint;
  v_item_tcs bigint;
  v_item_net bigint;
BEGIN
  IF NOT private.is_admin_aal2(ARRAY['super_admin','admin_finance']::public.app_role[]) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_seller FROM public.sellers WHERE id = p_seller_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Seller not found'; END IF;

  SELECT * INTO v_plan FROM public.commission_plans WHERE id = v_seller.commission_plan_id;
  IF NOT FOUND THEN
    SELECT * INTO v_plan FROM public.commission_plans WHERE is_active = true LIMIT 1;
  END IF;

  SELECT * INTO v_bank FROM public.seller_bank_accounts WHERE seller_id = p_seller_id AND is_primary = true LIMIT 1;

  INSERT INTO public.settlements (seller_id, period_start, period_end, status)
  VALUES (p_seller_id, p_period_end - interval '7 days', p_period_end, 'approved')
  RETURNING id INTO v_settlement_id;

  FOR v_item IN
    SELECT oi.*
    FROM public.order_items oi
    WHERE oi.seller_id = p_seller_id
      AND oi.status = 'delivered'
      AND (oi.return_window_ends_at IS NULL OR oi.return_window_ends_at <= p_period_end)
      AND NOT EXISTS (SELECT 1 FROM public.settlement_items si WHERE si.order_item_id = oi.id)
    FOR UPDATE
  LOOP
    v_item_comm := private.round_half_up(v_item.total_paise * v_plan.default_rate_bps, 10000);
    v_item_fee := v_plan.fixed_fee_paise;
    v_item_fee_gst := private.round_half_up((v_item_comm + v_item_fee) * v_plan.fee_gst_bps, 10000);
    v_item_tcs := private.round_half_up(v_item.taxable_paise * v_plan.tcs_rate_bps, 10000);
    v_item_net := GREATEST(0, v_item.total_paise - v_item_comm - v_item_fee - v_item_fee_gst - v_item_tcs);

    INSERT INTO public.settlement_items (settlement_id, order_item_id, type, gross_paise, deductions_paise, net_paise)
    VALUES (v_settlement_id, v_item.id, 'sale', v_item.total_paise, v_item.total_paise - v_item_net, v_item_net);

    v_gross := v_gross + v_item.total_paise;
    v_comm := v_comm + v_item_comm;
    v_fees := v_fees + v_item_fee;
    v_fee_gst := v_fee_gst + v_item_fee_gst;
    v_tcs := v_tcs + v_item_tcs;
    v_net := v_net + v_item_net;
  END LOOP;

  UPDATE public.settlements
  SET gross_paise = v_gross,
      commission_paise = v_comm,
      fees_paise = v_fees,
      fee_gst_paise = v_fee_gst,
      tcs_paise = v_tcs,
      net_payout_paise = v_net
  WHERE id = v_settlement_id;

  IF v_gross > 0 THEN
    INSERT INTO public.ledger_entries (tx_group_id, account_code, entity_type, entity_id, debit_paise, credit_paise, settlement_id, memo)
    VALUES
      (v_tx_group, 'ESCROW_LIABILITY', 'settlement', v_settlement_id, v_gross, 0, v_settlement_id, 'Release escrow for delivered orders'),
      (v_tx_group, 'PLATFORM_COMMISSION_REVENUE', 'settlement', v_settlement_id, 0, v_comm + v_fees, v_settlement_id, 'Marketplace commission and fees'),
      (v_tx_group, 'OUTPUT_GST_ON_FEES', 'settlement', v_settlement_id, 0, v_fee_gst, v_settlement_id, 'GST on platform fees'),
      (v_tx_group, 'TCS_PAYABLE', 'settlement', v_settlement_id, 0, v_tcs, v_settlement_id, 'Statutory 1% TCS deduction'),
      (v_tx_group, 'SELLER_PAYOUT_PAYABLE', 'settlement', v_settlement_id, 0, v_net, v_settlement_id, 'Net payable to seller');

    IF v_bank.id IS NOT NULL THEN
      INSERT INTO public.payouts (settlement_id, seller_id, bank_account_id, amount_paise, status)
      VALUES (v_settlement_id, p_seller_id, v_bank.id, v_net, 'pending');
    END IF;
  END IF;

  RETURN v_settlement_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.generate_settlement(uuid, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_settlement(uuid, timestamptz) TO authenticated;

-- RLS & Explicit Grants
ALTER TABLE public.return_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.return_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commission_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settlement_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cod_collections ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.return_requests, public.return_events, public.refunds, public.credit_notes,
  public.commission_rules, public.ledger_entries, public.settlements, public.settlement_items,
  public.payouts, public.cod_collections FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.return_requests, public.return_events, public.refunds, public.credit_notes,
  public.commission_rules, public.ledger_entries, public.settlements, public.settlement_items,
  public.payouts, public.cod_collections TO authenticated;

CREATE POLICY "returns_select" ON public.return_requests FOR SELECT TO authenticated USING (
  user_id = (SELECT auth.uid())
  OR (SELECT private.is_seller_member(seller_id))
  OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_support','admin_finance']::public.app_role[]))
);
CREATE POLICY "return_events_select" ON public.return_events FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.return_requests rr WHERE rr.id = return_request_id AND (rr.user_id = (SELECT auth.uid()) OR (SELECT private.is_seller_member(rr.seller_id))))
  OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_support','admin_finance']::public.app_role[]))
);
CREATE POLICY "refunds_select" ON public.refunds FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = (SELECT auth.uid()))
  OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_finance','admin_support']::public.app_role[]))
);
CREATE POLICY "credit_notes_select" ON public.credit_notes FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = (SELECT auth.uid()))
  OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_finance']::public.app_role[]))
);
CREATE POLICY "commission_rules_select" ON public.commission_rules FOR SELECT TO authenticated USING (true);
CREATE POLICY "ledger_entries_select" ON public.ledger_entries FOR SELECT TO authenticated USING ((SELECT private.is_admin_aal2(ARRAY['super_admin','admin_finance']::public.app_role[])));
CREATE POLICY "settlements_select" ON public.settlements FOR SELECT TO authenticated USING ((SELECT private.is_seller_member(seller_id, ARRAY['seller_owner'])) OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_finance']::public.app_role[])));
CREATE POLICY "settlement_items_select" ON public.settlement_items FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.settlements s WHERE s.id = settlement_id AND (SELECT private.is_seller_member(s.seller_id, ARRAY['seller_owner'])))
  OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_finance']::public.app_role[]))
);
CREATE POLICY "payouts_select" ON public.payouts FOR SELECT TO authenticated USING ((SELECT private.is_seller_member(seller_id, ARRAY['seller_owner'])) OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_finance']::public.app_role[])));
CREATE POLICY "cod_collections_select" ON public.cod_collections FOR SELECT TO authenticated USING (delivery_partner_id = (SELECT auth.uid()) OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_finance']::public.app_role[])));

-- Storage bucket: return-evidence (private)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('return-evidence', 'return-evidence', false, 10485760, ARRAY['image/jpeg','image/png','image/webp','video/mp4'])
ON CONFLICT (id) DO NOTHING;
