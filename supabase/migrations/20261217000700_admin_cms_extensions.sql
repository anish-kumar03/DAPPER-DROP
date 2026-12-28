-- Phase 05 Migration 07: Admin CMS Columns, Category Artwork Bucket, Analytics & Audit Status

-- ============================================================================
-- 1. CATALOGUE & OWNED INVENTORY EXTENSIONS
-- ============================================================================

ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS artwork_storage_bucket text,
  ADD COLUMN IF NOT EXISTS artwork_storage_path text;

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS ownership_owner text,
  ADD COLUMN IF NOT EXISTS internal_sku text,
  ADD COLUMN IF NOT EXISTS owned_inventory_quantity integer
    CHECK (owned_inventory_quantity IS NULL OR owned_inventory_quantity >= 0),
  ADD COLUMN IF NOT EXISTS published_at timestamptz,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS products_internal_sku_unique_idx
  ON public.products (internal_sku)
  WHERE internal_sku IS NOT NULL;

ALTER TABLE public.product_variants
  ADD COLUMN IF NOT EXISTS inventory_quantity integer
    CHECK (inventory_quantity IS NULL OR inventory_quantity >= 0);

-- ============================================================================
-- 2. HOMEPAGE CMS SCHEDULING & AUDIT LOG STATUS
-- ============================================================================

ALTER TABLE public.homepage_sections
  ADD COLUMN IF NOT EXISTS starts_at timestamptz,
  ADD COLUMN IF NOT EXISTS ends_at timestamptz;

ALTER TABLE public.homepage_sections
  DROP CONSTRAINT IF EXISTS homepage_sections_schedule_check;

ALTER TABLE public.homepage_sections
  ADD CONSTRAINT homepage_sections_schedule_check CHECK (
    ends_at IS NULL OR starts_at IS NULL OR ends_at > starts_at
  );

ALTER TABLE public.admin_audit_logs
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'SUCCEEDED'
    CHECK (status IN ('SUCCEEDED', 'FAILED', 'REJECTED'));

-- ============================================================================
-- 3. PRODUCT VIEW EVENTS TELEMETRY (ACTUAL RECORDED VIEWS)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.product_view_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  referrer_path text,
  viewed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS product_view_events_product_viewed_idx
  ON public.product_view_events(product_id, viewed_at DESC);

ALTER TABLE public.product_view_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "product_view_events_insert_valid" ON public.product_view_events;
CREATE POLICY "product_view_events_insert_valid"
  ON public.product_view_events FOR INSERT
  TO anon, authenticated
  WITH CHECK (user_id IS NULL OR user_id = auth.uid());

DROP POLICY IF EXISTS "product_view_events_select_own_or_admin" ON public.product_view_events;
CREATE POLICY "product_view_events_select_own_or_admin"
  ON public.product_view_events FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

-- ============================================================================
-- 4. CATEGORY ARTWORK STORAGE BUCKET & UPDATED POLICIES
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'category-artwork',
  'category-artwork',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "dapper_storage_public_read" ON storage.objects;
CREATE POLICY "dapper_storage_public_read"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (
    bucket_id IN (
      'product-uploads',
      'brand-assets',
      'promotional-banners',
      'editorial-media',
      'category-artwork'
    )
  );

DROP POLICY IF EXISTS "dapper_storage_admin_insert" ON storage.objects;
CREATE POLICY "dapper_storage_admin_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id IN (
      'product-uploads',
      'brand-assets',
      'promotional-banners',
      'editorial-media',
      'category-artwork'
    )
    AND public.is_admin(auth.uid())
  );

DROP POLICY IF EXISTS "dapper_storage_admin_update" ON storage.objects;
CREATE POLICY "dapper_storage_admin_update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id IN (
      'product-uploads',
      'brand-assets',
      'promotional-banners',
      'editorial-media',
      'category-artwork'
    )
    AND public.is_admin(auth.uid())
  )
  WITH CHECK (
    bucket_id IN (
      'product-uploads',
      'brand-assets',
      'promotional-banners',
      'editorial-media',
      'category-artwork'
    )
    AND public.is_admin(auth.uid())
  );

DROP POLICY IF EXISTS "dapper_storage_admin_delete" ON storage.objects;
CREATE POLICY "dapper_storage_admin_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id IN (
      'product-uploads',
      'brand-assets',
      'promotional-banners',
      'editorial-media',
      'category-artwork'
    )
    AND public.is_admin(auth.uid())
  );

-- ============================================================================
-- 5. ADMIN ANALYTICS & OVERVIEW AGGREGATE RPC (STRICTLY ADMIN-GATED)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_admin_dashboard_metrics()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total_products integer;
  v_published_products integer;
  v_draft_products integer;
  v_archived_products integer;
  v_featured_products integer;
  v_in_stock_offers integer;
  v_out_of_stock_offers integer;
  v_unknown_stock_offers integer;
  v_expired_offers integer;
  v_product_views integer;
  v_saved_products integer;
  v_outbound_clicks integer;
  v_top_categories jsonb;
  v_popular_deals jsonb;
