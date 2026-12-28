-- Phase 08 Migration 10: Deal Lifecycle, Freshness Windows, Price/Stock Automation, Job Reliability & Notifications

-- ============================================================================
-- 1. DEAL LIFECYCLE ENUM, EDITORIAL LABELS & PRODUCT OFFER MONITORING COLUMNS
-- ============================================================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_type t
    INNER JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'deal_lifecycle_status'
  ) THEN
    CREATE TYPE public.deal_lifecycle_status AS ENUM (
      'ACTIVE',
      'EXPIRED',
      'PAUSED',
      'UNAVAILABLE',
      'NEEDS_VERIFICATION'
    );
  END IF;
END $$;

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS editorial_labels text[] NOT NULL DEFAULT '{}'::text[];

ALTER TABLE public.products
  DROP CONSTRAINT IF EXISTS products_editorial_labels_check;

ALTER TABLE public.products
  ADD CONSTRAINT products_editorial_labels_check
  CHECK (editorial_labels <@ ARRAY['BEST_DEAL', 'EDITORS_PICK', 'LIMITED_OFFER']::text[]);

ALTER TABLE public.product_offers
  ADD COLUMN IF NOT EXISTS deal_status public.deal_lifecycle_status NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN IF NOT EXISTS verified_until timestamptz,
  ADD COLUMN IF NOT EXISTS stale_after_hours integer NOT NULL DEFAULT 24
    CHECK (stale_after_hours BETWEEN 1 AND 720),
  ADD COLUMN IF NOT EXISTS failure_streak integer NOT NULL DEFAULT 0
    CHECK (failure_streak >= 0);

CREATE INDEX IF NOT EXISTS product_offers_deal_lifecycle_idx
  ON public.product_offers (deal_status, verified_until, last_checked_at);

-- Allow public storefront queries to surface active offers plus stale offers marked
-- NEEDS_VERIFICATION so the UI can warn users honestly instead of silently breaking pages.
DROP POLICY IF EXISTS "product_offers_public_read_published_active" ON public.product_offers;
CREATE POLICY "product_offers_public_read_published_active"
  ON public.product_offers FOR SELECT
  TO anon, authenticated
  USING (
    public.is_admin(auth.uid())
    OR (
      is_active = true
      AND is_demo = false
      AND deal_status IN ('ACTIVE', 'NEEDS_VERIFICATION')
      AND EXISTS (
        SELECT 1 FROM public.products p
        WHERE p.id = product_offers.product_id
          AND p.publishing_status = 'PUBLISHED'
          AND p.is_demo = false
      )
    )
  );

-- ============================================================================
-- 2. PRICE HISTORY MRP/DIRECTION METADATA, DEAL EVENTS & SYNC TYPE EXTENSIONS
-- ============================================================================

ALTER TABLE public.price_history
  ADD COLUMN IF NOT EXISTS previous_mrp numeric(12, 2) CHECK (previous_mrp IS NULL OR previous_mrp > 0),
  ADD COLUMN IF NOT EXISTS new_mrp numeric(12, 2) CHECK (new_mrp IS NULL OR new_mrp > 0),
  ADD COLUMN IF NOT EXISTS change_type text NOT NULL DEFAULT 'INITIAL'
    CHECK (change_type IN ('INITIAL', 'PRICE_DROP', 'PRICE_INCREASE', 'MRP_CHANGE'));

DO $$
DECLARE
  v_con record;
BEGIN
  FOR v_con IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.deal_events'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%event_type%'
  LOOP
    EXECUTE format('ALTER TABLE public.deal_events DROP CONSTRAINT %I', v_con.conname);
  END LOOP;
END $$;

ALTER TABLE public.deal_events
  ADD CONSTRAINT deal_events_event_type_check
  CHECK (
    event_type IN (
      'PRICE_DROP',
      'PRICE_INCREASE',
      'HISTORICAL_LOW',
      'BACK_IN_STOCK',
      'OUT_OF_STOCK',
      'DEAL_EXPIRING',
      'DEAL_EXPIRED',
      'NEEDS_VERIFICATION'
    )
  );

ALTER TABLE public.sync_logs
  DROP CONSTRAINT IF EXISTS sync_logs_sync_type_check;

