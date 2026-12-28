# Folder Structure

```text
.
├── .github/
│   ├── workflows/
│   │   ├── ci.yml                 # PR and develop CI pipeline (lint, format, typecheck, test, build, docker)
│   │   └── security.yml           # Dependency audit and secret hygiene scans
│   └── dependabot.yml             # Weekly npm, Docker, and Actions updates targeting develop
├── docs/
│   ├── architecture/              # Design system, discovery search architecture, overview, tech decisions, and layout
│   ├── database/                  # ERD, data dictionary, and migration/rollback guides
│   ├── deployment/                # Local development and Docker container guides
│   ├── integrations/              # Flipkart Affiliate API registration, endpoints, and mapping guide
│   ├── operations/                # Automated deal lifecycle, sync schedules, freshness rules & recovery runbook
│   ├── security/                  # Security baseline, SMTP/SMS/DLT auth architecture & threat boundaries
│   └── PROJECT-ROADMAP.md         # 12-phase engineering roadmap and completion tracking
├── public/
│   ├── brand/                     # Original SVG logo & monogram mark assets
│   └── campaigns/                 # AI-generated editorial campaign banners (separate from product photos)
├── supabase/
│   ├── functions/
│   │   ├── health-check/          # Supabase Edge Function runtime health check
│   │   └── scheduled-sync/        # Serverless cron dispatcher forwarding CRON_SECRET jobs to `/api/cron/*`
│   ├── migrations/                # Version-controlled PostgreSQL schema, RLS, FTS, automation, and storage migrations
│   ├── templates/                 # Custom transactional HTML OTP & callback templates
│   ├── config.jsonc               # Local Supabase CLI stack configuration
│   └── seed.sql                   # Deterministic local development seed script
├── src/
│   ├── app/                       # Next.js App Router pages, metadata icons, layouts, and API routes
│   │   ├── account/               # Protected 8-section Account Dashboard (profile, saved, recent, activity, notifications, preferences, security, privacy)
│   │   ├── admin/                 # RBAC-protected Admin CMS (overview, products, categories, brands, editorial, homepage, integrations, automation, analytics, monetization, audit-logs, users)
│   │   ├── affiliate-disclosure/  # Public affiliate relationship & attribution disclosure page
│   │   ├── api/                   # Health, Auth OTP/challenge/session, Account mutations, `/api/analytics/visit`, `/api/cron/*`, `/api/notifications/unsubscribe` & `/api/admin/*` endpoints
│   │   ├── auth/callback/         # Server PKCE / token_hash verification callback
│   │   ├── contact/               # Public support & India Grievance Officer contact page
│   │   ├── cookies/               # Public Cookie Inventory & interactive Consent Preferences center
│   │   ├── go/[offerId]/          # Validated click-tracking outbound affiliate redirect handler
│   │   ├── notifications/unsubscribe/ # Signed one-click email alert opt-out landing route
│   │   ├── brands/                # Brand directory & clean /brands/[brand] landing pages
│   │   ├── compare/               # Side-by-side product comparison workspace
│   │   ├── deals/                 # Clean /deals & /deals/[bucket] landing pages (under-499, under-999, 40-percent-off)
│   │   ├── guides/                # Editorial buying guides index (/guides) & article detail (/guides/[slug])
│   │   ├── history/               # Price history & drop tracker UI shell
│   │   ├── login/ & register/     # Passwordless Email OTP & Indian +91 Mobile OTP forms
│   │   ├── privacy/ & terms/      # Public Privacy Policy & Terms of Use pages
│   │   ├── men/                   # Men's hub + department routes + indexable `/men/<dept>/<category>` pages
│   │   ├── product/[slug]/        # Product detail route with zoom/360/3D gallery, specs, offers, feedback & `/go` CTA
│   │   ├── saved/                 # Saved Deals watchlist route
│   │   ├── search/                # Global search & filter route
│   │   ├── verify-otp/            # 6-digit OTP verification, resend timer & expiry feedback
│   │   ├── apple-icon.tsx         # Generated Apple touch icon
│   │   ├── favicon.ico            # Custom Dapper Drop 32x32 icon
│   │   ├── icon.svg               # Vector favicon
│   │   ├── opengraph-image.tsx    # Dynamic 1200x630 OpenGraph sharing image
│   │   ├── twitter-image.tsx      # Twitter card image
│   │   └── globals.css            # Brand tokens, Inter scale, and Tailwind v4 theme variables
│   ├── components/
│   │   ├── analytics/             # ConsentBanner & AnalyticsProvider global client wrapper
│   │   ├── common/                # BrandLogo, SearchBar, PriceDisplay, DealBadge, RatingDisplay, StockBadge, Breadcrumb, Pagination, ToastProvider, Skeletons, EmptyState, ErrorFallback
│   │   ├── monetization/          # Surface-guarded AdSlot, SponsoredBadge & AffiliateDisclosureBanner
│   │   ├── seo/                   # Safe JSON-LD script renderer component (JsonLd)
│   │   └── ui/                    # shadcn/ui + Radix primitives (Button, Card, Badge, Input, Modal, Drawer)
│   ├── config/                    # Site metadata, theme tokens, navigation taxonomy, editable homepage config, env loaders
│   ├── features/
│   │   ├── account/               # Eight-section Account Dashboard client panels and sign-out controls
│   │   ├── admin/                 # Admin CMS tables, product editor, category/brand/homepage/user managers, analytics & schemas
│   │   ├── alerts/                # Price-drop notification channel validation schemas
│   │   ├── auth/                  # Passwordless OTP forms, abuse guard, Indian +91 normalization & redirect helpers
│   │   ├── catalog/               # ProductCard, ProductGrid, FilterSidebar, SortDropdown, ProductGallery, BrandCard, CategoryTile, query utils, dev fixtures
│   │   ├── deals/                 # Deal schemas, discount math, lifecycle freshness, deal classification & price-history window analyzers
│   │   ├── home/                  # Editable homepage renderer, section header, newsletter preview
│   │   └── saved/                 # SavedDealsProvider (useSyncExternalStore) and SavedDealsClient
│   ├── hooks/                     # Reusable Client Component React hooks
│   ├── lib/
│   │   ├── analytics/             # Typed 12-event GA4 validator, Consent Mode v2 state, EventDeduplicator & UTM/affiliate attribution
│   │   ├── auth/                  # Session DAL (session.ts), cron Bearer validator, Same-Origin CSRF guard (origin.ts), cookies, RBAC, HTTP mappers
│   │   ├── db/                    # Supabase browser, SSR server, and admin clients + DB types
│   │   ├── monetization/          # AdSense surface allowlist guards & sponsored disclosure formatters
│   │   ├── monitoring/            # Shared PII/credential redactor & optional scrubbed Sentry Envelope client
│   │   ├── seo/                   # Canonical metadata, Schema.org JSON-LD builders & crawlable sitemap generator
│   │   ├── utils.ts               # shadcn cn utility re-export
│   │   └── validation/            # Shared Zod schemas (env, pagination, SSRF-safe URLs, emails, phones)
│   ├── providers/
│   │   ├── marketplace/           # MarketplaceProvider contract, FlipkartAffiliateProvider, Zod API schemas, MockDevMarketplaceProvider & registry
│   │   ├── notifications/         # Transactional email transport (NodemailerSmtpProvider) & future PushNotificationProvider interface
│   │   └── search/                # SearchProvider contract, PostgresSearchProvider (FTS), FixtureSearchProvider & registry
│   ├── repositories/              # Server-only Zod-validated DB repositories (product, category, brand, discovery, offer, automation, user, role, admin, marketplace)
│   ├── services/                  # Server-only orchestration (admin-cms, deal-automation, retry, notification-dispatch, unsubscribe-token, marketplace-sync, outbound-redirect, media-upload, offer-pricing, monitoring, rate-limit, CAPTCHA/HMAC guard, redacted logger, health)
│   ├── types/                     # Shared API response and domain contracts
│   ├── utils/                     # Typed AppError hierarchy, safe error serialization, formatters
│   └── proxy.ts                   # Next.js 16 SSR auth cookie refresh, Same-Origin CSRF guard & private-route fail-closed proxy
├── tests/
│   ├── db/                        # Live Supabase PostgreSQL RLS, constraints & storage tests
│   ├── e2e/                       # Playwright route, journey, accessibility & multi-viewport overflow suites
│   ├── integration/               # Route handler, CSRF, rate-limit & provider boundary integration tests
│   ├── load/                      # k6 staging load-test baseline script (k6-baseline.js)
│   ├── unit/                      # Unit tests for env validation, hardening, catalog query, discount math, logs, components
│   └── setup.ts                   # Vitest + Testing Library + server-only test setup
├── AGENTS.md                      # Permanent engineering rules for contributors and agents
├── compose.yaml                   # Local Docker Compose service definition
├── Dockerfile                     # Multi-stage non-root Node 24 production image
├── eslint.config.mjs              # Flat ESLint configuration
├── next.config.ts                 # Standalone output, Cache Components, and security headers
├── playwright.config.ts           # Playwright E2E configuration
├── tsconfig.json                  # Strict TypeScript compiler configuration
└── vitest.config.mts              # Vitest configuration
```
