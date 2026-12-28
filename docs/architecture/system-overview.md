# System Overview

## Purpose

**Dapper Drop** (`https://dapperdrop.online` — _Style Drops. Smarter Finds._) is a full-stack discovery platform focused on Men's Fashion, Everyday Essentials, Footwear, Grooming, and Verified Deal Discovery. Phase 01 established the strict TypeScript, validation, Docker, and CI foundation; Phase 02 establishes the complete branded frontend, design token system, mega-menu navigation, reusable commerce UI primitives, and responsive user-facing routes; Phase 03 implements the production-grade Supabase PostgreSQL schema, Row-Level Security (RLS), Storage buckets, Edge Function runtime, and Zod-validated server-only repository layer; Phase 04 adds passwordless Supabase authentication (Email OTP & Indian `+91` Mobile OTP), `HttpOnly` cookie session validation, RBAC (`USER`, `ADMIN`, `SUPER_ADMIN`), and the protected eight-section Account Dashboard; Phase 05 delivers the full private Admin CMS (`/admin/*`) and `/api/admin/*` suite for manual, affiliate, and owned product curation, categories, brands, homepage merchandising, magic-byte-verified media uploads, live analytics, audit logging, and masked user governance; Phase 06 implements the official Flipkart Affiliate API integration (`FlipkartAffiliateProvider`), deduplicated sync orchestrator (`marketplace-sync.service.ts`), `/go/[offerId]` open-redirect-hardened click tracker, development-only `MockDevMarketplaceProvider`, and `/admin/integrations`; Phase 07 connects the public storefront to PostgreSQL via the swappable `SearchProvider` / `PostgresSearchProvider` abstraction, composable query-string filtering and non-fabricated sorting, indexable subcategory routes, multi-image/360/GLB-gated galleries, category-validated comparison, dual-persisted Saved Deals, browsing/price history, and separated product vs seller ratings; Phase 08 automates deal lifecycle transitions, conservative stock/freshness monitoring, serverless scheduled synchronization (`supabase/functions/scheduled-sync` + `CRON_SECRET` `/api/cron/*`), bounded retry/dead-letter/alerting governance (`/admin/automation`), transactional SMTP alert delivery (`NodemailerSmtpProvider`), future-ready Web Push scaffolding, and signed HMAC one-click unsubscribe controls. Phase 09 adds clean technical SEO URLs (`/men/<dept>/<category>`, `/brands/[brand]`, `/deals/[bucket]`, `/guides/[slug]`), strict verified-only JSON-LD structured data, dynamic XML sitemaps, `robots.txt` / `noindex` crawler boundaries, an Editorial Buying Guides CMS (`/admin/editorial`), and Search Console governance. Phase 10 integrates consent-gated Google Analytics 4 across 12 typed events, UTM/channel attribution through `/go/[offerId]`, expanded `/admin/analytics` visitor/CTR/affiliate reporting, `/admin/monetization` AdSense & order reconciliation governance, sponsored placement badges, and public compliance/disclosure routes (`/affiliate-disclosure`, `/privacy`, `/terms`, `/cookies`, `/contact`).

## Architectural Layers