ALTER TABLE public.sync_logs
  ADD CONSTRAINT sync_logs_sync_type_check
  CHECK (
    sync_type IN (
      'CATEGORY_FEED',
      'DELTA_FEED',
      'OFFERS_FEED',
      'DOTD_FEED',
      'KEYWORD_SEARCH',
      'PRODUCT_LOOKUP',
      'FULL_FEED',
      'INITIAL_FULL',
      'SCHEDULED_DELTA',
      'LIFECYCLE_SWEEP',
      'DEAD_LETTER_RETRY',
      'MOCK_DEMO'
    )
  );

-- ============================================================================
-- 3. JOB RELIABILITY, DEAD-LETTER QUEUE & OPERATIONAL ALERTS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.automation_job_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_name text NOT NULL CHECK (char_length(trim(job_name)) > 0),
  idempotency_key text,
  trigger_source text NOT NULL DEFAULT 'ADMIN_MANUAL'
    CHECK (trigger_source IN ('CRON', 'EDGE_FUNCTION', 'ADMIN_MANUAL')),
  status text NOT NULL DEFAULT 'QUEUED'
    CHECK (status IN ('QUEUED', 'RUNNING', 'SUCCEEDED', 'PARTIAL', 'FAILED', 'DEAD_LETTERED')),
  attempt_count integer NOT NULL DEFAULT 1 CHECK (attempt_count >= 1),
  max_attempts integer NOT NULL DEFAULT 3 CHECK (max_attempts BETWEEN 1 AND 10),
  next_retry_at timestamptz,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  duration_ms integer CHECK (duration_ms IS NULL OR duration_ms >= 0),
  summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  error_message text,
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS automation_job_runs_idempotency_unique_idx
  ON public.automation_job_runs (idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS automation_job_runs_status_started_idx
  ON public.automation_job_runs (status, started_at DESC);

ALTER TABLE public.automation_job_runs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "automation_job_runs_admin_only" ON public.automation_job_runs;
CREATE POLICY "automation_job_runs_admin_only"
  ON public.automation_job_runs FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

CREATE TABLE IF NOT EXISTS public.failed_sync_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_run_id uuid REFERENCES public.automation_job_runs(id) ON DELETE SET NULL,
  sync_log_id uuid REFERENCES public.sync_logs(id) ON DELETE SET NULL,
  marketplace_id uuid REFERENCES public.marketplaces(id) ON DELETE SET NULL,
  job_type text NOT NULL CHECK (char_length(trim(job_type)) > 0),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  idempotency_key text,
  attempt_count integer NOT NULL DEFAULT 1 CHECK (attempt_count >= 1),
  max_attempts integer NOT NULL DEFAULT 3 CHECK (max_attempts BETWEEN 1 AND 10),
  last_error text NOT NULL,
  status text NOT NULL DEFAULT 'PENDING_RETRY'
    CHECK (status IN ('PENDING_RETRY', 'DEAD_LETTERED', 'RESOLVED', 'DISMISSED')),
  next_retry_at timestamptz,
  resolved_at timestamptz,
  resolved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  resolution_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS failed_sync_jobs_status_created_idx
  ON public.failed_sync_jobs (status, created_at DESC);

ALTER TABLE public.failed_sync_jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "failed_sync_jobs_admin_only" ON public.failed_sync_jobs;
CREATE POLICY "failed_sync_jobs_admin_only"
  ON public.failed_sync_jobs FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

DROP TRIGGER IF EXISTS failed_sync_jobs_set_updated_at ON public.failed_sync_jobs;
CREATE TRIGGER failed_sync_jobs_set_updated_at
  BEFORE UPDATE ON public.failed_sync_jobs
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.operational_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  alert_key text NOT NULL CHECK (char_length(trim(alert_key)) > 0),
  severity text NOT NULL DEFAULT 'WARNING'
    CHECK (severity IN ('INFO', 'WARNING', 'CRITICAL')),
  title text NOT NULL CHECK (char_length(trim(title)) > 0),
  message text NOT NULL CHECK (char_length(trim(message)) > 0),
  failure_count integer NOT NULL DEFAULT 1 CHECK (failure_count >= 1),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'OPEN'
    CHECK (status IN ('OPEN', 'ACKNOWLEDGED', 'RESOLVED')),
  acknowledged_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  acknowledged_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS operational_alerts_status_created_idx
  ON public.operational_alerts (status, created_at DESC);

ALTER TABLE public.operational_alerts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "operational_alerts_admin_only" ON public.operational_alerts;
CREATE POLICY "operational_alerts_admin_only"
  ON public.operational_alerts FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- ============================================================================
-- 4. NOTIFICATION ENGINE, GRANULAR OPT-IN PREFERENCES & FUTURE PUSH ARCHITECTURE
-- ============================================================================

ALTER TABLE public.user_notification_preferences
  ADD COLUMN IF NOT EXISTS price_drop_alerts boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS back_in_stock_alerts boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS new_deal_alerts boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS saved_product_updates boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS deal_expiry_reminders boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS push_alerts_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS unsubscribed_all boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.user_push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint text NOT NULL CHECK (endpoint ~ '^https://'),
  p256dh_key text NOT NULL CHECK (char_length(trim(p256dh_key)) > 0),
  auth_key text NOT NULL CHECK (char_length(trim(auth_key)) > 0),
  device_label text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_push_subscriptions_user_endpoint_unique UNIQUE (user_id, endpoint)
);

