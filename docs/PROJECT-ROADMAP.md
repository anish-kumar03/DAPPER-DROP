# Dapper Drop — 12-Phase Engineering Roadmap

- Domain: `https://dapperdrop.online`
- Integration Branch: `develop`
- Production Branch: `main`

| Phase        | Scope                                                                          | Status                                            |
| ------------ | ------------------------------------------------------------------------------ | ------------------------------------------------- |
| Phase 01     | Application Foundation, Architecture, Docker, CI/CD & Docs                     | Complete                                          |
| Phase 02     | Brand System, Design Tokens, Campaign Imagery & Responsive UI System           | Complete                                          |
| Phase 03     | PostgreSQL Database Architecture, RLS, Storage, Repositories & Migrations      | Complete                                          |
| Phase 04     | Passwordless Authentication (Supabase Email OTP, +91 SMS OTP), RBAC & Account  | Complete                                          |
| Phase 05     | Private Administrator Dashboard & CMS (`/admin`, CRUD, Media, Analytics, Logs) | Complete                                          |
| Phase 06     | Official Marketplace Provider Integration (Flipkart Affiliate API & Feed Sync) | Complete                                          |
| **Phase 07** | **Live Catalog Search, Discovery, Detail, Compare & Price History Engine**     | **Complete**                                      |
| **Phase 08** | **Automated Deal Lifecycle, Stock Monitoring, Scheduled Sync & Notifications** | **Complete**                                      |
| **Phase 09** | **Technical SEO, Clean URL Architecture, JSON-LD & Editorial Guides CMS**      | **Complete**                                      |
| **Phase 10** | **Google Analytics 4, Affiliate Attribution, Monetization & Compliance**       | **Complete**                                      |
| **Phase 11** | **Comprehensive QA, Security, Performance, Accessibility & Load Hardening**    | **Complete**                                      |
| **Phase 12** | **Production Deployment Prep, Hostinger Audit, DR Docs & Verification Suite**  | **Prepared (Pending Hosting Purchase & Go-Live)** |

## Phase 04 Deliverables Checklist

- [x] Passwordless **Supabase Auth** Email OTP and Indian **`+91` Mobile OTP** (`E.164` `+91[6-9]\d{9}` normalization) with branded templates under `supabase/templates/` and deterministic local `test_otp` / Mailpit testing
- [x] Next.js 16 `src/proxy.ts` SSR session refresh with `HttpOnly`, `SameSite=Lax`, HTTPS-aware `Secure` cookies and server-side `getUser()` DAL validation (`src/lib/auth/session.ts`)
- [x] Auth endpoints (`/api/auth/challenge`, `/api/auth/otp/send`, `/api/auth/otp/verify`, `/api/auth/session`, `/api/auth/logout`, `/auth/callback`) with per-IP/per-target rate limits, 60s resend cooldown, and Turnstile / single-use HMAC abuse protection
- [x] Accessible passwordless auth UI (`/login`, `/register`, `/verify-otp`) featuring keyboard-navigable Email vs Mobile (`+91`) tabs, resend timer, OTP expiry feedback, and fail-closed open-redirect sanitization
- [x] PostgreSQL migration `20261217000600_auth_identity_sync_and_deletion.sql` synchronizing `auth.users` email/phone confirmations to `profiles`, blocking duplicate identities, and adding `account_deletion_requests`
- [x] Protected eight-section **Account Dashboard** (`/account`, `saved`, `recent`, `activity`, `notifications`, `preferences`, `security`, `privacy`) supporting display name edits, preferences, notifications, secondary OTP verification, deletion requests, and sign-out
- [x] Strict RBAC hierarchy (`USER`, `ADMIN`, `SUPER_ADMIN`) protecting `/admin` and restricting role assignment (`POST/DELETE /api/admin/roles`) exclusively to `SUPER_ADMIN` with immutable audit logs
- [x] Unit, API route integration, live Supabase GoTrue/Mailpit OTP tests (`npm run test:db`), Playwright E2E auth checks, and [SMTP/SMS/DLT auth security documentation](security/auth-smtp-sms.md)

## Phase 05 Deliverables Checklist

