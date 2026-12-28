# Technical SEO, Editorial CMS & Search Engine Indexing Guide

This document defines Phase 09 technical SEO engineering standards, editorial quality rules, and Google Search Console launch operations for **Dapper Drop** (`https://dapperdrop.online`).

---

## 1. Clean URL & Canonical Architecture

All public discovery pages resolve clean, hierarchy-driven, query-free canonical URLs via `buildCanonicalUrl()` (`src/lib/seo/metadata.ts`):

| Route Pattern                                                                      | Indexable | Canonical Policy                                                                                          | Notes                                                          |
| ---------------------------------------------------------------------------------- | --------- | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `/`                                                                                | Yes       | `https://dapperdrop.online/`                                                                              | Root `Organization` + `WebSite` (`SearchAction`) JSON-LD       |
| `/men`                                                                             | Yes       | `https://dapperdrop.online/men`                                                                           | Master hub linking all 4 departments & 34 subcategories        |
| `/men/<dept>`                                                                      | Yes       | `https://dapperdrop.online/men/<dept>`                                                                    | `clothing`, `shoes`, `accessories`, `grooming`                 |
| `/men/<dept>/<category>`                                                           | Yes       | `https://dapperdrop.online/men/<dept>/<category>`                                                         | Query filters strip cleanly back to category canonical         |
| `/brands`                                                                          | Yes       | `https://dapperdrop.online/brands`                                                                        | Active Brand Directory linking to `/brands/[brand]`            |
| `/brands/[brand]`                                                                  | Yes       | `https://dapperdrop.online/brands/<brand>`                                                                | Brand overview, verified links, active brand offers            |
| `/deals`                                                                           | Yes       | `https://dapperdrop.online/deals`                                                                         | Links directly to clean budget bracket routes                  |
| `/deals/<bucket>`                                                                  | Yes       | `/deals/under-499`, `/deals/under-999`, `/deals/under-1999`, `/deals/under-3999`, `/deals/40-percent-off` | Canonical price/discount routes without `?maxPrice=` URL bloat |
| `/product/[slug]`                                                                  | Yes*      | `https://dapperdrop.online/product/<slug>`                                                                | `*` Unpublished/missing/demo slugs return 404 + `noindex`      |
| `/guides`                                                                          | Yes       | `https://dapperdrop.online/guides`                                                                        | Topic filter query strings preserve canonical `/guides`        |
| `/guides/[slug]`                                                                   | Yes*      | `https://dapperdrop.online/guides/<slug>`                                                                 | `*` Draft/future-scheduled guides stay blocked by RLS (`404`)  |
| `/history`                                                                         | Yes       | `https://dapperdrop.online/history`                                                                       | Verified append-only price ledger with period disclosures      |
| `/search`, `/saved`, `/compare`                                                    | No        | `noindex, follow`                                                                                         | Prevents parameter & personal watchlist index bloat            |
| `/login`, `/register`, `/verify-otp`, `/account/*`, `/admin/*`, `/notifications/*` | No        | `noindex, nofollow`                                                                                       | Disallowed in `robots.txt` and omitted from XML sitemaps       |

---

## 2. Dynamic Metadata & Verified Structured Data Rules

Generated via `src/lib/seo/structured-data.ts` and emitted safely with `<JsonLd />` (`src/components/seo/json-ld.tsx`):

1. **`Organization` & `WebSite`**: Emitted once in root layout (`src/app/layout.tsx`) with `SearchAction` targeting `/search?q={search_term_string}`.
2. **`BreadcrumbList`**: Generated cleanly across Men's Hubs, Departments, Subcategories, Deal Buckets, Brands, Products, History, and Buying Guides.
3. **`Product` & `Offer` (`buildProductStructuredData`)**:
   - Strictly reflects visible page state — **never** emits `offers` or `aggregateRating` for `isFixture` previews.
   - **External Marketplace Seller Attribution**: For `AFFILIATE` and `MANUAL` deals fulfilling on partner retailers, `Offer.seller` identifies the verified merchant/marketplace (`offer.sellerName via offer.marketplaceName`), **never** marking Dapper Drop as the merchant. `Offer.url` routes through `/go/[offerId]`.
   - **Stock Integrity**: Only emits `https://schema.org/InStock`, `LimitedAvailability`, or `OutOfStock` when `!offer.isStale` and `offer.stockStatus !== "unknown"`. Stale (`NEEDS_VERIFICATION`) or `UNKNOWN` offers omit `availability`.
   - **Rating Separation**: Only populates `Product.aggregateRating` when actual verified `productRating` and `productRatingCount` exist — never substitutes `sellerRating`.
4. **`Article` (`buildArticleStructuredData`)**: Emits `headline`, `description`, `image`, `author` (`Person`), `publisher` (`Organization`), `datePublished`, and `dateModified`.

---

## 3. Dynamic XML Sitemap & `robots.txt`