ALTER TABLE public.user_push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_push_subscriptions_owner_all" ON public.user_push_subscriptions;
CREATE POLICY "user_push_subscriptions_owner_all"
  ON public.user_push_subscriptions FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP TRIGGER IF EXISTS user_push_subscriptions_set_updated_at ON public.user_push_subscriptions;
CREATE TRIGGER user_push_subscriptions_set_updated_at
  BEFORE UPDATE ON public.user_push_subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DO $$
DECLARE
  v_con record;
BEGIN
  FOR v_con IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.notifications'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%channel%'
  LOOP
    EXECUTE format('ALTER TABLE public.notifications DROP CONSTRAINT %I', v_con.conname);
  END LOOP;
END $$;

ALTER TABLE public.notifications
  ADD CONSTRAINT notifications_channel_check
  CHECK (channel IN ('IN_APP', 'EMAIL', 'SMS', 'PUSH'));

ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS notification_type text NOT NULL DEFAULT 'SYSTEM_ALERT'
    CHECK (
      notification_type IN (
        'PRICE_DROP_ALERT',
        'BACK_IN_STOCK',
        'NEW_DEAL_ALERT',
        'SAVED_PRODUCT_UPDATE',
        'DEAL_EXPIRY_REMINDER',
        'SYSTEM_ALERT'
      )
    ),
  ADD COLUMN IF NOT EXISTS product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS offer_id uuid REFERENCES public.product_offers(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS recipient_address text,
  ADD COLUMN IF NOT EXISTS failure_reason text,
  ADD COLUMN IF NOT EXISTS attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  ADD COLUMN IF NOT EXISTS max_attempts integer NOT NULL DEFAULT 3 CHECK (max_attempts BETWEEN 1 AND 10),
  ADD COLUMN IF NOT EXISTS next_retry_at timestamptz,
  ADD COLUMN IF NOT EXISTS idempotency_key text;

CREATE UNIQUE INDEX IF NOT EXISTS notifications_idempotency_unique_idx
  ON public.notifications (idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS notifications_dispatch_queue_idx
  ON public.notifications (status, next_retry_at, created_at)
  WHERE status IN ('QUEUED', 'FAILED');

-- ============================================================================
-- 5. UPGRADE DISCOVERY SEARCH RPC FOR LIFECYCLE, FRESHNESS & EDITORIAL LABELS
-- ============================================================================

DROP FUNCTION IF EXISTS public.search_discovery_products(
  text,
  text,
  text,
  text,
  numeric,
  numeric,
  integer,
  integer,
  text,
  text,
  text,
  text,
  numeric,
  text,
  integer,
  integer
);

CREATE OR REPLACE FUNCTION public.search_discovery_products(
  search_query text DEFAULT NULL,
  department_slug text DEFAULT NULL,
  category_slug text DEFAULT NULL,
  brand_slug text DEFAULT NULL,
  min_price numeric DEFAULT NULL,
  max_price numeric DEFAULT NULL,
  min_discount integer DEFAULT NULL,
  max_discount integer DEFAULT NULL,
  marketplace_code text DEFAULT NULL,
  availability_filter text DEFAULT 'ALL',
  size_filter text DEFAULT NULL,
  color_filter text DEFAULT NULL,
  min_rating numeric DEFAULT NULL,
  sort_by text DEFAULT 'recommended',
  result_limit integer DEFAULT 12,
  result_offset integer DEFAULT 0
)
RETURNS TABLE (
  product_id uuid,
  slug text,
  title text,
  description text,
  product_type public.product_type,
  featured_status public.featured_status,
  editorial_labels text[],
  brand_id uuid,
  brand_slug text,
  brand_name text,
  category_id uuid,
  category_slug text,
  category_name text,
  department text,
  lowest_selling_price numeric(12, 2),
  corresponding_mrp numeric(12, 2),
  highest_discount_percent integer,
  primary_offer_id uuid,
  primary_marketplace_code text,
  primary_marketplace_name text,
  primary_stock_status public.stock_status,
  primary_deal_status public.deal_lifecycle_status,
  primary_last_checked_at timestamptz,
  primary_verified_until timestamptz,
  primary_offer_expiry timestamptz,
  primary_seller_name text,
  primary_seller_rating numeric(3, 2),
  primary_image_url text,
  primary_image_bucket text,
  primary_image_path text,
  primary_image_alt text,
  product_rating numeric(3, 2),
  product_rating_count integer,
  available_sizes text[],
  available_colors text[],
  popularity_score bigint,
  trending_score bigint,
  has_recent_price_drop boolean,
  published_at timestamptz,
  created_at timestamptz,
  total_count bigint
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH filtered_offers AS (
    SELECT
      po.*,
      m.code AS mkt_code,
      m.name AS mkt_name,
      (
        po.deal_status = 'ACTIVE'
        AND (po.offer_expiry IS NULL OR po.offer_expiry > now())
        AND (
          po.verified_until IS NULL
          OR po.verified_until > now()
        )
        AND (
          po.last_checked_at IS NULL
          OR po.last_checked_at >= now() - make_interval(hours => po.stale_after_hours)
        )
      ) AS is_fresh_verified
    FROM public.product_offers po
    INNER JOIN public.marketplaces m ON m.id = po.marketplace_id AND m.is_active = true
    WHERE po.is_active = true
      AND po.is_demo = false
      AND po.deal_status IN ('ACTIVE', 'NEEDS_VERIFICATION')
      AND (po.offer_expiry IS NULL OR po.offer_expiry > now())
      AND (marketplace_code IS NULL OR m.code = marketplace_code)
  ),
  best_offer_per_product AS (
    SELECT DISTINCT ON (fo.product_id)
      fo.product_id,
      fo.id AS offer_id,
      fo.selling_price,
      fo.mrp,
      fo.discount_percent,
      fo.mkt_code,
      fo.mkt_name,
      CASE
        WHEN fo.is_fresh_verified THEN fo.stock_status
        ELSE 'UNKNOWN'::public.stock_status
      END AS effective_stock_status,
      CASE
        WHEN fo.is_fresh_verified THEN fo.deal_status
        ELSE 'NEEDS_VERIFICATION'::public.deal_lifecycle_status
      END AS effective_deal_status,
      fo.last_checked_at,
      fo.verified_until,
      fo.offer_expiry,
      fo.seller_name,
      fo.seller_rating
    FROM filtered_offers fo
    ORDER BY
      fo.product_id,
      CASE WHEN fo.is_fresh_verified AND fo.stock_status = 'IN_STOCK' THEN 0 ELSE 1 END,
      fo.selling_price ASC
  ),
  product_aggregates AS (
    SELECT
      p.id,
      COALESCE(
        ARRAY_AGG(DISTINCT pv.size_code) FILTER (WHERE pv.is_active = true AND pv.size_code IS NOT NULL),
        ARRAY[]::text[]
      ) AS sizes,
      COALESCE(
        ARRAY_AGG(DISTINCT pv.color_name) FILTER (WHERE pv.is_active = true AND pv.color_name IS NOT NULL),
        ARRAY[]::text[]
      ) AS colors,
      COALESCE(
        ARRAY_AGG(DISTINCT pt.tag) FILTER (WHERE pt.tag IS NOT NULL),
        ARRAY[]::text[]
      ) AS tags,
      COALESCE((
        SELECT img.external_url
        FROM public.product_images img
        WHERE img.product_id = p.id
        ORDER BY img.is_primary DESC, img.sort_order ASC
        LIMIT 1
      ), NULL) AS image_url,
      COALESCE((
        SELECT img.storage_bucket
        FROM public.product_images img
        WHERE img.product_id = p.id
        ORDER BY img.is_primary DESC, img.sort_order ASC
        LIMIT 1
      ), NULL) AS image_bucket,
      COALESCE((
        SELECT img.storage_path
        FROM public.product_images img
        WHERE img.product_id = p.id
        ORDER BY img.is_primary DESC, img.sort_order ASC
        LIMIT 1
      ), NULL) AS image_path,
      COALESCE((
        SELECT img.alt_text
        FROM public.product_images img
        WHERE img.product_id = p.id
        ORDER BY img.is_primary DESC, img.sort_order ASC
        LIMIT 1
      ), p.title) AS image_alt,
      (
        (SELECT COUNT(*) FROM public.product_view_events pve WHERE pve.product_id = p.id) +
        (SELECT COUNT(*) * 2 FROM public.saved_products sp WHERE sp.product_id = p.id) +
        (SELECT COUNT(*) * 3 FROM public.outbound_clicks oc WHERE oc.product_id = p.id)
      )::bigint AS popularity_score,
      (
        (SELECT COUNT(*) FROM public.product_view_events pve WHERE pve.product_id = p.id AND pve.viewed_at >= now() - interval '7 days') +
        (SELECT COUNT(*) * 2 FROM public.saved_products sp WHERE sp.product_id = p.id AND sp.created_at >= now() - interval '7 days') +
        (SELECT COUNT(*) * 3 FROM public.outbound_clicks oc WHERE oc.product_id = p.id AND oc.clicked_at >= now() - interval '7 days')
      )::bigint AS trending_score,
      EXISTS (
        SELECT 1
        FROM public.deal_events de
        WHERE de.product_id = p.id
          AND de.event_type = 'PRICE_DROP'
          AND de.detected_at >= now() - interval '14 days'
      ) AS has_recent_price_drop
    FROM public.products p
    LEFT JOIN public.product_variants pv ON pv.product_id = p.id
    LEFT JOIN public.product_tags pt ON pt.product_id = p.id
    WHERE p.publishing_status = 'PUBLISHED'
      AND p.is_demo = false
    GROUP BY p.id
  ),
  matched AS (
    SELECT
      p.id AS product_id,
      p.slug,
      p.title,
      p.description,
      p.product_type,
      p.featured_status,
      p.editorial_labels,
      b.id AS brand_id,
      b.slug AS brand_slug,
      b.name AS brand_name,
      c.id AS category_id,
      c.slug AS category_slug,
      c.name AS category_name,
      c.department,
      bo.selling_price AS lowest_selling_price,
      bo.mrp AS corresponding_mrp,
      bo.discount_percent AS highest_discount_percent,
      bo.offer_id AS primary_offer_id,
      bo.mkt_code AS primary_marketplace_code,
      bo.mkt_name AS primary_marketplace_name,
      bo.effective_stock_status AS primary_stock_status,
      bo.effective_deal_status AS primary_deal_status,
      bo.last_checked_at AS primary_last_checked_at,
      bo.verified_until AS primary_verified_until,
      bo.offer_expiry AS primary_offer_expiry,
      bo.seller_name AS primary_seller_name,
      bo.seller_rating AS primary_seller_rating,
      pa.image_url AS primary_image_url,
      pa.image_bucket AS primary_image_bucket,
      pa.image_path AS primary_image_path,
      pa.image_alt AS primary_image_alt,
      p.product_rating,
      p.product_rating_count,
      pa.sizes AS available_sizes,
      pa.colors AS available_colors,
      pa.popularity_score,
      pa.trending_score,
      pa.has_recent_price_drop,
      p.published_at,
      p.created_at,
      CASE
        WHEN NULLIF(trim(COALESCE(search_query, '')), '') IS NULL THEN 1.0::real
        ELSE ts_rank(p.search_vector, websearch_to_tsquery('english', search_query))
      END AS search_rank
    FROM public.products p
    INNER JOIN public.brands b ON b.id = p.brand_id AND b.is_active = true
    INNER JOIN public.categories c ON c.id = p.category_id AND c.is_active = true
    INNER JOIN product_aggregates pa ON pa.id = p.id
    LEFT JOIN best_offer_per_product bo ON bo.product_id = p.id
    WHERE p.publishing_status = 'PUBLISHED'
      AND p.is_demo = false
      AND (department_slug IS NULL OR c.department = department_slug)
      AND (
        category_slug IS NULL
        OR c.slug = category_slug
        OR EXISTS (
          SELECT 1
          FROM public.product_categories pc
          INNER JOIN public.categories pc_cat ON pc_cat.id = pc.category_id
          WHERE pc.product_id = p.id AND pc_cat.slug = category_slug
        )
      )
      AND (brand_slug IS NULL OR b.slug = brand_slug)
      AND (marketplace_code IS NULL OR bo.offer_id IS NOT NULL)
      AND (min_price IS NULL OR bo.selling_price >= min_price)
      AND (max_price IS NULL OR bo.selling_price <= max_price)
      AND (min_discount IS NULL OR bo.discount_percent >= min_discount)
      AND (max_discount IS NULL OR bo.discount_percent <= max_discount)
      AND (
        availability_filter IS NULL
        OR availability_filter = 'ALL'
        OR (availability_filter = 'IN_STOCK' AND bo.effective_stock_status = 'IN_STOCK')
        OR (availability_filter = 'OUT_OF_STOCK' AND bo.effective_stock_status = 'OUT_OF_STOCK')
      )
      AND (
        size_filter IS NULL
        OR EXISTS (
          SELECT 1 FROM unnest(pa.sizes) s WHERE lower(s) = lower(size_filter)
        )
      )
      AND (
        color_filter IS NULL
        OR EXISTS (
          SELECT 1 FROM unnest(pa.colors) cl WHERE lower(cl) = lower(color_filter)
        )
      )
      AND (min_rating IS NULL OR p.product_rating >= min_rating)
      AND (
        NULLIF(trim(COALESCE(search_query, '')), '') IS NULL
        OR p.search_vector @@ websearch_to_tsquery('english', search_query)
        OR p.title ILIKE '%' || trim(search_query) || '%'
        OR COALESCE(p.description, '') ILIKE '%' || trim(search_query) || '%'
        OR b.name ILIKE '%' || trim(search_query) || '%'
        OR c.name ILIKE '%' || trim(search_query) || '%'
        OR c.department ILIKE '%' || trim(search_query) || '%'
        OR EXISTS (
          SELECT 1 FROM unnest(pa.tags) t WHERE t ILIKE '%' || trim(search_query) || '%'
        )
        OR p.specifications::text ILIKE '%' || trim(search_query) || '%'
      )
  )
  SELECT
    m.product_id,
    m.slug,
    m.title,
    m.description,
    m.product_type,
    m.featured_status,
    m.editorial_labels,
    m.brand_id,
    m.brand_slug,
    m.brand_name,
    m.category_id,
    m.category_slug,
    m.category_name,
    m.department,
    m.lowest_selling_price,
    m.corresponding_mrp,
    m.highest_discount_percent,
    m.primary_offer_id,
    m.primary_marketplace_code,
    m.primary_marketplace_name,
    m.primary_stock_status,
    m.primary_deal_status,
    m.primary_last_checked_at,
    m.primary_verified_until,
    m.primary_offer_expiry,
    m.primary_seller_name,
    m.primary_seller_rating,
    m.primary_image_url,
    m.primary_image_bucket,
    m.primary_image_path,
    m.primary_image_alt,
    m.product_rating,
    m.product_rating_count,
    m.available_sizes,
    m.available_colors,
    m.popularity_score,
    m.trending_score,
    m.has_recent_price_drop,
    m.published_at,
    m.created_at,
    COUNT(*) OVER () AS total_count
  FROM matched m
  ORDER BY
    CASE WHEN sort_by = 'price_asc' THEN m.lowest_selling_price END ASC NULLS LAST,
    CASE WHEN sort_by = 'price_desc' THEN m.lowest_selling_price END DESC NULLS LAST,
    CASE WHEN sort_by = 'discount_desc' THEN m.highest_discount_percent END DESC NULLS LAST,
    CASE WHEN sort_by = 'popular' THEN m.popularity_score END DESC,
    CASE WHEN sort_by = 'trending' THEN m.trending_score END DESC,
    CASE WHEN sort_by = 'newest' THEN COALESCE(m.published_at, m.created_at) END DESC,
    CASE
      WHEN sort_by = 'recommended' THEN (
        m.search_rank * 100.0 +
        CASE m.featured_status
          WHEN 'HERO' THEN 30
          WHEN 'FEATURED' THEN 20
          WHEN 'TRENDING' THEN 15
          ELSE 0
        END +
        COALESCE(m.highest_discount_percent, 0) * 0.25
      )
    END DESC NULLS LAST,
    m.created_at DESC
  LIMIT LEAST(GREATEST(result_limit, 1), 60)
  OFFSET GREATEST(result_offset, 0);
$$;

-- ============================================================================
-- 6. ADMIN AUTOMATION SUMMARY RPC (STRICTLY GATED TO ADMIN / SUPER_ADMIN)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_admin_automation_summary()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_last_success timestamptz;
  v_total_processed integer;
  v_price_changes integer;
  v_stock_changes integer;
  v_failed_jobs integer;
  v_stale_offers integer;
  v_expired_deals integer;
  v_open_alerts integer;
  v_sent_notifications integer;
  v_failed_notifications integer;
BEGIN
  IF auth.role() <> 'service_role' AND NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Admin privileges required.' USING ERRCODE = '42501';
  END IF;

  SELECT MAX(COALESCE(finished_at, started_at))
  INTO v_last_success
  FROM public.sync_logs
  WHERE status IN ('SUCCEEDED', 'PARTIAL');

  SELECT COALESCE(SUM(records_processed), 0)::integer
  INTO v_total_processed
  FROM public.sync_logs;

  SELECT COUNT(*)::integer
  INTO v_price_changes
  FROM public.price_history
  WHERE previous_price IS NOT NULL;

  SELECT COUNT(*)::integer
  INTO v_stock_changes
  FROM public.stock_history
  WHERE previous_status IS NOT NULL;

  SELECT COUNT(*)::integer
  INTO v_failed_jobs
  FROM public.failed_sync_jobs
  WHERE status IN ('PENDING_RETRY', 'DEAD_LETTERED');

  SELECT COUNT(*)::integer
  INTO v_stale_offers
  FROM public.product_offers
  WHERE deal_status = 'NEEDS_VERIFICATION'
     OR (
       deal_status = 'ACTIVE'
       AND is_active = true
       AND last_checked_at IS NOT NULL
       AND last_checked_at < now() - make_interval(hours => stale_after_hours)
     );

  SELECT COUNT(*)::integer
  INTO v_expired_deals
  FROM public.product_offers
  WHERE deal_status = 'EXPIRED'
     OR (offer_expiry IS NOT NULL AND offer_expiry <= now());

  SELECT COUNT(*)::integer
  INTO v_open_alerts
  FROM public.operational_alerts
  WHERE status = 'OPEN';

  SELECT
    COUNT(*) FILTER (WHERE status IN ('SENT', 'READ'))::integer,
    COUNT(*) FILTER (WHERE status = 'FAILED')::integer
  INTO v_sent_notifications, v_failed_notifications
  FROM public.notifications;

  RETURN jsonb_build_object(
    'lastSuccessfulSyncAt', v_last_success,
    'totalProcessedProducts', v_total_processed,
    'totalChangedOffers', v_price_changes,
    'stockChanges', v_stock_changes,
    'failedSyncJobs', v_failed_jobs,
    'staleOffers', v_stale_offers,
    'expiredDeals', v_expired_deals,
    'openAlerts', v_open_alerts,
    'sentNotifications', v_sent_notifications,
    'failedNotifications', v_failed_notifications
  );
END;
$$;
