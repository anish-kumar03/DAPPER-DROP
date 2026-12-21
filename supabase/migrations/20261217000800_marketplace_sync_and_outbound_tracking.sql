-- Phase 06 Migration 08: Marketplace Sync Metadata, Demo Isolation & Outbound Domain Allowlists

ALTER TABLE public.marketplaces
  ADD COLUMN IF NOT EXISTS allowed_redirect_hosts text[] NOT NULL DEFAULT '{}'::text[];

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;

ALTER TABLE public.product_offers
  ADD COLUMN IF NOT EXISTS seller_name text,
  ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;

ALTER TABLE public.sync_logs
  ADD COLUMN IF NOT EXISTS sync_type text NOT NULL DEFAULT 'FULL_FEED',
  ADD COLUMN IF NOT EXISTS records_created integer NOT NULL DEFAULT 0 CHECK (records_created >= 0),
  ADD COLUMN IF NOT EXISTS records_rejected integer NOT NULL DEFAULT 0 CHECK (records_rejected >= 0),
  ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'sync_logs_sync_type_check'
  ) THEN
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
          'MOCK_DEMO'
        )
      );
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS product_offers_active_not_demo_idx
  ON public.product_offers (id, is_active, sync_status, is_demo)
  WHERE is_active = true AND is_demo = false;

CREATE INDEX IF NOT EXISTS sync_logs_marketplace_started_idx
  ON public.sync_logs (marketplace_id, started_at DESC);

-- Backfill strict approved destination hosts for seeded marketplaces
UPDATE public.marketplaces
SET allowed_redirect_hosts = ARRAY['flipkart.com', 'www.flipkart.com', 'dl.flipkart.com', 'fkrt.it']
WHERE code = 'flipkart'
  AND (allowed_redirect_hosts IS NULL OR cardinality(allowed_redirect_hosts) = 0);

UPDATE public.marketplaces
SET allowed_redirect_hosts = ARRAY['dapperdrop.online', 'www.dapperdrop.online']
WHERE code = 'dapper-drop-manual'
  AND (allowed_redirect_hosts IS NULL OR cardinality(allowed_redirect_hosts) = 0);
