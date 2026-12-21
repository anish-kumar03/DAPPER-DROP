-- Phase 03 Migration 04: Pricing History, User Activity, Administration, and Content

-- ============================================================================
-- PRICING & STOCK HISTORY (APPEND-ONLY)
-- ============================================================================

CREATE TABLE public.price_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id uuid NOT NULL REFERENCES public.product_offers(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  marketplace_id uuid NOT NULL REFERENCES public.marketplaces(id) ON DELETE RESTRICT,
  previous_price numeric(12, 2) CHECK (previous_price IS NULL OR previous_price > 0),
  new_price numeric(12, 2) NOT NULL CHECK (new_price > 0),
  currency char(3) NOT NULL DEFAULT 'INR' CHECK (currency ~ '^[A-Z]{3}$'),
  observed_at timestamptz NOT NULL DEFAULT now(),
  source_reference text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX price_history_offer_observed_idx ON public.price_history(offer_id, observed_at DESC);
CREATE INDEX price_history_product_observed_idx ON public.price_history(product_id, observed_at DESC);

CREATE TRIGGER price_history_append_only
  BEFORE UPDATE OR DELETE ON public.price_history
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_append_only_mutation();

CREATE TABLE public.stock_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id uuid NOT NULL REFERENCES public.product_offers(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  marketplace_id uuid NOT NULL REFERENCES public.marketplaces(id) ON DELETE RESTRICT,
  previous_status public.stock_status,
  new_status public.stock_status NOT NULL,
  observed_at timestamptz NOT NULL DEFAULT now(),
  source_reference text NOT NULL,
  api_check_succeeded boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT stock_history_no_out_of_stock_on_api_failure CHECK (
    api_check_succeeded OR new_status = 'UNKNOWN'
  )
);

CREATE INDEX stock_history_offer_observed_idx ON public.stock_history(offer_id, observed_at DESC);
CREATE INDEX stock_history_product_observed_idx ON public.stock_history(product_id, observed_at DESC);

CREATE TRIGGER stock_history_append_only
  BEFORE UPDATE OR DELETE ON public.stock_history
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_append_only_mutation();

CREATE TABLE public.deal_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id uuid NOT NULL REFERENCES public.product_offers(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  marketplace_id uuid NOT NULL REFERENCES public.marketplaces(id) ON DELETE RESTRICT,
  event_type text NOT NULL CHECK (event_type IN ('PRICE_DROP', 'HISTORICAL_LOW', 'BACK_IN_STOCK', 'DEAL_EXPIRING')),
  previous_price numeric(12, 2) CHECK (previous_price IS NULL OR previous_price > 0),
  new_price numeric(12, 2) NOT NULL CHECK (new_price > 0),
  discount_percent integer NOT NULL CHECK (discount_percent BETWEEN 0 AND 100),
  detected_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX deal_events_product_detected_idx ON public.deal_events(product_id, detected_at DESC);

-- ============================================================================
-- USER ACTIVITY
-- ============================================================================

CREATE TABLE public.saved_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  offer_id uuid REFERENCES public.product_offers(id) ON DELETE SET NULL,
  target_price numeric(12, 2) CHECK (target_price IS NULL OR target_price > 0),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT saved_products_user_product_unique UNIQUE (user_id, product_id)
);

CREATE INDEX saved_products_user_created_idx ON public.saved_products(user_id, created_at DESC);

CREATE TABLE public.recently_viewed (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  viewed_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT recently_viewed_user_product_unique UNIQUE (user_id, product_id)
);

CREATE INDEX recently_viewed_user_viewed_idx ON public.recently_viewed(user_id, viewed_at DESC);

CREATE TABLE public.outbound_clicks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  offer_id uuid NOT NULL REFERENCES public.product_offers(id) ON DELETE CASCADE,
  marketplace_id uuid NOT NULL REFERENCES public.marketplaces(id) ON DELETE RESTRICT,
  session_hash text,
  referrer_path text,
  clicked_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX outbound_clicks_product_clicked_idx ON public.outbound_clicks(product_id, clicked_at DESC);

CREATE TABLE public.search_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  query_text text NOT NULL CHECK (char_length(trim(query_text)) > 0),
  department_filter text,
  result_count integer NOT NULL DEFAULT 0 CHECK (result_count >= 0),
  searched_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX search_history_user_searched_idx ON public.search_history(user_id, searched_at DESC);

CREATE TABLE public.platform_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  category text NOT NULL CHECK (category IN ('BUG', 'FEATURE', 'DEAL_REPORT', 'GENERAL')),
  subject text NOT NULL CHECK (char_length(trim(subject)) > 0),
  message text NOT NULL CHECK (char_length(trim(message)) > 0),
  page_path text,
  status text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'REVIEWED', 'RESOLVED')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- ADMINISTRATION
