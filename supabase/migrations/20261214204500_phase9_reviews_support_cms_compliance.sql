-- Phase 9: Reviews, Q&A, Abuse Reports, Support Tickets, Grievances, CMS, Feature Flags & Compliance

CREATE TABLE public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_item_id uuid NOT NULL UNIQUE REFERENCES public.order_items(id) ON DELETE RESTRICT,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title text NOT NULL CHECK (char_length(trim(title)) >= 2),
  body text NOT NULL DEFAULT '',
  seller_reply text,
  seller_replied_at timestamptz,
  status text NOT NULL DEFAULT 'approved' CHECK (status IN ('pending','approved','rejected','flagged')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX reviews_product_id_idx ON public.reviews (product_id, status, created_at DESC);
CREATE INDEX reviews_user_id_idx ON public.reviews (user_id);

CREATE TRIGGER set_reviews_updated_at
  BEFORE UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.review_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id uuid NOT NULL REFERENCES public.reviews(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX review_media_review_id_idx ON public.review_media (review_id);

CREATE TABLE public.review_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id uuid NOT NULL REFERENCES public.reviews(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  is_helpful boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT review_votes_unique UNIQUE (review_id, user_id)
);

CREATE INDEX review_votes_user_id_idx ON public.review_votes (user_id);

CREATE TABLE public.questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  question text NOT NULL,
  status text NOT NULL DEFAULT 'approved' CHECK (status IN ('approved','hidden')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX questions_product_id_idx ON public.questions (product_id);
CREATE INDEX questions_user_id_idx ON public.questions (user_id);

CREATE TRIGGER set_questions_updated_at
  BEFORE UPDATE ON public.questions
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  seller_id uuid REFERENCES public.sellers(id) ON DELETE SET NULL,
  answer text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX answers_question_id_idx ON public.answers (question_id);
CREATE INDEX answers_user_id_idx ON public.answers (user_id);

CREATE TRIGGER set_answers_updated_at
  BEFORE UPDATE ON public.answers
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.abuse_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  entity_type text NOT NULL CHECK (entity_type IN ('review','product','seller','question')),
  entity_id uuid NOT NULL,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','investigating','resolved','dismissed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX abuse_reports_reporter_idx ON public.abuse_reports (reporter_id);
CREATE INDEX abuse_reports_status_idx ON public.abuse_reports (status);

CREATE TRIGGER set_abuse_reports_updated_at
  BEFORE UPDATE ON public.abuse_reports
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.seller_ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES public.sellers(id) ON DELETE CASCADE,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT seller_ratings_unique UNIQUE (seller_id, order_id)
);

CREATE INDEX seller_ratings_seller_idx ON public.seller_ratings (seller_id);
CREATE INDEX seller_ratings_user_idx ON public.seller_ratings (user_id);

-- Support Tickets & Statutory Grievances
CREATE TABLE public.tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_no text NOT NULL UNIQUE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  subject text NOT NULL,
  category text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','resolved','closed')),
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high','urgent')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX tickets_user_id_idx ON public.tickets (user_id, created_at DESC);
CREATE INDEX tickets_status_idx ON public.tickets (status);

CREATE TRIGGER set_tickets_updated_at
  BEFORE UPDATE ON public.tickets
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.ticket_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL,
  is_internal boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ticket_messages_ticket_idx ON public.ticket_messages (ticket_id, created_at ASC);

CREATE TABLE public.grievances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_no text NOT NULL UNIQUE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  nch_reference text,
  subject text NOT NULL,
  details text NOT NULL,
  status text NOT NULL DEFAULT 'acknowledged' CHECK (status IN ('acknowledged','investigating','resolved','escalated')),
  ack_deadline_at timestamptz NOT NULL DEFAULT (now() + interval '48 hours'),
  resolution_deadline_at timestamptz NOT NULL DEFAULT (now() + interval '30 days'),
  resolution_notes text,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX grievances_user_id_idx ON public.grievances (user_id);
CREATE INDEX grievances_status_idx ON public.grievances (status, resolution_deadline_at);

CREATE TRIGGER set_grievances_updated_at
  BEFORE UPDATE ON public.grievances
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- CMS, Platform Settings & Feature Flags
CREATE TABLE public.banners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  subtitle text,
  image_path text,
  cta_href text NOT NULL DEFAULT '/search',
  sort integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_banners_updated_at
  BEFORE UPDATE ON public.banners
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.home_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  section_type text NOT NULL,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  sort integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_home_sections_updated_at
  BEFORE UPDATE ON public.home_sections
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TABLE public.cms_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  body_markdown text NOT NULL,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_cms_pages_updated_at
  BEFORE UPDATE ON public.cms_pages
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

INSERT INTO public.cms_pages (slug, title, body_markdown) VALUES
  (
    'ranking-factors',
    'How DesiCart Ranks Search Results',
    E'DesiCart publishes its primary organic search ranking parameters in order of weight:\n1. **Text Relevance** (Postgres full-text match & typo similarity against title and description)\n2. **Stock Availability & Serviceability** (In-stock offers prioritized over out-of-stock)\n3. **Customer Rating & Verified Review Volume**\n4. **Seller Fulfilment SLA & Freshness**\n\nSponsored placements are always stored separately, billed via ad campaigns, and clearly badged **Sponsored**.'
  ),
  (
    'dark-pattern-audit',
    'Annual Dark-Pattern Self-Audit Certificate',
    E'DesiCart conducts and records a self-audit against the CCPA Guidelines for Prevention and Regulation of Dark Patterns:\n- **No False Urgency**: Stock counts reflect real Postgres inventory; no synthetic countdown timers.\n- **No Basket Sneaking / Forced Action**: Cart items and optional consents require explicit user action.\n- **No Pre-ticked Boxes**: DPDP marketing and promo consents default to unchecked.\n- **Transparent Pricing**: 30-day lowest historical price from `price_history` shown alongside every discount.\n- **Easy Cancellation**: Memberships and accounts can be cancelled or deletion-requested directly in Account settings.'
  ),
  (
    'grievance-officer',
    'Customer Care & Grievance Redressal',
    E'Platform Legal Name: **DesiCart Marketplace Pvt. Ltd.**\nRegistered Office: 100 Feet Road, Indiranagar, Bengaluru, Karnataka 560038\nCustomer Care: care@desicart.in\nGrievance Officer: Aarav Kulkarni (grievance@desicart.in)\nAcknowledgement SLA: 48 hours | Resolution SLA: 30 days | NCH Integration Ready.'
  )
ON CONFLICT (slug) DO NOTHING;

CREATE TABLE public.platform_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_platform_settings_updated_at
  BEFORE UPDATE ON public.platform_settings
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

INSERT INTO public.platform_settings (key, value) VALUES
  ('ranking_weights', '{"text_relevance": 0.5, "rating": 0.25, "stock_sla": 0.25}'::jsonb),
  ('dark_pattern_audit', '{"year": 2026, "status": "passed", "auditor": "Internal Compliance Lead"}'::jsonb)
ON CONFLICT (key) DO NOTHING;

CREATE TABLE public.feature_flags (
  key text PRIMARY KEY,
  enabled boolean NOT NULL DEFAULT false,
  description text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_feature_flags_updated_at
  BEFORE UPDATE ON public.feature_flags
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

INSERT INTO public.feature_flags (key, enabled, description) VALUES
  ('quick_delivery', false, 'Enable hyperlocal dark-store quick delivery storefront'),
  ('sponsored_ads', true, 'Enable seller sponsored product placements')
ON CONFLICT (key) DO NOTHING;

-- RLS & Explicit Grants
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.review_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.review_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.abuse_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grievances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.home_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feature_flags ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.reviews, public.review_media, public.review_votes, public.questions, public.answers,
  public.abuse_reports, public.seller_ratings, public.tickets, public.ticket_messages, public.grievances,
  public.banners, public.home_sections, public.cms_pages, public.platform_settings, public.feature_flags
  FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.reviews, public.review_media, public.questions, public.answers,
  public.banners, public.home_sections, public.cms_pages, public.feature_flags TO anon, authenticated;

GRANT INSERT (order_item_id, product_id, user_id, rating, title, body) ON public.reviews TO authenticated;
GRANT UPDATE (seller_reply, seller_replied_at) ON public.reviews TO authenticated;
GRANT INSERT, DELETE ON public.review_media, public.review_votes TO authenticated;
GRANT INSERT, UPDATE ON public.questions, public.answers, public.abuse_reports, public.seller_ratings TO authenticated;
GRANT SELECT, INSERT ON public.tickets, public.ticket_messages, public.grievances TO authenticated;
GRANT SELECT ON public.platform_settings TO authenticated;
GRANT ALL ON public.banners, public.home_sections, public.cms_pages, public.platform_settings, public.feature_flags TO authenticated;

CREATE POLICY "reviews_read" ON public.reviews FOR SELECT TO anon, authenticated USING (status = 'approved' OR user_id = (SELECT auth.uid()) OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_support','admin_catalog']::public.app_role[])));
CREATE POLICY "reviews_verified_insert" ON public.reviews FOR INSERT TO authenticated WITH CHECK (
  user_id = (SELECT auth.uid())
  AND EXISTS (SELECT 1 FROM public.order_items oi JOIN public.orders o ON o.id = oi.order_id WHERE oi.id = order_item_id AND o.user_id = (SELECT auth.uid()) AND oi.status = 'delivered')
);
CREATE POLICY "reviews_seller_reply" ON public.reviews FOR UPDATE TO authenticated USING (
  EXISTS (SELECT 1 FROM public.order_items oi WHERE oi.id = order_item_id AND (SELECT private.is_seller_member(oi.seller_id)))
  OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_support']::public.app_role[]))
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.order_items oi WHERE oi.id = order_item_id AND (SELECT private.is_seller_member(oi.seller_id)))
  OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_support']::public.app_role[]))
);

CREATE POLICY "review_media_read" ON public.review_media FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "review_votes_own" ON public.review_votes FOR ALL TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "questions_read" ON public.questions FOR SELECT TO anon, authenticated USING (status = 'approved');
CREATE POLICY "questions_insert" ON public.questions FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "answers_read" ON public.answers FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "answers_insert" ON public.answers FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "abuse_reports_own" ON public.abuse_reports FOR SELECT TO authenticated USING (reporter_id = (SELECT auth.uid()) OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_support']::public.app_role[])));
CREATE POLICY "abuse_reports_insert" ON public.abuse_reports FOR INSERT TO authenticated WITH CHECK (reporter_id = (SELECT auth.uid()));

CREATE POLICY "tickets_select" ON public.tickets FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()) OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_support']::public.app_role[])));
CREATE POLICY "tickets_insert" ON public.tickets FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "ticket_msgs_select" ON public.ticket_messages FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.tickets t WHERE t.id = ticket_id AND (t.user_id = (SELECT auth.uid()) AND NOT is_internal))
  OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_support']::public.app_role[]))
);
CREATE POLICY "ticket_msgs_insert" ON public.ticket_messages FOR INSERT TO authenticated WITH CHECK (sender_id = (SELECT auth.uid()));

CREATE POLICY "grievances_select" ON public.grievances FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()) OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_support']::public.app_role[])));
CREATE POLICY "grievances_insert" ON public.grievances FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "cms_public_read" ON public.cms_pages FOR SELECT TO anon, authenticated USING (is_published = true OR (SELECT private.is_admin_aal2(ARRAY['super_admin','admin_marketing']::public.app_role[])));
CREATE POLICY "cms_admin_write" ON public.cms_pages FOR ALL TO authenticated USING ((SELECT private.is_admin_aal2(ARRAY['super_admin','admin_marketing']::public.app_role[]))) WITH CHECK ((SELECT private.is_admin_aal2(ARRAY['super_admin','admin_marketing']::public.app_role[])));
CREATE POLICY "banners_read" ON public.banners FOR SELECT TO anon, authenticated USING (is_active = true);
CREATE POLICY "banners_admin" ON public.banners FOR ALL TO authenticated USING ((SELECT private.is_admin_aal2(ARRAY['super_admin','admin_marketing']::public.app_role[]))) WITH CHECK ((SELECT private.is_admin_aal2(ARRAY['super_admin','admin_marketing']::public.app_role[])));
CREATE POLICY "home_sections_read" ON public.home_sections FOR SELECT TO anon, authenticated USING (is_active = true);
CREATE POLICY "home_sections_admin" ON public.home_sections FOR ALL TO authenticated USING ((SELECT private.is_admin_aal2(ARRAY['super_admin','admin_marketing']::public.app_role[]))) WITH CHECK ((SELECT private.is_admin_aal2(ARRAY['super_admin','admin_marketing']::public.app_role[])));
CREATE POLICY "platform_settings_read" ON public.platform_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY "platform_settings_admin" ON public.platform_settings FOR ALL TO authenticated USING ((SELECT private.is_admin_aal2(ARRAY['super_admin']::public.app_role[]))) WITH CHECK ((SELECT private.is_admin_aal2(ARRAY['super_admin']::public.app_role[])));
CREATE POLICY "feature_flags_read" ON public.feature_flags FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "feature_flags_admin" ON public.feature_flags FOR ALL TO authenticated USING ((SELECT private.is_admin_aal2(ARRAY['super_admin']::public.app_role[]))) WITH CHECK ((SELECT private.is_admin_aal2(ARRAY['super_admin']::public.app_role[])));

-- Storage bucket: review-media
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('review-media', 'review-media', true, 5242880, ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO NOTHING;
