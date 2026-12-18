-- Phase 09 Migration 11: Editorial Publishing CMS, Related Products & Technical SEO Metadata

-- ============================================================================
-- 1. EXTEND BRANDS & CATEGORIES FOR OPTIONAL EDITORIAL SEO COPY
-- ============================================================================

ALTER TABLE public.brands
  ADD COLUMN IF NOT EXISTS seo_description text;

ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS seo_description text;

-- ============================================================================
-- 2. EXTEND ARTICLES WITH AUTHORSHIP, SEO METADATA & SCHEDULED PUBLICATION
-- ============================================================================

ALTER TABLE public.articles
  ADD COLUMN IF NOT EXISTS author_name text NOT NULL DEFAULT 'Dapper Drop Editorial Desk',
  ADD COLUMN IF NOT EXISTS author_role text,
  ADD COLUMN IF NOT EXISTS author_bio text,
  ADD COLUMN IF NOT EXISTS seo_title text,
  ADD COLUMN IF NOT EXISTS seo_description text,
  ADD COLUMN IF NOT EXISTS canonical_url text,
  ADD COLUMN IF NOT EXISTS cover_image_alt text,
  ADD COLUMN IF NOT EXISTS external_cover_url text
    CHECK (external_cover_url IS NULL OR external_cover_url ~ '^https?://'),
  ADD COLUMN IF NOT EXISTS reading_time_minutes integer NOT NULL DEFAULT 5
    CHECK (reading_time_minutes BETWEEN 1 AND 60),
  ADD COLUMN IF NOT EXISTS related_department text
    CHECK (
      related_department IS NULL
      OR related_department IN ('clothing', 'shoes', 'accessories', 'grooming')
    ),
  ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS scheduled_for timestamptz;

CREATE INDEX IF NOT EXISTS articles_status_published_idx
  ON public.articles (publishing_status, published_at DESC, scheduled_for);

CREATE INDEX IF NOT EXISTS articles_category_idx
  ON public.articles (article_category_id, publishing_status);

-- Enforce scheduled publication boundaries on public reads while admins preview drafts/scheduled
DROP POLICY IF EXISTS "articles_public_read_published" ON public.articles;
CREATE POLICY "articles_public_read_published"
  ON public.articles FOR SELECT
  TO anon, authenticated
  USING (
    public.is_admin(auth.uid())
    OR (
      publishing_status = 'PUBLISHED'
      AND (published_at IS NULL OR published_at <= now())
      AND (scheduled_for IS NULL OR scheduled_for <= now())
    )
  );

-- ============================================================================
-- 3. ARTICLE RELATED PRODUCTS JOIN TABLE FOR INTERNAL LINKING & RESEARCH GUIDES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.article_related_products (
  article_id uuid NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  sort_order integer NOT NULL DEFAULT 0,
  editor_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (article_id, product_id)
);

CREATE INDEX IF NOT EXISTS article_related_products_product_idx
  ON public.article_related_products (product_id);

ALTER TABLE public.article_related_products ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "article_related_products_public_read" ON public.article_related_products;
CREATE POLICY "article_related_products_public_read"
  ON public.article_related_products FOR SELECT
  TO anon, authenticated
  USING (
    public.is_admin(auth.uid())
    OR (
      EXISTS (
        SELECT 1
        FROM public.articles a
        WHERE a.id = article_related_products.article_id
          AND a.publishing_status = 'PUBLISHED'
          AND (a.published_at IS NULL OR a.published_at <= now())
          AND (a.scheduled_for IS NULL OR a.scheduled_for <= now())
      )
      AND EXISTS (
        SELECT 1
        FROM public.products p
        WHERE p.id = article_related_products.product_id
          AND p.publishing_status = 'PUBLISHED'
          AND p.is_demo = false
      )
    )
  );

DROP POLICY IF EXISTS "article_related_products_admin_write" ON public.article_related_products;
CREATE POLICY "article_related_products_admin_write"
  ON public.article_related_products FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- ============================================================================
-- 4. DEFAULT EDITORIAL TOPIC TAXONOMY (9 CORE MEN'S CONTENT PILLARS)
-- ============================================================================

INSERT INTO public.article_categories (slug, name, description, sort_order)
VALUES
  (
    'buying-guides',
    'Men''s Fashion Buying Guides',
    'Material specifications, tailoring construction checks, and durability comparisons.',
    10
  ),
  (
    'budget-shirts',
    'Best Budget Shirts',
    'Fabric weight, weave breathability, and collar craftsmanship across everyday shirts.',
    20
  ),
  (
    'sneaker-recommendations',
    'Everyday Sneaker Recommendations',
    'Outsole cushioning, upper leather durability, and versatile court & trainer picks.',
    30
  ),
  (
    'mens-grooming',
    'Men''s Grooming',
    'Practical blade guards, battery ergonomics, and fragrance longevity guides.',
    40
  ),
  (
    'skincare-essentials',
    'Skincare Essentials',
    'SPF formulation checks, active ingredient pairings, and barrier hydration routines.',
    50
  ),
  (
    'brand-comparisons',
    'Brand Comparisons',
    'Side-by-side sizing blocks, stitching standards, and value-per-wear analysis.',
    60
  ),
  (
    'outfit-combinations',
    'Outfit Combinations',
    'Modular pairing blueprints spanning office, travel, and off-duty smart casual.',
    70
  ),
  (
    'seasonal-collections',
    'Seasonal Collections',
    'Warm-weather linen, monsoon footwear care, and cold-weather layering edits.',
    80
  ),
  (
    'product-comparisons',
    'Product Comparison Articles',
    'Independent head-to-head specification breakdowns linked directly to verified offers.',
    90
  )
ON CONFLICT (slug) DO NOTHING;
