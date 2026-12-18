# Product Discovery, Search & Comparison Engine

## Overview

Phase 07 introduces the production discovery stack in Dapper Drop while keeping zero external search-engine infrastructure dependencies until measurable scale warrants a separate index cluster.

## 1. SearchProvider Abstraction

`src/providers/search/search-provider.ts` defines the repository-agnostic `SearchProvider` contract (`searchCatalog`, `getSuggestions`, `getPopularSearches`):

- **`PostgresSearchProvider`** (`src/providers/search/postgres-search.provider.ts`): Active whenever runtime Supabase credentials are configured. Executes indexed PostgreSQL Full-Text Search (`products.search_vector` via `websearch_to_tsquery`), specification JSONB GIN lookups (`products.specifications`), tag/brand/category matching, composable filters, and real popularity/trending ordering via `public.search_discovery_products(...)` and `public.get_popular_search_terms(...)`.
- **`FixtureSearchProvider`** (`src/providers/search/fixture-search.provider.ts`): Active exclusively in unconfigured local/CI preview mode (`isSupabaseAuthConfigured() === false`), tagging every record explicitly with `isFixture: true` (`DEV FIXTURE`). Live database mode never blends fixtures into storefront results.

## 2. Visibility, Filtering & Non-Fabricated Sorting

- Public search, detail, comparison, and category queries strictly enforce `publishing_status = 'PUBLISHED' AND is_demo = false`. `DRAFT`, `ARCHIVED`, and `is_demo = true` records never leak publicly.
- Query-string filters compose cleanly (`q`, `department`, `category`, `brand`, `minPrice`, `maxPrice`, `minDiscount`, `maxDiscount`, `marketplace`, `availability`, `size`, `color`, `minRating`, `sort`, `page`) so every filtered URL is directly shareable and indexable across `/deals`, `/search`, `/men/*`, and `/men/<department>/<category>`.
- Ranking sorts (`recommended`, `newest`, `price_asc`, `price_desc`, `discount_desc`, `popular`, `trending`) derive popularity and 7-day trend weights exclusively from genuine recorded `product_view_events`, `saved_products`, and `outbound_clicks`.

## 3. Rating, Review & 3D Asset Integrity

- **Separated Ratings**: `products.product_rating` (`product_rating_count`, `rating_source`) stays strictly separate from `product_offers.seller_rating` (`seller_rating_count`), attributed external partner excerpts (`external_product_reviews`), and first-party community fit notes (`dapper_drop_product_feedback`).
- **Media & Authentic 3D/360 Gating**: Multi-image hover/lightbox zoom works on real product photos. `360° Frame Spin` unlocks **only** when `ORBIT_360` frames exist (`media_kind = 'ORBIT_360'`); genuine 3D download/inspection unlocks **only** when verified `model_3d_url` and `model_3d_format` (`GLB` / `GLTF`) assets exist. Flat photographs are never presented as 3D models.

## 4. Saved Deals, Browsing History & External Checkout Disclosure

- **Saved Deals** (`/saved`): Anonymous visitors persist saved items in `localStorage`; signed-in users automatically migrate and sync unique UUID entries into PostgreSQL `saved_products` via `/api/account/saved` (`onConflict: "user_id,product_id"`).
- **Browsing History** (`/history`, `/account/recent`, `/account/activity`): Detail visits fire `POST /api/catalog/views`, appending `product_view_events`, syncing `recently_viewed` when signed in, and updating browser history cleanly without framing external partner redirects (`/go/[offerId]`) as internal orders.