-- ============================================================================

CREATE TABLE public.banners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text NOT NULL,
  subtitle text,
  cta_label text,
  cta_href text,
  storage_bucket text,
  storage_path text,
  placement text NOT NULL DEFAULT 'HERO' CHECK (placement IN ('HERO', 'DEPARTMENT', 'PROMO')),
  publishing_status public.publishing_status NOT NULL DEFAULT 'DRAFT',
  sort_order integer NOT NULL DEFAULT 0,
  starts_at timestamptz,
  ends_at timestamptz,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER banners_set_updated_at
  BEFORE UPDATE ON public.banners
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.homepage_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_key text NOT NULL UNIQUE,
  display_order integer NOT NULL,
  is_enabled boolean NOT NULL DEFAULT true,
  eyebrow text,
  title text NOT NULL,
  subtitle text,
  cta_label text,
  cta_href text,
  max_items integer NOT NULL DEFAULT 4 CHECK (max_items BETWEEN 1 AND 24),
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER homepage_sections_set_updated_at
  BEFORE UPDATE ON public.homepage_sections
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('IN_APP', 'EMAIL', 'SMS')),
  title text NOT NULL,
  body text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'QUEUED' CHECK (status IN ('QUEUED', 'SENT', 'FAILED', 'READ')),
  sent_at timestamptz,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX notifications_user_created_idx ON public.notifications(user_id, created_at DESC);

CREATE TABLE public.sync_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  marketplace_id uuid REFERENCES public.marketplaces(id) ON DELETE SET NULL,
  job_name text NOT NULL,
  status text NOT NULL CHECK (status IN ('STARTED', 'SUCCEEDED', 'PARTIAL', 'FAILED')),
  records_processed integer NOT NULL DEFAULT 0 CHECK (records_processed >= 0),
  records_updated integer NOT NULL DEFAULT 0 CHECK (records_updated >= 0),
  error_summary text,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);

CREATE TABLE public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX admin_audit_logs_actor_created_idx ON public.admin_audit_logs(actor_user_id, created_at DESC);

CREATE TRIGGER admin_audit_logs_append_only
  BEFORE UPDATE OR DELETE ON public.admin_audit_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_append_only_mutation();

-- ============================================================================
-- CONTENT & EDITORIAL
-- ============================================================================

CREATE TABLE public.article_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text NOT NULL,
  description text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER article_categories_set_updated_at
  BEFORE UPDATE ON public.article_categories
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text NOT NULL,
  excerpt text,
  body_markdown text NOT NULL,
  article_category_id uuid REFERENCES public.article_categories(id) ON DELETE SET NULL,
  cover_storage_bucket text,
  cover_storage_path text,
  author_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  publishing_status public.publishing_status NOT NULL DEFAULT 'DRAFT',
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER articles_set_updated_at
  BEFORE UPDATE ON public.articles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.editorial_collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  eyebrow text,
  title text NOT NULL,
  description text,
  cta_label text,
  cta_href text,
  cover_storage_bucket text,
  cover_storage_path text,
  publishing_status public.publishing_status NOT NULL DEFAULT 'DRAFT',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER editorial_collections_set_updated_at
  BEFORE UPDATE ON public.editorial_collections
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();
