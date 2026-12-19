-- Phase 03 Migration 03: Catalogue, Marketplace, Offers, FTS & Indexes

-- ============================================================================
-- CATALOGUE TABLES
-- ============================================================================

CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  department text NOT NULL CHECK (department IN ('clothing', 'shoes', 'accessories', 'grooming')),
  description text,
  icon_name text,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX categories_department_sort_idx ON public.categories(department, sort_order) WHERE is_active = true;

CREATE TRIGGER categories_set_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.brands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  description text,
  logo_storage_path text,
  website_url text,
  is_featured boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX brands_featured_idx ON public.brands(is_featured, name) WHERE is_active = true;

CREATE TRIGGER brands_set_updated_at
  BEFORE UPDATE ON public.brands
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text NOT NULL CHECK (char_length(trim(title)) >= 2),
  description text,
  brand_id uuid NOT NULL REFERENCES public.brands(id) ON DELETE RESTRICT,
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  product_type public.product_type NOT NULL DEFAULT 'AFFILIATE',
  publishing_status public.publishing_status NOT NULL DEFAULT 'DRAFT',
  featured_status public.featured_status NOT NULL DEFAULT 'NONE',
  search_vector tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(description, '')), 'B')
  ) STORED,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX products_category_id_idx ON public.products(category_id);
CREATE INDEX products_brand_id_idx ON public.products(brand_id);
CREATE INDEX products_publishing_featured_idx ON public.products(publishing_status, featured_status, created_at DESC);
CREATE INDEX products_search_vector_gin_idx ON public.products USING gin(search_vector);
CREATE INDEX products_title_trgm_idx ON public.products USING gin(title extensions.gin_trgm_ops);

CREATE TRIGGER products_set_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  sku text NOT NULL CHECK (char_length(trim(sku)) > 0),
  variant_label text NOT NULL,
  size_code text,
  color_name text,
  color_hex char(7) CHECK (color_hex IS NULL OR color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  attributes jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT product_variants_product_sku_unique UNIQUE (product_id, sku)
);

CREATE INDEX product_variants_product_id_idx ON public.product_variants(product_id);

CREATE TRIGGER product_variants_set_updated_at
  BEFORE UPDATE ON public.product_variants
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.product_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id uuid REFERENCES public.product_variants(id) ON DELETE SET NULL,
  storage_bucket text,
  storage_path text,
  external_url text,
  alt_text text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_primary boolean NOT NULL DEFAULT false,
  image_source text NOT NULL DEFAULT 'PARTNER_FEED' CHECK (image_source IN ('PARTNER_FEED', 'ADMIN_UPLOAD', 'CAMPAIGN_ART')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT product_images_location_check CHECK (
    (storage_bucket IS NOT NULL AND storage_path IS NOT NULL) OR external_url IS NOT NULL
  )
);

CREATE INDEX product_images_product_sort_idx ON public.product_images(product_id, sort_order);

CREATE TABLE public.product_tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  tag text NOT NULL CHECK (tag ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT product_tags_product_tag_unique UNIQUE (product_id, tag)
);

CREATE INDEX product_tags_tag_idx ON public.product_tags(tag);

CREATE TABLE public.product_categories (
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (product_id, category_id)
);

CREATE INDEX product_categories_category_id_idx ON public.product_categories(category_id);

-- ============================================================================
-- MARKETPLACE TABLES
-- ============================================================================

CREATE TABLE public.marketplaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  base_url text NOT NULL,
  affiliate_program_name text,
  is_active boolean NOT NULL DEFAULT true,
  sync_enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER marketplaces_set_updated_at
  BEFORE UPDATE ON public.marketplaces
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.external_product_identifiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  marketplace_id uuid NOT NULL REFERENCES public.marketplaces(id) ON DELETE RESTRICT,
  external_product_id text NOT NULL CHECK (char_length(trim(external_product_id)) > 0),
  external_sku text,
  canonical_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT external_product_identifiers_unique UNIQUE (marketplace_id, external_product_id)
);

CREATE INDEX external_product_identifiers_product_idx ON public.external_product_identifiers(product_id);
CREATE INDEX external_product_identifiers_ext_id_idx ON public.external_product_identifiers(external_product_id);