- **`src/app/sitemap.ts` & `src/lib/seo/sitemap-builder.ts`**:
  - Queries Supabase via stateless cookie-less `createSupabasePublicReadClient()` (strictly bound by anonymous RLS).
  - Includes `/` + `/men` + 4 departments + 34 categories + 5 clean `/deals/<bucket>` routes + active brands (`/brands/[brand]`) + live non-demo products (`/product/[slug]` with eligible non-expired offers) + published non-future-scheduled guides (`/guides/[slug]`).
  - Explicitly filters out `/api`, `/admin`, `/account`, `/login`, `/register`, `/verify-otp`, `/auth`, `/search`, `/saved`, `/compare`, `/go`, `/notifications`.
- **`src/app/robots.ts`**: Disallows administrative, auth, API, outbound redirect, and stateful utility routes while permitting public department, deal, brand, product, and editorial routes and linking cleanly to `/sitemap.xml`.

---

## 4. Editorial CMS & Anti-Thin-Content Policy

Administrators curate editorial content in `/admin/editorial` (`src/features/admin/components/editorial-manager.tsx`, `/api/admin/editorial`):

- **9 Editorial Pillars**: Men's Fashion Buying Guides, Best Budget Shirts, Everyday Sneaker Recommendations, Men's Grooming, Skincare Essentials, Brand Comparisons, Outfit Combinations, Seasonal Collections, and Product Comparison Articles.
- **Capabilities**: Title, clean slug, topic category, linked department, cover image upload (`editorial-media` bucket) + alt text, author name/role/bio, reading time, SEO title & meta description overrides, custom canonical override, scheduled publication timestamp (`scheduled_for` enforced at PostgreSQL RLS + service layer), and `article_related_products` cross-linking.
- **Content Standards (Non-Negotiable)**:
  - **No mass programmatic thin pages**: Never generate boilerplate affiliate pages lacking original garment/material/construction analysis.
  - **No fabricated claims**: Do not assert unverified prices, ratings, or review quotes in guide text or summaries.
  - **Internal Linking**: Every guide links cleanly back to relevant departments, categories, budget pages, comparison tables, and verified products.

---

## 5. Google Search Console & Rich Results Integration Workflow

### A. Domain / Property Verification

1. Add DNS TXT verification in domain registrar DNS settings (preferred domain property verification for `dapperdrop.online`), **or** set `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION=<token>` in production hosting environment secrets so `RootLayout` emits `<meta name="google-site-verification" content="..." />`.
2. Deploy or run production build and confirm the verification meta tag is rendered in `<head>` of `https://dapperdrop.online/`.

### B. Sitemap Submission

1. Open Google Search Console -> **Indexing -> Sitemaps**.
2. Submit `https://dapperdrop.online/sitemap.xml`.
3. Verify **Success** status and confirm discovered counts align with published products, active brands, 34 subcategories, budget pages, and live buying guides.

### C. URL Inspection & Live Render Check

Test one representative URL per template in **URL Inspection -> Test Live URL**:

- Homepage (`/`)
- Category page (`/men/clothing/shirts`, `/men/shoes/sneakers`)
- Clean budget deal page (`/deals/under-499`, `/deals/under-999`)
- Brand page (`/brands/<brand-slug>`)
- Product detail page (`/product/<product-slug>`)
- Buying guide (`/guides/<guide-slug>`)
- Excluded verification: confirm `/search?q=shirt`, `/login`, `/admin` report `Excluded by 'noindex' tag` or blocked by `robots.txt`.

### D. Rich Results & Schema Validation

Validate rendered HTML through Google's **Rich Results Test** and **Schema Markup Validator**:

- Confirm zero critical errors on `Product` / `Merchant listings` (`Offer.price`, `Offer.priceCurrency`, `Offer.seller`), `Article`, `BreadcrumbList`, and `Sitelinks search box` (`WebSite`).

### E. Performance & Search Reporting Cadence

Monitor weekly in **Search Console -> Performance** and **Core Web Vitals**:

- Track non-branded clicks/CTR by URL pattern (`/men/*`, `/deals/*`, `/guides/*`).
- Audit `Crawl Stats` for `404`/`5xx` spikes or accidental parameter indexing.
- Verify LCP/CLS stability (`next/font` `display: swap`, AVIF/WebP image optimization in `next.config.ts`, explicit image container aspect ratios, cached static/PPR routes).

---

## 6. SEO Launch Checklist

- [ ] `NEXT_PUBLIC_SITE_URL=https://dapperdrop.online` configured cleanly in production environment.
- [ ] `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` set (or DNS TXT verified in Search Console).
- [ ] `https://dapperdrop.online/robots.txt` inspected live (no accidental blocking of `/men/*`, `/brands/*`, `/deals/*`, `/guides/*`).
- [ ] `https://dapperdrop.online/sitemap.xml` submitted in Google Search Console with HTTP `200` status and zero `/admin`, `/login`, or `/search` entries.
- [ ] Query-filtered category & deal URLs inspected to verify canonical strips parameters cleanly back to base route.
- [ ] Sample live `/product/[slug]` and `/guides/[slug]` validated in Google Rich Results Test with zero schema warnings on `seller`, `availability`, or `Article` fields.
- [ ] Production Lighthouse / Core Web Vitals verified (`LCP < 2.5s`, `CLS < 0.1`, zero mixed-content or missing `alt` attributes).
