-- Phase 09 Migration 12: Aggregate-Only Popularity & Trending Metrics for Discovery RPC
-- Keeps search_discovery_products as SECURITY INVOKER with Phase 08 lifecycle/freshness
-- fields intact while allowing anonymous and signed-in shoppers to compute aggregate
-- popularity/trending scores without exposing raw event rows under RLS.

CREATE OR REPLACE FUNCTION public.get_product_popularity_score(target_product_id uuid)
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN EXISTS (
      SELECT 1
      FROM public.products p
      WHERE p.id = target_product_id
        AND p.publishing_status = 'PUBLISHED'
        AND p.is_demo = false
    ) THEN (
      (SELECT COUNT(*) FROM public.product_view_events pve WHERE pve.product_id = target_product_id) +
      (SELECT COUNT(*) * 2 FROM public.saved_products sp WHERE sp.product_id = target_product_id) +
      (SELECT COUNT(*) * 3 FROM public.outbound_clicks oc WHERE oc.product_id = target_product_id)
    )::bigint
    ELSE 0::bigint
  END;
$$;

CREATE OR REPLACE FUNCTION public.get_product_trending_score(target_product_id uuid)
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN EXISTS (
      SELECT 1
      FROM public.products p
      WHERE p.id = target_product_id
        AND p.publishing_status = 'PUBLISHED'
        AND p.is_demo = false
    ) THEN (
      (SELECT COUNT(*) FROM public.product_view_events pve WHERE pve.product_id = target_product_id AND pve.viewed_at >= now() - interval '7 days') +
      (SELECT COUNT(*) * 2 FROM public.saved_products sp WHERE sp.product_id = target_product_id AND sp.created_at >= now() - interval '7 days') +
      (SELECT COUNT(*) * 3 FROM public.outbound_clicks oc WHERE oc.product_id = target_product_id AND oc.clicked_at >= now() - interval '7 days')
    )::bigint
    ELSE 0::bigint
  END;
$$;

REVOKE ALL ON FUNCTION public.get_product_popularity_score(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_product_trending_score(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_product_popularity_score(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_product_trending_score(uuid) TO anon, authenticated, service_role;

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
      public.get_product_popularity_score(p.id) AS popularity_score,
      public.get_product_trending_score(p.id) AS trending_score,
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