- [x] PostgreSQL migration `20261217000700_admin_cms_extensions.sql` extending `categories` (`artwork_storage_bucket`, `artwork_storage_path`), `products` (`ownership_owner`, `internal_sku`, `owned_inventory_quantity`, `published_at`, `archived_at`), `product_variants` (`inventory_quantity`), `homepage_sections` (`starts_at`, `ends_at`), `admin_audit_logs` (`status`), `product_view_events`, `category-artwork` bucket, and RBAC-gated `public.get_admin_dashboard_metrics()` RPC
- [x] Multi-page private **Admin CMS Workspace** at `/admin` (Overview, Products CRUD, Add/Edit Product Editor, Categories, Brands, Homepage CMS, Analytics, Audit Logs, Users & Roles Governance) protected via fail-closed SSR auth (`requireAdminPageContext`), proxy redirect, API `requireAdminApiContext`, and PostgreSQL RLS
- [x] Complete **Product Management** (`AFFILIATE`, `MANUAL`, and first-party `OWNED` with zero checkout/payment flows): create, read, update, archive, confirmation-gated delete, publish, unpublish, duplicate, live discount preview, size/color variants, tags, and duplicate identifier detection
- [x] **Category, Brand & Homepage Merchandising CMS**: parent category trees, sort orders, artwork uploads, brand logos & spotlight flags, banner placement/schedules, and configurable homepage section placements
- [x] Hardened **Supabase Storage Media Pipeline** (`media-upload.service.ts` + `POST /api/admin/media/upload`) verifying magic bytes and stripping active XSS vectors in SVG uploads while separating `CAMPAIGN_ART` from `product-uploads`
- [x] Live DB **Admin Analytics** tables/charts over real recorded PostgreSQL events (`views`, `saves`, `outbound_clicks`), immutable **Audit Trail Inspector**, and PII-minimized **User Directory & Moderation**
- [x] Unit (`tests/unit/admin-cms.test.ts`), RBAC route integration (`tests/integration/admin-cms-routes.test.ts`), live Supabase CMS & RLS (`tests/db/supabase-admin-cms.test.ts`), and Playwright E2E boundary tests (`tests/e2e/admin-cms.spec.ts`)

## Phase 06 Deliverables Checklist

- [x] PostgreSQL migration `20261217000800_marketplace_sync_and_outbound_tracking.sql` adding `marketplaces.allowed_redirect_hosts`, `products.is_demo`, `product_offers.seller_name`, `product_offers.is_demo`, and `sync_logs` (`sync_type`, `records_created`, `records_rejected`, `metadata`)
- [x] Expanded `MarketplaceProvider` contract (`searchProducts`, `getProduct`, `getProductFeed`, `getDeltaFeed`, `getOffers`, `getProviderCategories`, `normalizeProduct`, `normalizeOffer`, `generateAffiliateUrl`) with [`FlipkartAffiliateProvider`](../src/providers/marketplace/flipkart-affiliate.provider.ts) implementing documented `v1.1.0` feeds/delta feeds, `v1.0` search & product lookup, and `v1` all-offers/DOTD endpoints
- [x] Strict server-side credentials (`FLIPKART_AFFILIATE_ID`, `FLIPKART_AFFILIATE_TOKEN`), 20 req/sec pacing, `validTill`/HTTP 410 expiry recovery, non-duplicating `affid` URL mapping, separate `sellerName` preservation (`productRating: null`), and isolated [`MockDevMarketplaceProvider`](../src/providers/marketplace/mock-dev-marketplace.provider.ts) (`DEMO` only)
- [x] Safe click-tracked outbound redirect route [`GET /go/[offerId]`](../src/app/go/%5BofferId%5D/route.ts) validating marketplace host allowlists, preventing open redirects, blocking expired/demo/unavailable offers (`410`/`404`/`400`), and recording anonymized `outbound_clicks`
- [x] Synchronization service [`marketplace-sync.service.ts`](../src/services/marketplace-sync.service.ts) deduplicating external product IDs, preserving partial batches, emitting `PRICE_DROP` / `BACK_IN_STOCK` deal events, and powering `/admin/integrations` (`/api/admin/integrations`)
- [x] Provider fixture unit tests (`tests/unit/flipkart-provider.test.ts`), redirect/sync route tests (`tests/integration/marketplace-redirect-and-sync.test.ts`), live Supabase sync & click tests (`tests/db/supabase-marketplace-sync.test.ts`), Playwright E2E checks (`tests/e2e/marketplace-integration.spec.ts`), and [Flipkart Affiliate API Integration Guide](integrations/flipkart-affiliate.md)

## Phase 07 Deliverables Checklist