CREATE TRIGGER external_product_identifiers_set_updated_at
  BEFORE UPDATE ON public.external_product_identifiers
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.product_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  marketplace_id uuid NOT NULL REFERENCES public.marketplaces(id) ON DELETE RESTRICT,
  external_product_id text NOT NULL CHECK (char_length(trim(external_product_id)) > 0),
  source_product_url text NOT NULL,
  affiliate_url text NOT NULL,
  selling_price numeric(12, 2) NOT NULL CHECK (selling_price > 0),
  mrp numeric(12, 2) CHECK (mrp IS NULL OR mrp >= selling_price),
  discount_percent integer GENERATED ALWAYS AS (
    CASE
      WHEN mrp IS NOT NULL AND mrp > 0 THEN ROUND(((mrp - selling_price) / mrp) * 100)::integer
      ELSE 0
    END
  ) STORED,
  currency char(3) NOT NULL DEFAULT 'INR' CHECK (currency ~ '^[A-Z]{3}$'),
  stock_status public.stock_status NOT NULL DEFAULT 'UNKNOWN',
  source_last_updated_at timestamptz,
  last_checked_at timestamptz,
  offer_expiry timestamptz,
  data_source public.offer_data_source NOT NULL DEFAULT 'API_FEED',
  sync_status public.offer_sync_status NOT NULL DEFAULT 'ACTIVE',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT product_offers_marketplace_ext_unique UNIQUE (marketplace_id, external_product_id)
);

-- Offer performance indexes
CREATE INDEX product_offers_product_id_idx ON public.product_offers(product_id);
CREATE INDEX product_offers_marketplace_id_idx ON public.product_offers(marketplace_id);
CREATE INDEX product_offers_selling_price_idx ON public.product_offers(selling_price);
CREATE INDEX product_offers_discount_percent_idx ON public.product_offers(discount_percent DESC);
CREATE INDEX product_offers_availability_idx ON public.product_offers(product_id, is_active, stock_status, sync_status);
CREATE INDEX product_offers_external_product_id_idx ON public.product_offers(external_product_id);

CREATE TRIGGER product_offers_set_updated_at
  BEFORE UPDATE ON public.product_offers
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.marketplace_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  marketplace_id uuid NOT NULL REFERENCES public.marketplaces(id) ON DELETE CASCADE,
  external_category_id text NOT NULL,
  external_category_name text NOT NULL,
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  feed_endpoint text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT marketplace_categories_unique UNIQUE (marketplace_id, external_category_id)
);

CREATE INDEX marketplace_categories_category_idx ON public.marketplace_categories(category_id);

CREATE TRIGGER marketplace_categories_set_updated_at
  BEFORE UPDATE ON public.marketplace_categories
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- PostgreSQL full-text + trigram search helper respecting caller RLS (SECURITY INVOKER)
CREATE OR REPLACE FUNCTION public.search_published_products(
  search_query text,
  department_slug text DEFAULT NULL,
  category_slug text DEFAULT NULL,
  max_price numeric DEFAULT NULL,
  min_discount integer DEFAULT NULL,
  result_limit integer DEFAULT 24,
  result_offset integer DEFAULT 0
)
RETURNS TABLE (
  product_id uuid,
  slug text,
  title text,
  description text,
  brand_name text,
  category_name text,
  department text,
  lowest_selling_price numeric(12, 2),
  highest_discount_percent integer,
  rank real
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH best_offers AS (
    SELECT
      po.product_id,
      MIN(po.selling_price) AS lowest_selling_price,
      MAX(po.discount_percent) AS highest_discount_percent
    FROM public.product_offers po
    WHERE po.is_active = true
      AND po.sync_status = 'ACTIVE'
      AND (po.offer_expiry IS NULL OR po.offer_expiry > now())
    GROUP BY po.product_id
  )
  SELECT
    p.id AS product_id,
    p.slug,
    p.title,
    p.description,
    b.name AS brand_name,
    c.name AS category_name,
    c.department,
    bo.lowest_selling_price,
    bo.highest_discount_percent,
    CASE
      WHEN NULLIF(trim(COALESCE(search_query, '')), '') IS NULL THEN 1.0::real
      ELSE ts_rank(p.search_vector, websearch_to_tsquery('english', search_query))
    END AS rank
  FROM public.products p
  INNER JOIN public.brands b ON b.id = p.brand_id
  INNER JOIN public.categories c ON c.id = p.category_id
  LEFT JOIN best_offers bo ON bo.product_id = p.id
  WHERE p.publishing_status = 'PUBLISHED'
    AND (department_slug IS NULL OR c.department = department_slug)
    AND (category_slug IS NULL OR c.slug = category_slug)
    AND (max_price IS NULL OR bo.lowest_selling_price <= max_price)
    AND (min_discount IS NULL OR bo.highest_discount_percent >= min_discount)
    AND (
      NULLIF(trim(COALESCE(search_query, '')), '') IS NULL
      OR p.search_vector @@ websearch_to_tsquery('english', search_query)
      OR p.title ILIKE '%' || trim(search_query) || '%'
      OR b.name ILIKE '%' || trim(search_query) || '%'
    )
  ORDER BY rank DESC, p.created_at DESC
  LIMIT LEAST(GREATEST(result_limit, 1), 100)
  OFFSET GREATEST(result_offset, 0);
$$;
