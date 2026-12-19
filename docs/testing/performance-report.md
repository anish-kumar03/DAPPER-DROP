# Dapper Drop — Phase 11 Performance & Load Baseline Report

- Measurement Date: `2026-12-19`
- Runtime Mode Measured: Local production Next.js server (`NODE_ENV=production`, `npx next start --port 3105`) without CDN/reverse proxy, executing in fixture fallback mode (unconfigured Supabase)
- Load Target Script for Staging: [`tests/load/k6-baseline.js`](../../tests/load/k6-baseline.js)

## 1. Production Build, Bundle & Asset Inventory

Measured from `npm run build` (`Next.js 16.5.3` Turbopack, `output: "standalone"`, `cacheComponents: true`, `partialPrefetching: true`):

| Asset Category                           | Measured Metric                        | Details                                                                                                                                                                                                                    |
| ---------------------------------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Route Rendering Mix                      | `148` prerendered/PPR + dynamic routes | Static (`○`) landing/brand/guide/legal routes; Partial Prerendered (`◐`) browse/detail/account/admin routes; Dynamic (`ƒ`) `/api/*`, `/go/*`, `/sitemap.xml`                                                               |
| Client JS Chunks (`.next/static/chunks`) | `54` files, `1,457.06 KB` raw total    | Largest single chunk: `.next/static/chunks/1h0mrnvtgpiga.js` (`229.14 KB` raw), followed by `158.03 KB`, `109.96 KB`, `105.98 KB`, `43.26 KB`                                                                              |
| CSS Output (`.next/static`)              | `1` file, `72.51 KB` raw               | Compiled Tailwind v4 utility CSS bundle                                                                                                                                                                                    |
| Public Static Media (`public/`)          | `8` files, `3,068.08 KB` total         | `2` SVGs (`brand/*.svg`, `1.28 KB`), `5` campaign JPGs (`campaigns/*.jpg`, `556.57–658.72 KB` each), served through `next/image` (`avif`/`webp`, `minimumCacheTTL: 3600`) + `max-age=86400, stale-while-revalidate=604800` |

## 2. Database & Request Path Optimizations

- **PostgreSQL Index Coverage**: `65` `CREATE INDEX` statements across `13` SQL migrations covering product `slug`, `category_id`, `brand_id`, `publishing_status`, active offer `selling_price` / `marketplace_id` / `stock_status`, external ID lookups, GIN full-text search, and click/view analytics time windows.
- **Bounded Queries & Pagination**: Discovery endpoints default to `12` items/page (`max 48` on `/api/catalog/search`, `max 4` items in `/compare`, capped autocomplete suggestions), avoiding unbounded table scans.
- **GoTrue Auth Fast-Path (Added in Phase 11)**: `src/proxy.ts` and `src/lib/auth/session.ts` check for `sb-*-auth-token` cookies before initializing SSR clients or calling `supabase.auth.getUser()`, eliminating per-request GoTrue network round-trips for anonymous visitors on SSR pages, `/api/auth/session`, `/api/catalog/search`, and `/go/[offerId]`.
- **Consent-First Third-Party Scripts**: Zero `googletagmanager.com` or `pagead2.googlesyndication.com` JavaScript requests load prior to user consent, protecting initial LCP/TBT.

## 3. Observed Local Concurrent Load Baseline (`next start`)

Because `k6` CLI and Docker Desktop (`com.docker.service`) are unavailable until Windows service startup, an empirical Node concurrent benchmark ran `10` concurrent virtual workers x `25` sequential 6-endpoint journeys (`1,500` total requests in `29.07s`) directly against `next start --port 3105`:

- **Total Requests**: `1,500`
- **Sustained Aggregate Throughput**: `51.61 req/s`
- **Unexpected Failures**: `0` (`0.000%` error rate)

| Endpoint                             | Route Type              | Reqs  | Observed Statuses             | Min (ms) | Avg (ms) | p50 (ms) | p95 (ms) | p99 (ms) | Max (ms) |
| ------------------------------------ | ----------------------- | ----- | ----------------------------- | -------- | -------- | -------- | -------- | -------- | -------- |
| Homepage (`/`)                       | Static (`○`)            | `250` | `250 x 200`                   | `58.41`  | `161.03` | `130.27` | `324.01` | `450.12` | `450.80` |
| Category (`/men/clothing`)           | Partial Prerender (`◐`) | `250` | `250 x 200`                   | `174.12` | `500.42` | `504.47` | `694.69` | `763.66` | `772.17` |
| Search API (`/api/catalog/search`)   | Dynamic (`ƒ`)           | `250` | `250 x 200`                   | `10.35`  | `70.17`  | `44.59`  | `215.56` | `250.02` | `262.24` |
| Product Detail (`/product/[slug]`)   | Partial Prerender (`◐`) | `250` | `250 x 200`                   | `58.07`  | `349.73` | `366.92` | `431.86` | `500.35` | `504.47` |
| Saved Deals (`/saved`)               | Static Shell (`○`)      | `250` | `250 x 200`                   | `13.09`  | `35.18`  | `35.73`  | `47.80`  | `54.64`  | `70.86`  |
| Affiliate Redirect (`/go/[offerId]`) | Dynamic (`ƒ`)           | `250` | `250 x 503` (unconfigured DB) | `12.24`  | `45.81`  | `39.17`  | `82.69`  | `95.67`  | `103.45` |

## 4. Identified Bottlenecks & Next Optimizations

1. **Uncached Dynamic SSR Streams (`/men/clothing`, `/product/[slug]`)**: Under `10`-worker CPU contention on a single Node process, full RSC streaming HTML serialization caused `/men/clothing` `p95` (`694.69 ms`) and `/product/[slug]` `p95` (`431.86 ms`) to exceed the `450 ms` `k6` staging threshold while static `/saved` stayed at `47.80 ms` and `/api/catalog/search` at `215.56 ms`. Introducing Next.js `"use cache"` / `cacheTag` caching for default unfiltered category pages, monetization config, and published product detail reads (invalidated by Admin CMS & sync mutations) plus CDN edge caching (`s-maxage`) in staging/production is recommended before high-traffic campaigns.
2. **Staging Database & Live Redirect Verification**: Local numbers above measured application CPU/serialization in unconfigured Supabase mode (`503` on `/go/[offerId]`). Live PostgreSQL query latency (`search_discovery_products`, `outbound_clicks` inserts) must be baselined on staging using:

```bash
BASE_URL=https://staging.dapperdrop.online \
  K6_TEST_OFFER_ID=<published-offer-uuid> \
  K6_VUS=25 K6_DURATION=60s \
  k6 run tests/load/k6-baseline.js
```

3. **Campaign Image Size Optimization**: Although `next/image` transcodes `public/campaigns/*.jpg` to WebP/AVIF on demand, pre-compressing the source JPGs (`556–659 KB`) or shipping pre-encoded `.webp` sources will reduce standalone image artifact size and cold-cache CPU load.