- [x] PostgreSQL migration `20261217000900_discovery_search_ratings_specs_3d.sql` adding `products.specifications`, separate `product_rating` / `rating_source`, `product_offers.seller_rating`, `product_images.media_kind` (`PHOTO`/`ORBIT_360`), genuine `model_3d_url`/`model_3d_format` (`GLB`/`GLTF`), `external_product_reviews`, `dapper_drop_product_feedback` RLS, `public.get_popular_search_terms`, and `public.search_discovery_products`
- [x] `SearchProvider` abstraction ([`search-provider.ts`](../src/providers/search/search-provider.ts)) backed by [`PostgresSearchProvider`](../src/providers/search/postgres-search.provider.ts) (PostgreSQL FTS + GIN indexes + non-fabricated view/save/click popularity & trending) and unconfigured-mode [`FixtureSearchProvider`](../src/providers/search/fixture-search.provider.ts)
- [x] Storefront discovery API endpoints (`/api/catalog/search`, `/api/catalog/views`, `/api/catalog/compare`, `/api/catalog/feedback`, `/api/catalog/items`) plus search autocomplete suggestions, recent searches (`localStorage` + signed-in `search_history`), and popular search queries
- [x] Composable URL-driven filtering (`category`, `brand`, `minPrice`, `maxPrice`, `minDiscount`, `maxDiscount`, `marketplace`, `availability`, `size`, `color`, `minRating` only when rated items exist), 7 sorting modes, indexable `/men/<department>/<category>` subcategory routes, and `/go/[offerId]` external purchase flow with explicit disclosure
- [x] Multi-image zoom/lightbox gallery with authentic `ORBIT_360` & `.glb`/`.gltf` gating, side-by-side `/compare` workbench with `validateComparisonCompatibility`, dual-mode `/saved` persistence, `/history` price ledger & recently viewed tracker, strictly separated rating/review panels, and [Discovery & Search Architecture Guide](architecture/discovery-search-engine.md)
- [x] Discovery unit tests (`tests/unit/discovery-engine.test.tsx`), catalog API integration tests (`tests/integration/discovery-routes.test.ts`), live Supabase discovery & feedback RLS tests (`tests/db/supabase-discovery-engine.test.ts`), and Playwright discovery E2E tests (`tests/e2e/discovery.spec.ts`)

## Phase 08 Deliverables Checklist

- [x] PostgreSQL migration `20261218001000_deal_lifecycle_cron_freshness_notifications.sql` adding `public.deal_lifecycle_status`, `products.editorial_labels`, offer freshness windows (`verified_until`, `stale_after_hours`, `failure_streak`), MRP/direction metadata on `price_history`, `automation_job_runs` (unique idempotency index), `failed_sync_jobs` dead-letter queue, `operational_alerts`, granular `user_notification_preferences` opt-ins, `user_push_subscriptions`, notification retry/delivery tracking, upgraded `search_discovery_products`, and `get_admin_automation_summary()`
- [x] Deal lifecycle & freshness evaluator (`src/features/deals/utils/deal-lifecycle.ts`), verified classification rules (`src/features/deals/utils/deal-classification.ts`), conservative price-history period analyzer (`src/features/deals/utils/price-history-analysis.ts`), and non-duplicate selling/MRP transition tracking without assuming `OUT_OF_STOCK` on failed API checks
- [x] Serverless scheduled execution via Supabase Edge Function (`supabase/functions/scheduled-sync/index.ts`) invoking `CRON_SECRET`-authenticated Next.js handlers (`POST /api/cron/sync`, `/api/cron/lifecycle`, `/api/cron/notifications`) with idempotency locking, exponential backoff + jitter + timeout retries (`src/services/retry.service.ts`), dead-letter capture, and repeated-failure alerts (`src/services/deal-automation.service.ts`)
- [x] Transactional email notification engine (`NodemailerSmtpProvider`, `notification-templates.ts`, `notification-dispatch.service.ts`) covering all 5 verified alert types (`PRICE_DROP_ALERT`, `BACK_IN_STOCK`, `NEW_DEAL_ALERT`, `SAVED_PRODUCT_UPDATE`, `DEAL_EXPIRY_REMINDER`), future-ready `PushNotificationProvider`, signed HMAC-SHA256 one-click unsubscribe (`/notifications/unsubscribe`, `/api/notifications/unsubscribe`), quiet-hour/opt-out enforcement, and unverified-deal suppression
- [x] Private **Admin Automation Panel** (`/admin/automation`, `/api/admin/automation`), Admin CMS editorial label controls (`product-editor-form.tsx`), `/account/privacy` granular opt-in & master unsubscribe controls, honest storefront `"Verification pending"` stale degradation, and conservative Price History tracking span UI (`/history`, `/product/[slug]`)
- [x] Phase 08 unit (`tests/unit/deal-automation.test.ts`), cron/automation route integration (`tests/integration/cron-and-automation-routes.test.ts`), live Supabase lifecycle/retry/notification DB (`tests/db/supabase-automation-and-notifications.test.ts`), Playwright E2E checks (`tests/e2e/automation-and-lifecycle.spec.ts`), and [Automation, Sync Schedule & Alerting Guide](operations/automation-sync-and-alerts.md)

