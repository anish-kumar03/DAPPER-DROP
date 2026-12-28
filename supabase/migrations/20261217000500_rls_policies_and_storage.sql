-- Phase 03 Migration 05: Row-Level Security Policies & Storage Buckets

-- ============================================================================
-- ENABLE RLS ON ALL PUBLIC TABLES (FAIL-CLOSED BY DEFAULT)
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_notification_preferences ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.marketplaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.external_product_identifiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketplace_categories ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.price_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deal_events ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.saved_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recently_viewed ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outbound_clicks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.search_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_feedback ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homepage_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.article_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.editorial_collections ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- IDENTITY POLICIES
-- ============================================================================

CREATE POLICY "profiles_select_own_or_admin"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id OR public.is_admin(auth.uid()));

CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "user_roles_select_own_or_admin"
  ON public.user_roles FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

-- Intentionally NO INSERT/UPDATE/DELETE policies on user_roles for anon/authenticated.
-- Only service_role or database owner may grant/revoke roles.

CREATE POLICY "user_preferences_owner_select"
  ON public.user_preferences FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "user_preferences_owner_insert"
  ON public.user_preferences FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "user_preferences_owner_update"
  ON public.user_preferences FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "user_notification_prefs_owner_select"
  ON public.user_notification_preferences FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "user_notification_prefs_owner_insert"
  ON public.user_notification_preferences FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "user_notification_prefs_owner_update"
  ON public.user_notification_preferences FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- CATALOGUE POLICIES (PUBLIC READ PUBLISHED ONLY; ADMIN WRITE)
-- ============================================================================

CREATE POLICY "categories_public_read_active"
  ON public.categories FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.is_admin(auth.uid()));

CREATE POLICY "categories_admin_write"
  ON public.categories FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "brands_public_read_active"
  ON public.brands FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.is_admin(auth.uid()));

CREATE POLICY "brands_admin_write"
  ON public.brands FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "products_public_read_published"
  ON public.products FOR SELECT
  TO anon, authenticated
  USING (publishing_status = 'PUBLISHED' OR public.is_admin(auth.uid()));

CREATE POLICY "products_admin_write"
  ON public.products FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "product_variants_public_read_published"
  ON public.product_variants FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_variants.product_id
        AND (p.publishing_status = 'PUBLISHED' OR public.is_admin(auth.uid()))
    )
  );

CREATE POLICY "product_variants_admin_write"
  ON public.product_variants FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "product_images_public_read_published"
  ON public.product_images FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_images.product_id
        AND (p.publishing_status = 'PUBLISHED' OR public.is_admin(auth.uid()))
    )
  );

CREATE POLICY "product_images_admin_write"
  ON public.product_images FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "product_tags_public_read_published"
  ON public.product_tags FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_tags.product_id
        AND (p.publishing_status = 'PUBLISHED' OR public.is_admin(auth.uid()))
    )
  );

CREATE POLICY "product_tags_admin_write"
  ON public.product_tags FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "product_categories_public_read_published"
  ON public.product_categories FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_categories.product_id
        AND (p.publishing_status = 'PUBLISHED' OR public.is_admin(auth.uid()))
    )
  );

CREATE POLICY "product_categories_admin_write"
  ON public.product_categories FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- ============================================================================
-- MARKETPLACE & PRICING POLICIES
-- ============================================================================

CREATE POLICY "marketplaces_public_read_active"
  ON public.marketplaces FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.is_admin(auth.uid()));

CREATE POLICY "marketplaces_admin_write"
  ON public.marketplaces FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "external_identifiers_public_read_published"
  ON public.external_product_identifiers FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = external_product_identifiers.product_id
        AND (p.publishing_status = 'PUBLISHED' OR public.is_admin(auth.uid()))
    )
  );

CREATE POLICY "external_identifiers_admin_write"
  ON public.external_product_identifiers FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "product_offers_public_read_published_active"
  ON public.product_offers FOR SELECT
  TO anon, authenticated
  USING (
    public.is_admin(auth.uid())
    OR (
      is_active = true
      AND sync_status = 'ACTIVE'
      AND EXISTS (
        SELECT 1 FROM public.products p
        WHERE p.id = product_offers.product_id
          AND p.publishing_status = 'PUBLISHED'
      )
    )
  );

CREATE POLICY "product_offers_admin_write"
  ON public.product_offers FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "marketplace_categories_public_read_active"
  ON public.marketplace_categories FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.is_admin(auth.uid()));

CREATE POLICY "marketplace_categories_admin_write"
  ON public.marketplace_categories FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "price_history_public_read_published"
  ON public.price_history FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = price_history.product_id
        AND (p.publishing_status = 'PUBLISHED' OR public.is_admin(auth.uid()))
    )
  );

