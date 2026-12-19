-- Phase 10 Migration 13: Analytics, Affiliate Attribution, Reconciliation & Monetization Infrastructure

-- ============================================================================
-- 1. EXTEND OUTBOUND_CLICKS FOR GRANULAR ATTRIBUTION & CAMPAIGN REPORTING
-- ============================================================================

ALTER TABLE public.outbound_clicks
  ADD COLUMN IF NOT EXISTS category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS source_page text,
  ADD COLUMN IF NOT EXISTS utm_source text,
  ADD COLUMN IF NOT EXISTS utm_medium text,
  ADD COLUMN IF NOT EXISTS utm_campaign text,
  ADD COLUMN IF NOT EXISTS utm_content text,
  ADD COLUMN IF NOT EXISTS acquisition_channel text NOT NULL DEFAULT 'direct'
    CHECK (
      acquisition_channel IN (
        'organic_search',
        'paid_search',
        'social_media',
        'direct',
        'referral'
      )
    ),
  ADD COLUMN IF NOT EXISTS attribution_id text,
  ADD COLUMN IF NOT EXISTS consent_granted boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS outbound_clicks_clicked_at_idx
  ON public.outbound_clicks (clicked_at DESC);

CREATE INDEX IF NOT EXISTS outbound_clicks_marketplace_clicked_idx
  ON public.outbound_clicks (marketplace_id, clicked_at DESC);

CREATE INDEX IF NOT EXISTS outbound_clicks_category_clicked_idx
  ON public.outbound_clicks (category_id, clicked_at DESC);

CREATE INDEX IF NOT EXISTS outbound_clicks_channel_campaign_idx
  ON public.outbound_clicks (acquisition_channel, utm_campaign);

-- ============================================================================
-- 2. CONSENT-GATED FIRST-PARTY VISITOR & DAILY PAGE TELEMETRY
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.analytics_visit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  visitor_token_hash text NOT NULL
    CHECK (char_length(trim(visitor_token_hash)) BETWEEN 8 AND 64),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  page_path text NOT NULL CHECK (char_length(trim(page_path)) BETWEEN 1 AND 240),
  utm_source text,
  utm_medium text,
  utm_campaign text,
  acquisition_channel text NOT NULL DEFAULT 'direct'
    CHECK (
      acquisition_channel IN (
        'organic_search',
        'paid_search',
        'social_media',
        'direct',
        'referral'
      )
    ),
  is_returning boolean NOT NULL DEFAULT false,
  consent_granted boolean NOT NULL DEFAULT false,
  visited_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS analytics_visit_events_visited_idx
  ON public.analytics_visit_events (visited_at DESC);

CREATE INDEX IF NOT EXISTS analytics_visit_events_visitor_idx
  ON public.analytics_visit_events (visitor_token_hash, visited_at DESC);

CREATE INDEX IF NOT EXISTS analytics_visit_events_channel_idx
  ON public.analytics_visit_events (acquisition_channel, visited_at DESC);

ALTER TABLE public.analytics_visit_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "analytics_visit_events_consented_insert" ON public.analytics_visit_events;
CREATE POLICY "analytics_visit_events_consented_insert"
  ON public.analytics_visit_events FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    consent_granted = true
    AND (user_id IS NULL OR user_id = auth.uid())
  );

DROP POLICY IF EXISTS "analytics_visit_events_admin_read_write" ON public.analytics_visit_events;
CREATE POLICY "analytics_visit_events_admin_read_write"
  ON public.analytics_visit_events FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- ============================================================================
-- 3. SPONSORED CONTENT & EDITORIAL PARTNERSHIP METADATA
-- ============================================================================

ALTER TABLE public.banners
  ADD COLUMN IF NOT EXISTS is_sponsored boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS sponsor_name text,
  ADD COLUMN IF NOT EXISTS sponsorship_disclosure text,
  ADD COLUMN IF NOT EXISTS campaign_code text;

ALTER TABLE public.editorial_collections
  ADD COLUMN IF NOT EXISTS is_sponsored boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS sponsor_name text,
  ADD COLUMN IF NOT EXISTS sponsorship_disclosure text;

ALTER TABLE public.articles
  ADD COLUMN IF NOT EXISTS is_sponsored boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS sponsor_name text,
  ADD COLUMN IF NOT EXISTS sponsorship_disclosure text;