## Phase 09 Exit Checklist (SEO & Editorial)

- [x] Clean canonical URLs implemented (`/men`, `/men/<dept>`, `/men/<dept>/<category>`, `/brands/[brand]`, `/deals/[bucket]`, `/product/[slug]`, `/guides`, `/guides/[slug]`) with query-free canonicalization (`src/lib/seo/metadata.ts`)
- [x] Verified-only Schema.org JSON-LD (`Organization`, `WebSite`, `BreadcrumbList`, `CollectionPage`, `Product`, `Offer`, `Article`) via `src/lib/seo/structured-data.ts` and XSS-safe `src/components/seo/json-ld.tsx` (never marks Dapper Drop as merchant for external offers; omits missing/stale availability and ratings)
- [x] Dynamic XML sitemap (`src/app/sitemap.ts` + `src/lib/seo/sitemap-builder.ts`) and `robots.txt` (`src/app/robots.ts`) excluding `/admin`, `/account`, `/search`, `/saved`, `/compare`, `/go/`, `/api/`, draft/demo/expired products, and future-scheduled guides
- [x] Editorial Buying Guides CMS (`supabase/migrations/20261218001100_editorial_cms_and_seo.sql`, `src/repositories/editorial.repository.ts`, `src/services/editorial-cms.service.ts`, `/admin/editorial`, `/guides`, `/guides/[slug]`) with scheduled publishing, author metadata, SEO fields, related product cross-links, and 6 starter guides
- [x] Phase 09 unit (`tests/unit/seo-and-editorial.test.ts`), route/API integration (`tests/integration/editorial-and-seo-routes.test.ts`), DB RLS (`tests/db/supabase-editorial-and-seo.test.ts`), Playwright SEO E2E (`tests/e2e/seo-and-editorial.spec.ts`), and [Technical SEO, Editorial CMS & Search Console Guide](operations/seo-and-editorial-guide.md)

## Phase 10 Exit Checklist (Analytics & Monetization)

- [x] Centralized typed Google Analytics 4 event utility (`src/lib/analytics/events.ts`, `tracker.ts`, `AnalyticsProvider`) covering all 12 required events (`page_view`, `view_item_list`, `select_item`, `view_item`, `search`, `add_to_wishlist`, `remove_from_wishlist`, `sign_up`, `login`, `comparison_created`, `outbound_affiliate_click`, `notification_opt_in`) with PII scrubbing, duplicate suppression, and strict Consent Mode v2 gating
- [x] UTM & channel attribution engine (`src/lib/analytics/attribution.ts`) plus extended `/go/[offerId]` click recording (`category_id`, `source_page`, `utm_*`, `acquisition_channel`, `attribution_id`, consent-aware `session_hash`), 5s redirect duplicate suppression, and non-duplicating `affid`/`affExtParam1` URL preservation
- [x] PostgreSQL migration `20261218001300_analytics_attribution_monetization.sql` adding `analytics_visit_events`, `monetization_settings`, surface-constrained `ad_slots`, sponsored banner/collection/article metadata, `affiliate_conversions` order reconciliation ledger, and `public.get_admin_phase10_analytics_report(days_back)` RPC
- [x] Expanded `/admin/analytics` dashboard (daily/returning visitors, product views, popular categories, top brands, top products, saved deals, searches, outbound clicks, real CTR%, notification engagement, marketplace/category/product/channel/campaign reporting, and reconciled conversions) plus `/admin/monetization` CMS (`/api/admin/monetization`)
- [x] Consent-gated & admin-controlled `<AdSlot>` (`src/components/monetization/ad-slot.tsx`) restricted to `HOME_INLINE`, `CATEGORY_INLINE`, and `EDITORIAL_INLINE`, `<SponsoredBadge>`, `<AffiliateDisclosureBanner>`, and dedicated `/affiliate-disclosure`, `/privacy`, `/terms`, `/cookies`, `/contact` pages
- [x] Phase 10 unit (`tests/unit/analytics-and-monetization.test.ts`), route/API integration (`tests/integration/analytics-and-monetization-routes.test.ts`), live Supabase DB/RLS (`tests/db/supabase-analytics-and-monetization.test.ts`), Playwright E2E (`tests/e2e/analytics-and-monetization.spec.ts`), and [Analytics, Attribution & Monetization Guide](operations/analytics-attribution-monetization.md)

