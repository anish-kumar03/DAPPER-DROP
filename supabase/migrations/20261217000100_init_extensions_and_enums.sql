-- Phase 03 Migration 01: Extensions, domain ENUMs, and shared trigger helpers

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

-- Identity & RBAC roles
CREATE TYPE public.app_role AS ENUM ('USER', 'EDITOR', 'ADMIN', 'SUPER_ADMIN');

-- Product sourcing types
CREATE TYPE public.product_type AS ENUM ('AFFILIATE', 'MANUAL', 'OWNED');

-- Publishing lifecycle states
CREATE TYPE public.publishing_status AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- Editorial spotlight tiers
CREATE TYPE public.featured_status AS ENUM ('NONE', 'FEATURED', 'TRENDING', 'HERO');

-- Offer stock availability states
CREATE TYPE public.stock_status AS ENUM ('IN_STOCK', 'OUT_OF_STOCK', 'UNKNOWN');

-- Offer origin metadata
CREATE TYPE public.offer_data_source AS ENUM ('API_FEED', 'ADMIN_MANUAL', 'PARTNER_EXPORT');

-- Offer ingestion health status
CREATE TYPE public.offer_sync_status AS ENUM ('ACTIVE', 'STALE', 'PAUSED', 'ERROR');

-- Shared updated_at timestamp trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Append-only immutability guard for historical & audit ledgers
CREATE OR REPLACE FUNCTION public.prevent_append_only_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'Table "%" is append-only; % operations are prohibited.', TG_TABLE_NAME, TG_OP;
END;
$$;