```text
Browser / Client UI (React 19 + Inter + Tailwind CSS v4 + shadcn/ui + Radix)
        │
        ▼
Next.js 16 App Router (Server Components, Cache Components PPR, Route Handlers)
        │
        ├──▶ Storefront Configuration (`src/config/*`)
        │      ├── Brand palette & typography references (`theme.ts`, `site.ts`)
        │      ├── Department & 34-subcategory taxonomy (`navigation.ts`)
        │      └── Editable 15-section homepage pipeline (`homepage.ts`)
        │
        ├──▶ Session Proxy & Auth Boundary (`src/proxy.ts`, `src/lib/auth/*`, `src/app/auth/callback/`)
        │      ├── HttpOnly / SameSite / HTTPS-aware cookie hardening (`cookies.ts`)
        │      ├── Server-side `getUser()` DAL & identity sync (`session.ts`)
        │      └── Fail-closed `USER` / `ADMIN` / `SUPER_ADMIN` RBAC guards (`roles.ts`)
        │
        ├──▶ Feature Modules (`src/features/*`)
        │      ├── Catalog UI, query filtering, & labelled fixtures (`catalog/`)
        │      ├── Homepage section renderer & newsletter preview (`home/`)
        │      ├── Saved Deals local store (`saved/saved-deals-context.tsx`)
        │      ├── Pure deal discount calculations & schemas (`deals/`)
        │      ├── Passwordless OTP auth & `+91` E.164 normalization (`auth/`)
        │      └── Account dashboard & admin RBAC panels (`account/`, `admin/`, `alerts/`)
        │
        ├──▶ Application Services (`src/services/*`)
        │      ├── Structured secret/OTP/token-redacting logger (`logger.service.ts`)
        │      ├── OTP cooldown & fixed-window rate limiter (`auth-rate-limit.service.ts`)
        │      ├── Turnstile & signed HMAC abuse guard (`captcha.service.ts`)
        │      └── Health & capability reporter (`health.service.ts`)
        │
        ├──▶ Server-Only Repositories (`src/repositories/*`)
        │      ├── Domain repositories (`product`, `category`, `brand`, `offer`, `user`, `role`, `admin`, `marketplace`)
        │      ├── Zod write-boundary validation (`src/lib/validation/database.schema.ts`)
        │      └── Numeric-safe integer minor-unit pricing (`src/services/offer-pricing.service.ts`)
        │
        ├──▶ Discovery & Search Layer (`src/providers/search/*`, `src/services/discovery.service.ts`)
        │      ├── Swappable `SearchProvider` interface (`PostgresSearchProvider` / `FixtureSearchProvider`)
        │      ├── Composable filter & compatibility engine (`src/features/catalog/utils/catalog-query.ts`)
        │      └── Separated ratings, external reviews, fit feedback & `/api/catalog/*` routes
        │
        ├──▶ Marketplace Providers (`src/providers/marketplace/*`)
        │      ├── Unified `MarketplaceProvider` interface
        │      └── Official partner adapters (`FlipkartAffiliateProvider`)
        │
        ├──▶ Automation, Lifecycle & Notification Engine (`src/services/*`, `src/providers/notifications/*`, `supabase/functions/scheduled-sync`)
        │      ├── Offer lifecycle & freshness evaluator (`deal-lifecycle.ts`, `deal-classification.ts`, `price-history-analysis.ts`)
        │      ├── Serverless `CRON_SECRET` sync/lifecycle/notify pipelines + bounded backoff/dead-letter recovery (`deal-automation.service.ts`, `retry.service.ts`)
        │      └── Verified-deal transactional SMTP dispatch (`NodemailerSmtpProvider`), future push provider & HMAC `/notifications/unsubscribe`
        │
        ├──▶ Technical SEO & Editorial Publishing (`src/lib/seo/*`, `src/services/editorial-cms.service.ts`, `src/app/sitemap.ts`, `src/app/robots.ts`)
        │      ├── Canonical URL hygiene, verified-only Schema.org JSON-LD (`Organization`, `WebSite`, `BreadcrumbList`, `CollectionPage`, `Product`, `Offer`, `Article`)
        │      ├── Dynamic `/sitemap.xml` & `robots.txt` exclusion of `/admin`, `/account`, `/search`, `/saved`, `/compare`, draft/demo/expired items
        │      └── Editorial Buying Guides CMS (`/admin/editorial`) & research articles (`/guides`, `/guides/[slug]`) with related product cross-links
        │
        └──▶ Analytics, Attribution & Monetization (`src/lib/analytics/*`, `src/lib/monetization/*`, `src/services/monetization.service.ts`)
               ├── Consent-gated GA4 12-event pipeline (`ConsentBanner`, `AnalyticsProvider`, `EventDeduplicator`, UTM/channel attribution)
               ├── Extended `/go/[offerId]` attribution + duplicate protection + `/admin/analytics` & `/admin/monetization` order reconciliation
               └── Guarded AdSense slots (`HOME_INLINE`/`CATEGORY_INLINE`/`EDITORIAL_INLINE`), sponsored labels & legal/disclosure routes
        └──▶ Data, Storage & Configuration Boundaries (`src/lib/db/*`, `supabase/*`, `src/config/*`)
               ├── Zod environment validation (`env.schema.ts`)
               ├── Generated PostgreSQL types (`src/lib/db/types.ts`)
               ├── Supabase SSR & browser clients (`@supabase/ssr`)
               ├── Privileged server-only admin client (`supabase-admin.ts`)
               └── PostgreSQL migrations, RLS policies, Storage buckets & Edge Functions (`supabase/*`)
```

## Core Design Principles

1. **Strict Server/Client Separation**: Private keys (`SUPABASE_SERVICE_ROLE_KEY`, `FLIPKART_AFFILIATE_TOKEN`, SMTP, SMS, `CRON_SECRET`) live exclusively behind `import "server-only"`. Client components sit strictly at interactive leaf boundaries (`MegaMenu`, `SearchBar`, `FilterSidebar`, `SortDropdown`, `SaveDealButton`, `ProductGallery`).
2. **Honest Runtime & Fixture States**: Development fixtures are explicitly flagged (`isFixture: true`, `DEV FIXTURE`) and AI editorial campaign artwork (`public/campaigns/`) is kept strictly separate from live marketplace product photography.
3. **No Internal Checkout Cart**: Product cards and detail pages expose **Save Deal** (persisted via `SavedDealsProvider`) alongside direct outbound partner retailer links (`rel="noopener noreferrer sponsored"`).
4. **Official APIs Only**: Marketplace adapters require authorized partner API credentials; unapproved HTML scraping is disallowed by policy (`AGENTS.md`).