## Phase 11 Exit Checklist (Quality, Security, Performance & Accessibility Hardening)

- [x] Hardened HTTP security headers (`Content-Security-Policy` disabling `'unsafe-eval'` in production, `Cross-Origin-Opener-Policy`, `X-Permitted-Cross-Domain-Policies`, conditional `Strict-Transport-Security`, `/admin` & `/api` `X-Robots-Tag: noindex`) and CSRF same-origin enforcement (`src/lib/auth/origin.ts`, `src/proxy.ts`)
- [x] Hardened SSRF host validation (`isDisallowedSsrfHostname`), pre-buffer upload size bounds (`/api/admin/media/upload`), extended SVG active-content filters (`<animate>`, `<set>`, external `<use href>`), bounded rate-limit buckets (`MAX_RATE_LIMIT_BUCKETS = 10_000`), and public API rate limits (`/api/analytics/visit`, `/api/catalog/views`, `/api/catalog/feedback`, `/api/catalog/search`, `/api/account/delete-request`)
- [x] Anonymous GoTrue fast-path optimization (`src/proxy.ts`, `src/lib/auth/session.ts`), accessibility heading-hierarchy fix (`FilterSidebar` `<h2>`, `CatalogBrowseView` results `<h2>`), and Radix modal `aria-describedby` cleanliness
- [x] Optional scrubbed Sentry monitoring (`src/lib/monitoring/redact.ts`, `sentry.ts`, `monitoring.service.ts`), strict log redaction (`otp`, `password`, `token`, `smtpUser`/`smtpPass`, raw `email`/`phone`, inline `Bearer` & URL credentials), and upgraded `.github/workflows/{ci,security}.yml` (`npm audit`, CodeQL, Gitleaks, Trivy image scan, E2E, Docker startup/shutdown verification)
- [x] Phase 11 hardening tests (`tests/unit/production-hardening.test.ts`, `tests/integration/production-hardening-routes.test.ts`), critical journeys A–E & Playwright accessibility suite (`tests/e2e/production-journeys.spec.ts`), and k6 load test (`tests/load/k6-baseline.js`)
- [x] Final Phase 11 reports published in [Test Report](testing/test-report.md), [Security Audit](security/security-audit.md), and [Performance Report](testing/performance-report.md) with transparent documentation of local Docker-daemon constraints before Phase 12 launch

## Phase 12 Exit Checklist (Production Deployment Preparation)

- [x] Live read-only Hostinger account audit completed (`dapperdrop.online`, `Starter Business Email`, and `Reach 100` active/trial; `0` web hosting plans and `0` VPS instances currently purchased)
- [x] Complete DNS zone backup documented in [Domain & DNS Guide](deployment/domain-dns.md) preserving all `MX`, `SPF`, `DMARC`, `DKIM a/b/c`, `autodiscover`, and `autoconfig` records
- [x] Added dependency readiness endpoint (`GET /api/health/ready`), `www.dapperdrop.online` → `https://dapperdrop.online` `308` redirect, and zero-rebuild `MAINTENANCE_MODE=true` `503` handler + `/maintenance` page (`src/lib/ops/routing.ts`, `src/proxy.ts`)
- [x] Finalized `.github/workflows/security.yml` (`trivy-action` pinned to verified `v0.36.0` commit SHA `ed142fd0673e97e23eac54620cfb913e5ce36c25`) and added protected `production` post-deployment smoke workflow (`.github/workflows/deploy.yml`)
- [x] Created optional VPS Docker + Nginx alternative configs (`infra/vps/compose.prod.yaml`, `infra/vps/nginx/dapperdrop.conf`, `infra/vps/README.md`) and Kubernetes deferral ADR ([ADR](architecture/infrastructure-decision-kubernetes.md))
- [x] Published [Production Deployment & Final Report](deployment/production-deployment.md), [Rollback Runbook](deployment/rollback.md), [Backup & Recovery](deployment/backup-recovery.md), [Maintenance Guide](deployment/maintenance.md), [Production Security Checklist](security/production-security-checklist.md), and [Incident Response](operations/incident-response.md)
- [ ] **External Launch Gate (Not Yet Done)**: Purchase Hostinger plan (`Unlimited`/`Cloud Pro` or `KVM 2`), link production Supabase/SMTP/DLT/Flipkart secrets, merge PR `develop` → `main`, verify live HTTPS & smoke checks, and **then** tag `v1.0.0`