CREATE POLICY "price_history_admin_insert"
  ON public.price_history FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "stock_history_public_read_published"
  ON public.stock_history FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = stock_history.product_id
        AND (p.publishing_status = 'PUBLISHED' OR public.is_admin(auth.uid()))
    )
  );

CREATE POLICY "stock_history_admin_insert"
  ON public.stock_history FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "deal_events_public_read_published"
  ON public.deal_events FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = deal_events.product_id
        AND (p.publishing_status = 'PUBLISHED' OR public.is_admin(auth.uid()))
    )
  );

CREATE POLICY "deal_events_admin_write"
  ON public.deal_events FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- ============================================================================
-- USER ACTIVITY POLICIES (STRICT OWNERSHIP)
-- ============================================================================

CREATE POLICY "saved_products_owner_all"
  ON public.saved_products FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "recently_viewed_owner_all"
  ON public.recently_viewed FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "outbound_clicks_insert_valid"
  ON public.outbound_clicks FOR INSERT
  TO anon, authenticated
  WITH CHECK (user_id IS NULL OR user_id = auth.uid());

CREATE POLICY "outbound_clicks_select_own_or_admin"
  ON public.outbound_clicks FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

CREATE POLICY "search_history_owner_all"
  ON public.search_history FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "platform_feedback_insert_valid"
  ON public.platform_feedback FOR INSERT
  TO anon, authenticated
  WITH CHECK (user_id IS NULL OR user_id = auth.uid());

CREATE POLICY "platform_feedback_select_own_or_admin"
  ON public.platform_feedback FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

CREATE POLICY "platform_feedback_admin_update"
  ON public.platform_feedback FOR UPDATE
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- ============================================================================
-- ADMINISTRATION & CONTENT POLICIES
-- ============================================================================

CREATE POLICY "banners_public_read_published"
  ON public.banners FOR SELECT
  TO anon, authenticated
  USING (publishing_status = 'PUBLISHED' OR public.is_admin(auth.uid()));

CREATE POLICY "banners_admin_write"
  ON public.banners FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "homepage_sections_public_read_enabled"
  ON public.homepage_sections FOR SELECT
  TO anon, authenticated
  USING (is_enabled = true OR public.is_admin(auth.uid()));

CREATE POLICY "homepage_sections_admin_write"
  ON public.homepage_sections FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "notifications_owner_read_mark"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

CREATE POLICY "notifications_owner_update_read"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "notifications_admin_insert"
  ON public.notifications FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "sync_logs_admin_only"
  ON public.sync_logs FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "admin_audit_logs_admin_select"
  ON public.admin_audit_logs FOR SELECT
  TO authenticated
  USING (public.is_admin(auth.uid()));

CREATE POLICY "admin_audit_logs_admin_insert"
  ON public.admin_audit_logs FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "article_categories_public_read"
  ON public.article_categories FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "article_categories_admin_write"
  ON public.article_categories FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "articles_public_read_published"
  ON public.articles FOR SELECT
  TO anon, authenticated
  USING (publishing_status = 'PUBLISHED' OR public.is_admin(auth.uid()));

CREATE POLICY "articles_admin_write"
  ON public.articles FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "editorial_collections_public_read_published"
  ON public.editorial_collections FOR SELECT
  TO anon, authenticated
  USING (publishing_status = 'PUBLISHED' OR public.is_admin(auth.uid()));

CREATE POLICY "editorial_collections_admin_write"
  ON public.editorial_collections FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- ============================================================================
-- STORAGE BUCKETS & ACCESS POLICIES
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'product-uploads',
    'product-uploads',
    true,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
  ),
  (
    'brand-assets',
    'brand-assets',
    true,
    2097152,
    ARRAY['image/svg+xml', 'image/png', 'image/webp']
  ),
  (
    'promotional-banners',
    'promotional-banners',
    true,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'editorial-media',
    'editorial-media',
    true,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
  )
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY "dapper_storage_public_read"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (
    bucket_id IN ('product-uploads', 'brand-assets', 'promotional-banners', 'editorial-media')
  );

CREATE POLICY "dapper_storage_admin_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id IN ('product-uploads', 'brand-assets', 'promotional-banners', 'editorial-media')
    AND public.is_admin(auth.uid())
  );

CREATE POLICY "dapper_storage_admin_update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id IN ('product-uploads', 'brand-assets', 'promotional-banners', 'editorial-media')
    AND public.is_admin(auth.uid())
  )
  WITH CHECK (
    bucket_id IN ('product-uploads', 'brand-assets', 'promotional-banners', 'editorial-media')
    AND public.is_admin(auth.uid())
  );

CREATE POLICY "dapper_storage_admin_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id IN ('product-uploads', 'brand-assets', 'promotional-banners', 'editorial-media')
    AND public.is_admin(auth.uid())
  );