-- ============================================================================
-- 4. MONETIZATION SETTINGS & STRICTLY CONSTRAINED AD SLOTS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.monetization_settings (
  id text PRIMARY KEY DEFAULT 'default' CHECK (id = 'default'),
  adsense_enabled boolean NOT NULL DEFAULT false,
  adsense_publisher_id text
    CHECK (adsense_publisher_id IS NULL OR adsense_publisher_id ~ '^ca-pub-[0-9]{10,20}$'),
  ads_txt_publisher_line text,
  sponsored_placements_enabled boolean NOT NULL DEFAULT true,
  default_affiliate_disclosure text NOT NULL
    DEFAULT 'Dapper Drop participates in approved retailer affiliate programs and may earn a qualifying commission when you complete a purchase via partner links, at zero extra cost to you.',
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS monetization_settings_set_updated_at ON public.monetization_settings;
CREATE TRIGGER monetization_settings_set_updated_at
  BEFORE UPDATE ON public.monetization_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.monetization_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "monetization_settings_public_read" ON public.monetization_settings;
CREATE POLICY "monetization_settings_public_read"
  ON public.monetization_settings FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "monetization_settings_admin_write" ON public.monetization_settings;
CREATE POLICY "monetization_settings_admin_write"
  ON public.monetization_settings FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

INSERT INTO public.monetization_settings (id, adsense_enabled, sponsored_placements_enabled)
VALUES ('default', false, true)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.ad_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slot_key text NOT NULL UNIQUE CHECK (slot_key ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 120),
  placement_surface text NOT NULL
    CHECK (placement_surface IN ('HOME_INLINE', 'CATEGORY_INLINE', 'EDITORIAL_INLINE')),
  adsense_slot_id text
    CHECK (adsense_slot_id IS NULL OR adsense_slot_id ~ '^[0-9]{6,20}$'),
  ad_format text NOT NULL DEFAULT 'auto'
    CHECK (ad_format IN ('auto', 'rectangle', 'horizontal', 'fluid')),
  is_enabled boolean NOT NULL DEFAULT false,
  min_height_px integer NOT NULL DEFAULT 100 CHECK (min_height_px BETWEEN 50 AND 600),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS ad_slots_set_updated_at ON public.ad_slots;
CREATE TRIGGER ad_slots_set_updated_at
  BEFORE UPDATE ON public.ad_slots
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.ad_slots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ad_slots_public_read_enabled" ON public.ad_slots;
CREATE POLICY "ad_slots_public_read_enabled"
  ON public.ad_slots FOR SELECT
  TO anon, authenticated
  USING (is_enabled = true OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "ad_slots_admin_write" ON public.ad_slots;
CREATE POLICY "ad_slots_admin_write"
  ON public.ad_slots FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

INSERT INTO public.ad_slots (slot_key, name, placement_surface, ad_format, is_enabled, min_height_px)
VALUES
  ('home-mid-inline', 'Homepage Content Banner Slot', 'HOME_INLINE', 'horizontal', false, 100),
  ('category-mid-inline', 'Category Catalog Content Slot', 'CATEGORY_INLINE', 'horizontal', false, 100),
  ('editorial-article-inline', 'Editorial Guide Content Slot', 'EDITORIAL_INLINE', 'fluid', false, 120)
ON CONFLICT (slot_key) DO NOTHING;

-- ============================================================================
-- 5. AFFILIATE ORDER & CONVERSION RECONCILIATION LEDGER
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.affiliate_conversions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  marketplace_id uuid NOT NULL REFERENCES public.marketplaces(id) ON DELETE RESTRICT,
  offer_id uuid REFERENCES public.product_offers(id) ON DELETE SET NULL,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  outbound_click_id uuid REFERENCES public.outbound_clicks(id) ON DELETE SET NULL,
  external_order_ref text NOT NULL
    CHECK (char_length(trim(external_order_ref)) BETWEEN 2 AND 120),
  external_product_id text,
  utm_campaign text,
  conversion_status text NOT NULL DEFAULT 'TENTATIVE'
    CHECK (conversion_status IN ('TENTATIVE', 'APPROVED', 'DISAPPROVED', 'CANCELLED')),
  order_amount_minor bigint CHECK (order_amount_minor IS NULL OR order_amount_minor >= 0),
  commission_minor bigint CHECK (commission_minor IS NULL OR commission_minor >= 0),
  currency text NOT NULL DEFAULT 'INR' CHECK (currency IN ('INR', 'USD', 'EUR', 'GBP')),
  reported_at timestamptz NOT NULL DEFAULT now(),
  reconciled_at timestamptz,
  reconciliation_notes text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT affiliate_conversions_mkt_order_unique UNIQUE (marketplace_id, external_order_ref)
);

CREATE INDEX IF NOT EXISTS affiliate_conversions_reported_idx
  ON public.affiliate_conversions (reported_at DESC, conversion_status);

CREATE INDEX IF NOT EXISTS affiliate_conversions_campaign_idx
  ON public.affiliate_conversions (utm_campaign);

DROP TRIGGER IF EXISTS affiliate_conversions_set_updated_at ON public.affiliate_conversions;
CREATE TRIGGER affiliate_conversions_set_updated_at
  BEFORE UPDATE ON public.affiliate_conversions
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.affiliate_conversions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "affiliate_conversions_admin_only" ON public.affiliate_conversions;
CREATE POLICY "affiliate_conversions_admin_only"
  ON public.affiliate_conversions FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- ============================================================================
-- 6. ADMIN PHASE 10 ANALYTICS, AFFILIATE ATTRIBUTION & ENGAGEMENT RPC
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_admin_phase10_analytics_report(
  days_back integer DEFAULT 30
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_days integer := LEAST(GREATEST(COALESCE(days_back, 30), 1), 365);
  v_since timestamptz := now() - make_interval(days => v_days);
  v_daily_visitors integer := 0;
  v_total_unique_visitors integer := 0;
  v_returning_visitors integer := 0;
  v_total_page_views integer := 0;
  v_total_product_views integer := 0;
  v_total_saved_deals integer := 0;
  v_total_searches integer := 0;
  v_total_outbound_clicks integer := 0;
  v_ctr_percent numeric(6, 2) := 0;
  v_notification_opt_in_users integer := 0;
  v_notifications_sent integer := 0;
  v_notifications_read integer := 0;
  v_notifications_failed integer := 0;
  v_daily_visitor_series jsonb := '[]'::jsonb;
  v_top_brands jsonb := '[]'::jsonb;
  v_top_searches jsonb := '[]'::jsonb;
  v_clicks_by_marketplace jsonb := '[]'::jsonb;
  v_clicks_by_category jsonb := '[]'::jsonb;
  v_clicks_by_product jsonb := '[]'::jsonb;
  v_clicks_by_channel jsonb := '[]'::jsonb;
  v_campaign_performance jsonb := '[]'::jsonb;
  v_conversion_summary jsonb := '{}'::jsonb;
BEGIN
  IF auth.role() <> 'service_role' AND NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Administrator role required for Phase 10 analytics reports.'
      USING ERRCODE = '42501';
  END IF;

  SELECT
    COUNT(DISTINCT visitor_token_hash) FILTER (
      WHERE visited_at >= date_trunc('day', now())
    )::integer,
    COUNT(DISTINCT visitor_token_hash)::integer,
    COUNT(DISTINCT visitor_token_hash) FILTER (WHERE is_returning = true)::integer,
    COUNT(*)::integer
  INTO
    v_daily_visitors,
    v_total_unique_visitors,
    v_returning_visitors,
    v_total_page_views
  FROM public.analytics_visit_events
  WHERE visited_at >= v_since;

  SELECT (
    (SELECT COUNT(*) FROM public.product_view_events WHERE viewed_at >= v_since) +
    (SELECT COUNT(*) FROM public.recently_viewed WHERE viewed_at >= v_since)
  )::integer INTO v_total_product_views;

  SELECT COUNT(*)::integer
  INTO v_total_saved_deals
  FROM public.saved_products
  WHERE created_at >= v_since;

  SELECT COUNT(*)::integer
  INTO v_total_searches
  FROM public.search_history
  WHERE searched_at >= v_since;

  SELECT COUNT(*)::integer
  INTO v_total_outbound_clicks
  FROM public.outbound_clicks
  WHERE clicked_at >= v_since;

  v_ctr_percent := CASE
    WHEN v_total_product_views > 0
      THEN ROUND((v_total_outbound_clicks::numeric / v_total_product_views::numeric) * 100, 2)
    ELSE 0::numeric(6, 2)
  END;

  SELECT COUNT(*)::integer
  INTO v_notification_opt_in_users
  FROM public.user_notification_preferences
  WHERE unsubscribed_all = false
    AND (email_alerts_enabled = true OR sms_alerts_enabled = true OR push_alerts_enabled = true);

  SELECT
    COUNT(*) FILTER (WHERE status = 'SENT')::integer,
    COUNT(*) FILTER (WHERE status = 'READ')::integer,
    COUNT(*) FILTER (WHERE status = 'FAILED')::integer
  INTO
    v_notifications_sent,
    v_notifications_read,
    v_notifications_failed
  FROM public.notifications
  WHERE created_at >= v_since;

  SELECT COALESCE(jsonb_agg(row_to_json(d)), '[]'::jsonb)
  INTO v_daily_visitor_series
  FROM (
    SELECT
      to_char(date_trunc('day', visited_at), 'YYYY-MM-DD') AS day,
      COUNT(DISTINCT visitor_token_hash)::integer AS unique_visitors,
      COUNT(DISTINCT visitor_token_hash) FILTER (WHERE is_returning = true)::integer AS returning_visitors,
      COUNT(*)::integer AS page_views
    FROM public.analytics_visit_events
    WHERE visited_at >= now() - interval '14 days'
    GROUP BY date_trunc('day', visited_at)
    ORDER BY date_trunc('day', visited_at) DESC
    LIMIT 14
  ) d;

  SELECT COALESCE(jsonb_agg(row_to_json(tb)), '[]'::jsonb)
  INTO v_top_brands
  FROM (
    SELECT
      b.id,
      b.slug,
      b.name,
      COUNT(DISTINCT p.id)::integer AS product_count,
      COALESCE(SUM(oc.click_cnt), 0)::integer AS click_count,
      COALESCE(SUM(sp.save_cnt), 0)::integer AS save_count
    FROM public.brands b
    LEFT JOIN public.products p ON p.brand_id = b.id
    LEFT JOIN (
      SELECT product_id, COUNT(*)::integer AS click_cnt
      FROM public.outbound_clicks
      WHERE clicked_at >= v_since
      GROUP BY product_id
    ) oc ON oc.product_id = p.id
    LEFT JOIN (
      SELECT product_id, COUNT(*)::integer AS save_cnt
      FROM public.saved_products
      WHERE created_at >= v_since
      GROUP BY product_id
    ) sp ON sp.product_id = p.id
    WHERE b.is_active = true
    GROUP BY b.id, b.slug, b.name
    ORDER BY COALESCE(SUM(oc.click_cnt), 0) + COALESCE(SUM(sp.save_cnt), 0) DESC, COUNT(DISTINCT p.id) DESC, b.name ASC
    LIMIT 8
  ) tb;

  SELECT COALESCE(jsonb_agg(row_to_json(ts)), '[]'::jsonb)
  INTO v_top_searches
  FROM (
    SELECT
      MIN(trim(query_text)) AS query_text,
      COUNT(*)::integer AS search_count,
      ROUND(AVG(result_count))::integer AS avg_results
    FROM public.search_history
    WHERE searched_at >= v_since
    GROUP BY lower(trim(query_text))
    ORDER BY search_count DESC, MAX(searched_at) DESC
    LIMIT 10
  ) ts;

  SELECT COALESCE(jsonb_agg(row_to_json(cm)), '[]'::jsonb)
  INTO v_clicks_by_marketplace
  FROM (
    SELECT
      m.id AS marketplace_id,
      m.code AS marketplace_code,
      m.name AS marketplace_name,
      COUNT(oc.id)::integer AS click_count
    FROM public.marketplaces m
    LEFT JOIN public.outbound_clicks oc
      ON oc.marketplace_id = m.id
      AND oc.clicked_at >= v_since
    GROUP BY m.id, m.code, m.name
    ORDER BY click_count DESC, m.name ASC
  ) cm;

  SELECT COALESCE(jsonb_agg(row_to_json(cc)), '[]'::jsonb)
  INTO v_clicks_by_category
  FROM (
    SELECT
      c.id AS category_id,
      c.slug AS category_slug,
      c.name AS category_name,
      c.department,
      COUNT(oc.id)::integer AS click_count
    FROM public.outbound_clicks oc
    INNER JOIN public.products p ON p.id = oc.product_id
    INNER JOIN public.categories c ON c.id = COALESCE(oc.category_id, p.category_id)
    WHERE oc.clicked_at >= v_since
    GROUP BY c.id, c.slug, c.name, c.department
    ORDER BY click_count DESC, c.name ASC
    LIMIT 10
  ) cc;

  SELECT COALESCE(jsonb_agg(row_to_json(cp)), '[]'::jsonb)
  INTO v_clicks_by_product
  FROM (
    SELECT
      p.id AS product_id,
      p.slug AS product_slug,
      p.title AS product_title,
      COUNT(oc.id)::integer AS click_count
    FROM public.outbound_clicks oc
    INNER JOIN public.products p ON p.id = oc.product_id
    WHERE oc.clicked_at >= v_since
    GROUP BY p.id, p.slug, p.title
    ORDER BY click_count DESC, p.title ASC
    LIMIT 10
  ) cp;

  SELECT COALESCE(jsonb_agg(row_to_json(ch)), '[]'::jsonb)
  INTO v_clicks_by_channel
  FROM (
    SELECT
      acquisition_channel AS channel,
      COUNT(*)::integer AS click_count
    FROM public.outbound_clicks
    WHERE clicked_at >= v_since
    GROUP BY acquisition_channel
    ORDER BY click_count DESC
  ) ch;

  SELECT COALESCE(jsonb_agg(row_to_json(cmp)), '[]'::jsonb)
  INTO v_campaign_performance
  FROM (
    SELECT
      COALESCE(NULLIF(trim(oc.utm_campaign), ''), '(direct / untagged)') AS campaign,
      COALESCE(NULLIF(trim(oc.utm_source), ''), 'none') AS utm_source,
      oc.acquisition_channel AS channel,
      COUNT(oc.id)::integer AS click_count,
      COUNT(ac.id)::integer AS conversion_count,
      COALESCE(SUM(ac.commission_minor) FILTER (WHERE ac.conversion_status = 'APPROVED'), 0)::bigint AS approved_commission_minor
    FROM public.outbound_clicks oc
    LEFT JOIN public.affiliate_conversions ac ON ac.outbound_click_id = oc.id
    WHERE oc.clicked_at >= v_since
    GROUP BY
      COALESCE(NULLIF(trim(oc.utm_campaign), ''), '(direct / untagged)'),
      COALESCE(NULLIF(trim(oc.utm_source), ''), 'none'),
      oc.acquisition_channel
    ORDER BY click_count DESC
    LIMIT 12
  ) cmp;

  SELECT jsonb_build_object(
    'totalReported', COUNT(*)::integer,
    'approvedCount', COUNT(*) FILTER (WHERE conversion_status = 'APPROVED')::integer,
    'tentativeCount', COUNT(*) FILTER (WHERE conversion_status = 'TENTATIVE')::integer,
    'disapprovedCount', COUNT(*) FILTER (WHERE conversion_status IN ('DISAPPROVED', 'CANCELLED'))::integer,
    'approvedOrderAmountMinor', COALESCE(SUM(order_amount_minor) FILTER (WHERE conversion_status = 'APPROVED'), 0)::bigint,
    'approvedCommissionMinor', COALESCE(SUM(commission_minor) FILTER (WHERE conversion_status = 'APPROVED'), 0)::bigint
  )
  INTO v_conversion_summary
  FROM public.affiliate_conversions
  WHERE reported_at >= v_since;

  RETURN jsonb_build_object(
    'windowDays', v_days,
    'dailyVisitors', v_daily_visitors,
    'totalUniqueVisitors', v_total_unique_visitors,
    'returningVisitors', v_returning_visitors,
    'totalPageViews', v_total_page_views,
    'totalProductViews', v_total_product_views,
    'totalSavedDeals', v_total_saved_deals,
    'totalSearches', v_total_searches,
    'totalOutboundClicks', v_total_outbound_clicks,
    'clickThroughRatePercent', v_ctr_percent,
    'notificationOptInUsers', v_notification_opt_in_users,
    'notificationsSent', v_notifications_sent,
    'notificationsRead', v_notifications_read,
    'notificationsFailed', v_notifications_failed,
    'dailyVisitorSeries', v_daily_visitor_series,
    'topBrands', v_top_brands,
    'topSearches', v_top_searches,
    'clicksByMarketplace', v_clicks_by_marketplace,
    'clicksByCategory', v_clicks_by_category,
    'clicksByProduct', v_clicks_by_product,
    'clicksByChannel', v_clicks_by_channel,
    'campaignPerformance', v_campaign_performance,
    'conversionSummary', v_conversion_summary
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_admin_phase10_analytics_report(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_admin_phase10_analytics_report(integer) TO authenticated, service_role;