BEGIN
  IF auth.role() <> 'service_role' AND NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Administrator role required for dashboard metrics.'
      USING ERRCODE = '42501';
  END IF;

  SELECT
    COUNT(*)::integer,
    COUNT(*) FILTER (WHERE publishing_status = 'PUBLISHED')::integer,
    COUNT(*) FILTER (WHERE publishing_status = 'DRAFT')::integer,
    COUNT(*) FILTER (WHERE publishing_status = 'ARCHIVED')::integer,
    COUNT(*) FILTER (WHERE featured_status IN ('FEATURED', 'TRENDING', 'HERO'))::integer
  INTO
    v_total_products,
    v_published_products,
    v_draft_products,
    v_archived_products,
    v_featured_products
  FROM public.products;

  SELECT
    COUNT(*) FILTER (WHERE stock_status = 'IN_STOCK')::integer,
    COUNT(*) FILTER (WHERE stock_status = 'OUT_OF_STOCK')::integer,
    COUNT(*) FILTER (WHERE stock_status = 'UNKNOWN')::integer,
    COUNT(*) FILTER (WHERE offer_expiry IS NOT NULL AND offer_expiry <= now())::integer
  INTO
    v_in_stock_offers,
    v_out_of_stock_offers,
    v_unknown_stock_offers,
    v_expired_offers
  FROM public.product_offers;

  SELECT (
    (SELECT COUNT(*) FROM public.product_view_events) +
    (SELECT COUNT(*) FROM public.recently_viewed)
  )::integer INTO v_product_views;

  SELECT COUNT(*)::integer FROM public.saved_products INTO v_saved_products;
  SELECT COUNT(*)::integer FROM public.outbound_clicks INTO v_outbound_clicks;

  SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::jsonb)
  INTO v_top_categories
  FROM (
    SELECT
      c.id,
      c.slug,
      c.name,
      c.department,
      COUNT(DISTINCT p.id)::integer AS product_count,
      (
        COALESCE(SUM(oc.click_cnt), 0) + COALESCE(SUM(sp.save_cnt), 0)
      )::integer AS engagement_count
    FROM public.categories c
    LEFT JOIN public.products p ON p.category_id = c.id
    LEFT JOIN (
      SELECT product_id, COUNT(*)::integer AS click_cnt
      FROM public.outbound_clicks
      GROUP BY product_id
    ) oc ON oc.product_id = p.id
    LEFT JOIN (
      SELECT product_id, COUNT(*)::integer AS save_cnt
      FROM public.saved_products
      GROUP BY product_id
    ) sp ON sp.product_id = p.id
    GROUP BY c.id, c.slug, c.name, c.department
    HAVING COUNT(DISTINCT p.id) > 0 OR COALESCE(SUM(oc.click_cnt), 0) > 0
    ORDER BY engagement_count DESC, product_count DESC, c.name ASC
    LIMIT 8
  ) t;

  SELECT COALESCE(jsonb_agg(row_to_json(d)), '[]'::jsonb)
  INTO v_popular_deals
  FROM (
    SELECT
      p.id,
      p.slug,
      p.title,
      p.product_type,
      p.publishing_status,
      (
        COALESCE(rv.view_cnt, 0) + COALESCE(pve.view_cnt, 0)
      )::integer AS view_count,
      COALESCE(sp.save_cnt, 0)::integer AS save_count,
      COALESCE(oc.click_cnt, 0)::integer AS click_count
    FROM public.products p
    LEFT JOIN (
      SELECT product_id, COUNT(*)::integer AS view_cnt
      FROM public.recently_viewed
      GROUP BY product_id
    ) rv ON rv.product_id = p.id
    LEFT JOIN (
      SELECT product_id, COUNT(*)::integer AS view_cnt
      FROM public.product_view_events
      GROUP BY product_id
    ) pve ON pve.product_id = p.id
    LEFT JOIN (
      SELECT product_id, COUNT(*)::integer AS save_cnt
      FROM public.saved_products
      GROUP BY product_id
    ) sp ON sp.product_id = p.id
    LEFT JOIN (
      SELECT product_id, COUNT(*)::integer AS click_cnt
      FROM public.outbound_clicks
      GROUP BY product_id
    ) oc ON oc.product_id = p.id
    ORDER BY
      (COALESCE(oc.click_cnt, 0) + COALESCE(sp.save_cnt, 0) + COALESCE(rv.view_cnt, 0) + COALESCE(pve.view_cnt, 0)) DESC,
      p.updated_at DESC
    LIMIT 10
  ) d;

  RETURN jsonb_build_object(
    'totalProducts', v_total_products,
    'publishedProducts', v_published_products,
    'draftProducts', v_draft_products,
    'archivedProducts', v_archived_products,
    'featuredProducts', v_featured_products,
    'inStockProducts', v_in_stock_offers,
    'outOfStockProducts', v_out_of_stock_offers,
    'unknownStockProducts', v_unknown_stock_offers,
    'expiredOffers', v_expired_offers,
    'productViews', v_product_views,
    'savedProducts', v_saved_products,
    'outboundClicks', v_outbound_clicks,
    'topCategories', v_top_categories,
    'popularDeals', v_popular_deals
  );
END;
$$;
