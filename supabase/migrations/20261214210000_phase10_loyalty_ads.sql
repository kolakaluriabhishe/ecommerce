-- Phase 10: DesiCart Coins, Plus Membership, Referrals, Gift Cards & Sponsored Ad Campaigns

CREATE TABLE public.coin_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  delta_coins integer NOT NULL CHECK (delta_coins <> 0),
  reason text NOT NULL,
  ref_type text,
  ref_id uuid,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX coin_ledger_user_id_idx ON public.coin_ledger (user_id, created_at DESC);

CREATE TABLE public.membership_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  price_paise bigint NOT NULL CHECK (price_paise >= 0),
  duration_days integer NOT NULL CHECK (duration_days > 0),
  benefits jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_membership_plans_updated_at
  BEFORE UPDATE ON public.membership_plans
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

INSERT INTO public.membership_plans (name, price_paise, duration_days, benefits)
VALUES ('DesiCart Plus Annual', 49900, 365, '["Free delivery on all orders","2x DesiCart Coins","Early sale access","Cancel anytime"]'::jsonb)
ON CONFLICT (name) DO NOTHING;

CREATE TABLE public.memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plan_id uuid NOT NULL REFERENCES public.membership_plans(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','cancelled','expired')),
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz NOT NULL,
  cancelled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX memberships_user_id_idx ON public.memberships (user_id);
CREATE INDEX memberships_plan_id_idx ON public.memberships (plan_id);

CREATE TRIGGER set_memberships_updated_at
  BEFORE UPDATE ON public.memberships
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  referee_email text NOT NULL,
  referee_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  code text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','rewarded')),
  reward_coins integer NOT NULL DEFAULT 100,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX referrals_referrer_idx ON public.referrals (referrer_id);
CREATE INDEX referrals_referee_idx ON public.referrals (referee_id);

CREATE TRIGGER set_referrals_updated_at
  BEFORE UPDATE ON public.referrals
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.gift_cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  owner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  initial_paise bigint NOT NULL CHECK (initial_paise > 0),
  balance_paise bigint NOT NULL CHECK (balance_paise >= 0),
  expires_at timestamptz NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX gift_cards_owner_idx ON public.gift_cards (owner_id);

CREATE TRIGGER set_gift_cards_updated_at
  BEFORE UPDATE ON public.gift_cards
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- Sponsored Ad Campaigns (always clearly labelled Sponsored, never mixed silently with organic rank)
CREATE TABLE public.ad_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES public.sellers(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  name text NOT NULL,
  daily_budget_paise bigint NOT NULL CHECK (daily_budget_paise >= 10000),
  cpc_bid_paise bigint NOT NULL CHECK (cpc_bid_paise >= 100),
  spent_paise bigint NOT NULL DEFAULT 0 CHECK (spent_paise >= 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','paused','exhausted','rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ad_campaigns_seller_idx ON public.ad_campaigns (seller_id);
CREATE INDEX ad_campaigns_listing_idx ON public.ad_campaigns (listing_id);

CREATE TRIGGER set_ad_campaigns_updated_at
  BEFORE UPDATE ON public.ad_campaigns
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.ad_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES public.ad_campaigns(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('impression','click')),
  cost_paise bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ad_events_campaign_idx ON public.ad_events (campaign_id, created_at DESC);

-- Redeem coins RPC
CREATE OR REPLACE FUNCTION public.redeem_coins(p_coins integer, p_order_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_balance integer;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501'; END IF;
  IF p_coins <= 0 THEN RAISE EXCEPTION 'Coins must be positive'; END IF;

  SELECT COALESCE(SUM(delta_coins), 0)::integer INTO v_balance
  FROM public.coin_ledger
  WHERE user_id = v_uid AND (expires_at IS NULL OR expires_at > now());

  IF v_balance < p_coins THEN
    RAISE EXCEPTION 'Insufficient coin balance';
  END IF;

  INSERT INTO public.coin_ledger (user_id, delta_coins, reason, ref_type, ref_id)
  VALUES (v_uid, -p_coins, 'order_redemption', 'order', p_order_id);

  RETURN v_balance - p_coins;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.redeem_coins(integer, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_coins(integer, uuid) TO authenticated;

-- RLS & Explicit Grants
ALTER TABLE public.coin_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.membership_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gift_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.coin_ledger, public.membership_plans, public.memberships, public.referrals,
  public.gift_cards, public.ad_campaigns, public.ad_events FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.membership_plans TO anon, authenticated;
GRANT SELECT ON public.coin_ledger, public.gift_cards, public.ad_events TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.memberships, public.referrals, public.ad_campaigns TO authenticated;

CREATE POLICY "coin_ledger_own" ON public.coin_ledger FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "membership_plans_read" ON public.membership_plans FOR SELECT TO anon, authenticated USING (is_active = true);
CREATE POLICY "memberships_own" ON public.memberships FOR ALL TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "referrals_own" ON public.referrals FOR ALL TO authenticated USING (referrer_id = (SELECT auth.uid()) OR referee_id = (SELECT auth.uid())) WITH CHECK (referrer_id = (SELECT auth.uid()));
CREATE POLICY "gift_cards_own" ON public.gift_cards FOR SELECT TO authenticated USING (owner_id = (SELECT auth.uid()));
CREATE POLICY "ad_campaigns_seller" ON public.ad_campaigns FOR ALL TO authenticated
  USING ((SELECT private.is_seller_member(seller_id)) OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_marketing']::public.app_role[])))
  WITH CHECK ((SELECT private.is_seller_member(seller_id, ARRAY['seller_owner'])) OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_marketing']::public.app_role[])));
CREATE POLICY "ad_events_read" ON public.ad_events FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.ad_campaigns ac WHERE ac.id = campaign_id AND (SELECT private.is_seller_member(ac.seller_id))) OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_marketing']::public.app_role[])));
