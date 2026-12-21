-- Phase 07 Migration 09: Full-Text Discovery Search, Ratings Integrity, Specs, 360/3D Assets

-- ============================================================================
-- 1. PRODUCT SPECIFICATIONS, SEPARATE RATINGS & OPTIONAL 3D/360 MEDIA
-- ============================================================================

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS specifications jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS product_rating numeric(3, 2)
    CHECK (product_rating IS NULL OR (product_rating >= 0 AND product_rating <= 5)),
  ADD COLUMN IF NOT EXISTS product_rating_count integer
    CHECK (product_rating_count IS NULL OR product_rating_count >= 0),
  ADD COLUMN IF NOT EXISTS rating_source text,
  ADD COLUMN IF NOT EXISTS model_3d_url text,
  ADD COLUMN IF NOT EXISTS model_3d_format text
    CHECK (model_3d_format IS NULL OR model_3d_format IN ('GLB', 'GLTF'));

ALTER TABLE public.product_offers
  ADD COLUMN IF NOT EXISTS seller_rating numeric(3, 2)
    CHECK (seller_rating IS NULL OR (seller_rating >= 0 AND seller_rating <= 5)),
  ADD COLUMN IF NOT EXISTS seller_rating_count integer
    CHECK (seller_rating_count IS NULL OR seller_rating_count >= 0);

ALTER TABLE public.product_images
  ADD COLUMN IF NOT EXISTS media_kind text NOT NULL DEFAULT 'PHOTO'
    CHECK (media_kind IN ('PHOTO', 'ORBIT_360')),
  ADD COLUMN IF NOT EXISTS view_angle integer
    CHECK (view_angle IS NULL OR (view_angle >= 0 AND view_angle <= 359));

CREATE INDEX IF NOT EXISTS products_specifications_gin_idx
  ON public.products USING gin (specifications);

CREATE INDEX IF NOT EXISTS products_rating_idx
  ON public.products (product_rating DESC NULLS LAST)
  WHERE publishing_status = 'PUBLISHED' AND is_demo = false;

CREATE INDEX IF NOT EXISTS product_variants_size_color_idx
  ON public.product_variants (product_id, size_code, color_name)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS search_history_query_idx
  ON public.search_history (lower(query_text), searched_at DESC);

-- ============================================================================
-- 2. AUTHORIZED EXTERNAL REVIEWS & DAPPER DROP USER FEEDBACK (SEPARATED)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.external_product_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  marketplace_id uuid REFERENCES public.marketplaces(id) ON DELETE SET NULL,
  source_name text NOT NULL CHECK (char_length(trim(source_name)) > 0),
  source_url text,
  author_label text,
  rating numeric(3, 2) CHECK (rating IS NULL OR (rating >= 0 AND rating <= 5)),
  summary text NOT NULL CHECK (char_length(trim(summary)) BETWEEN 3 AND 1000),
  verified_purchase boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS external_product_reviews_product_idx
  ON public.external_product_reviews (product_id, published_at DESC NULLS LAST);

ALTER TABLE public.external_product_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "external_reviews_public_read_published" ON public.external_product_reviews;
CREATE POLICY "external_reviews_public_read_published"
  ON public.external_product_reviews FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = external_product_reviews.product_id
        AND (
          (p.publishing_status = 'PUBLISHED' AND p.is_demo = false)
          OR public.is_admin(auth.uid())
        )
    )
  );

DROP POLICY IF EXISTS "external_reviews_admin_write" ON public.external_product_reviews;
CREATE POLICY "external_reviews_admin_write"
  ON public.external_product_reviews FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

CREATE TABLE IF NOT EXISTS public.dapper_drop_product_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  fit_feedback text NOT NULL DEFAULT 'TRUE_TO_SIZE'
    CHECK (fit_feedback IN ('RUNS_SMALL', 'TRUE_TO_SIZE', 'RUNS_LARGE', 'NOT_APPLICABLE')),
  comment text NOT NULL CHECK (char_length(trim(comment)) BETWEEN 4 AND 800),
  status text NOT NULL DEFAULT 'PUBLISHED'
    CHECK (status IN ('PUBLISHED', 'HIDDEN')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT dapper_drop_feedback_user_product_unique UNIQUE (product_id, user_id)
);

CREATE INDEX IF NOT EXISTS dapper_drop_product_feedback_product_idx
  ON public.dapper_drop_product_feedback (product_id, created_at DESC);

ALTER TABLE public.dapper_drop_product_feedback ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "dd_feedback_public_read_published" ON public.dapper_drop_product_feedback;
CREATE POLICY "dd_feedback_public_read_published"
  ON public.dapper_drop_product_feedback FOR SELECT
  TO anon, authenticated
  USING (
    (
      status = 'PUBLISHED'
      AND EXISTS (
        SELECT 1 FROM public.products p
        WHERE p.id = dapper_drop_product_feedback.product_id
          AND p.publishing_status = 'PUBLISHED'
          AND p.is_demo = false
      )
    )
    OR auth.uid() = user_id
    OR public.is_admin(auth.uid())
  );

DROP POLICY IF EXISTS "dd_feedback_owner_insert" ON public.dapper_drop_product_feedback;
CREATE POLICY "dd_feedback_owner_insert"
  ON public.dapper_drop_product_feedback FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND status = 'PUBLISHED'
    AND EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = dapper_drop_product_feedback.product_id
        AND p.publishing_status = 'PUBLISHED'
        AND p.is_demo = false
    )
  );

DROP POLICY IF EXISTS "dd_feedback_owner_update" ON public.dapper_drop_product_feedback;
CREATE POLICY "dd_feedback_owner_update"
  ON public.dapper_drop_product_feedback FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id OR public.is_admin(auth.uid()))
  WITH CHECK (auth.uid() = user_id OR public.is_admin(auth.uid()));

DROP TRIGGER IF EXISTS dapper_drop_product_feedback_set_updated_at ON public.dapper_drop_product_feedback;
CREATE TRIGGER dapper_drop_product_feedback_set_updated_at
  BEFORE UPDATE ON public.dapper_drop_product_feedback
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 3. POPULAR SEARCH AGGREGATION & COMPOSABLE DISCOVERY SEARCH RPC
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_popular_search_terms(max_count integer DEFAULT 8)
RETURNS TABLE (
  query_text text,
  search_count bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    MIN(trim(sh.query_text)) AS query_text,
    COUNT(*)::bigint AS search_count
  FROM public.search_history sh
  WHERE char_length(trim(sh.query_text)) BETWEEN 2 AND 80
  GROUP BY lower(trim(sh.query_text))
  ORDER BY search_count DESC, MAX(sh.searched_at) DESC
  LIMIT LEAST(GREATEST(max_count, 1), 20);
$$;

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
      m.name AS mkt_name
    FROM public.product_offers po
    INNER JOIN public.marketplaces m ON m.id = po.marketplace_id AND m.is_active = true
    WHERE po.is_active = true
      AND po.is_demo = false
      AND po.sync_status = 'ACTIVE'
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
      fo.stock_status,
      fo.seller_name,
      fo.seller_rating
    FROM filtered_offers fo
    ORDER BY
      fo.product_id,
      CASE WHEN fo.stock_status = 'IN_STOCK' THEN 0 ELSE 1 END,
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
      )::bigint AS trending_score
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
      bo.stock_status AS primary_stock_status,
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
        OR (availability_filter = 'IN_STOCK' AND bo.stock_status = 'IN_STOCK')
        OR (availability_filter = 'OUT_OF_STOCK' AND bo.stock_status = 'OUT_OF_STOCK')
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
