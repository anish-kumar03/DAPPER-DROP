# Security Baseline

Dapper Drop enforces defense-in-depth from Phase 01 onward.

## 1. Secret & Configuration Boundaries

- **Client vs. Server Separation**: Server credentials (`SUPABASE_SERVICE_ROLE_KEY`, `FLIPKART_AFFILIATE_TOKEN`, `SMTP_PASS`, `SMS_API_SECRET`, `TURNSTILE_SECRET_KEY`, `AUTH_CHALLENGE_SECRET`, `CRON_SECRET`) are strictly encapsulated behind `import "server-only"` in `src/config/env.server.ts`.
- **No Secrets in Version Control**: `.gitignore` blocks `.env` and `.env.*` (except the documented `.env.example` template). `.dockerignore` blocks all `.env*` files from container build contexts.
- **No Secrets in Logs**: `src/services/logger.service.ts` automatically masks fields matching sensitive key names (`token`, `secret`, `password`, `pass`, `otp`, `verification_code`, `challenge`, `session_id`, `api_key`, `service_role`, `authorization`, `cookie`). Auth logs record only masked emails and phone numbers (`maskEmail`, `maskPhoneE164`).

## 2. Input Validation & Error Safety

- All environment configs, API inputs, and provider query parameters are parsed through Zod schemas (`src/lib/validation/`).
- Errors extend `AppError` (`src/utils/errors.ts`) and are serialized through `toSafeErrorPayload()`, preventing internal configuration details, database errors, or stack traces from reaching responses.

## 3. HTTP Security Headers

`next.config.ts` disables `X-Powered-By` (`poweredByHeader: false`) and applies hardened security headers across all routes:

- `Content-Security-Policy` (restricting `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, and forbidding `'unsafe-eval'` in production builds)
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- `Cross-Origin-Opener-Policy: same-origin` & `X-Permitted-Cross-Domain-Policies: none`
- Conditional `Strict-Transport-Security` when serving an HTTPS canonical origin
- `X-Robots-Tag: noindex, nofollow` across `/admin/*` and `/api/*`

## 4. CI & Supply-Chain Controls

- `.github/workflows/ci.yml` restricts `GITHUB_TOKEN` to `contents: read`, runs lint/format/typecheck/unit+integration tests/build, executes Playwright Chromium E2E checks, and verifies non-root container startup, `/api/health`, and `SIGTERM` shutdown.
- `.github/workflows/security.yml` runs `npm audit --audit-level=high`, CodeQL SAST analysis (`javascript-typescript`), tracked-file `.env`/private-key checks + Gitleaks secret scanning, and Trivy container vulnerability scanning (`CRITICAL,HIGH`).
- `.github/dependabot.yml` keeps npm, Docker, and GitHub Actions dependencies patched via automated PRs targeting `develop`.
- Phase 11 audit results and CSRF/SSRF/rate-limit controls are documented in [Phase 11 Security Audit](security-audit.md).

## 5. Data Sourcing & Privacy Policy

- Marketplace data must come exclusively from authorized affiliate APIs (`src/providers/marketplace/`). Unapproved HTML scraping is strictly prohibited (`AGENTS.md`).
- Database access uses Supabase SSR sessions with PostgreSQL RLS (`supabase-server.ts`) and `src/proxy.ts` (`HttpOnly`, `SameSite=Lax`, HTTPS `Secure` cookies); privileged service-role access (`supabase-admin.ts`) is isolated to trusted server workflows such as `SUPER_ADMIN` role grants (`role.repository.ts`).
- Full passwordless Email OTP, Indian `+91` Mobile OTP, TRAI DLT, SMTP isolation, and anti-abuse controls are documented in [Authentication, SMTP & SMS Security Guide](auth-smtp-sms.md).

## 6. Admin CMS, Media Upload & Audit Controls

- **Fail-Closed `/admin/*` & `/api/admin/*` Boundaries**: Every administrative page and route verifies authenticated `ADMIN` or `SUPER_ADMIN` roles on the server (`requireAdminPageContext`, `requireAdminApiContext`) in addition to PostgreSQL RLS and RPC role assertions (`public.get_admin_dashboard_metrics()`).
- **Validated Media Uploads (`media-upload.service.ts`)**: All Storage uploads verify binary magic headers (JPEG, PNG, WebP, AVIF) or strip active scripts/event handlers from `brand-assets` SVGs, sanitize paths, enforce per-bucket size limits, and prohibit `CAMPAIGN_ART` from entering `product-uploads`.
- **Immutable Audit Trail & PII Minimization**: Administrative writes, rejected duplicates, media uploads, and role changes emit `admin_audit_logs` records with safe metadata. The `/admin/users` directory exposes only masked email/phone hints (`maskEmail`, `maskPhoneE164`) and blocks moderation against `SUPER_ADMIN` accounts by non-super-admins.

## 7. Affiliate Redirect & Feed Controls

- **Open Redirect Prevention (`/go/[offerId]`)**: Never redirects from query-string URLs. Resolves approved offers from PostgreSQL and enforces exact host/subdomain matching against `marketplaces.allowed_redirect_hosts`, blocking expired, inactive, draft, or `is_demo` mock records cleanly (`404`/`410`/`400`).
- **Affiliate Credential Isolation**: `FLIPKART_AFFILIATE_ID` and `FLIPKART_AFFILIATE_TOKEN` are sent solely in upstream HTTPS request headers from `FlipkartAffiliateProvider` and are omitted from `/api/admin/integrations`, `/admin/integrations`, client props, and error payloads.

## 8. Storefront Discovery, Feedback & Integrity Guardrails

- **Public Catalog Visibility Boundary**: `search_discovery_products`, `/product/[slug]`, `/compare`, and category pages enforce `publishing_status = 'PUBLISHED' AND is_demo = false` so unpublished drafts, archived items, and mock demo entries are never disclosed publicly.
- **Feedback & Session Protection**: `/api/catalog/feedback` `POST` enforces verified Supabase user authentication via `requireAuthApiContext()` alongside PostgreSQL RLS ownership checks (`auth.uid() = user_id`), and batch catalog endpoints validate identifier formats via Zod before database resolution.

## 9. Scheduled Jobs, Verified-Deal Alerts & Unsubscribe Security

- **Fail-Closed Cron Authorization (`src/lib/auth/cron.ts`)**: `POST /api/cron/sync`, `POST /api/cron/lifecycle`, `POST /api/cron/notifications`, and `supabase/functions/scheduled-sync/index.ts` reject all calls unless `CRON_SECRET` (`>= 32` chars) is configured and matches the supplied Bearer token using SHA-256 constant-time digest verification (`timingSafeEqual`).
- **Automation & Dead-Letter Table RLS**: `automation_job_runs`, `failed_sync_jobs`, and `operational_alerts` enforce `public.is_admin(auth.uid())` policies so anonymous visitors and regular customers cannot inspect internal job payloads, sync errors, or operational alerts.
- **Verified-Only Notification Gate & HMAC Unsubscribe**: User deal alerts never fire for `DRAFT`, `ARCHIVED`, `is_demo`, `PAUSED`, `EXPIRED`, `UNAVAILABLE`, or stale `NEEDS_VERIFICATION` offers. Unsubscribe links use signed HMAC-SHA256 tokens (`src/services/unsubscribe-token.service.ts`) verified via `timingSafeEqual` before mutating notification preferences cleanly.

## 10. Crawler Boundaries & Editorial Security

- **Crawler & Indexing Isolation**: `src/app/robots.ts` disallows `/admin`, `/admin/`, `/account`, `/account/`, `/login`, `/register`, `/verify-otp`, `/auth/`, `/api/`, `/go/`, `/saved`, `/compare`, `/search`, `/notifications`, `/history` from automated crawling, and sensitive/non-canonical interactive routes enforce `robots: { index: false, follow: false }` or `{ index: false, follow: true }`.
- **Safe Structured Data & Editorial Rendering**: JSON-LD payloads rendered via `src/components/seo/json-ld.tsx` escape `<` to `\u003c` inside `<script type="application/ld+json">` to prevent script-tag breakout XSS. Editorial guide bodies (`body_markdown`) are parsed into typed React blocks via `parseGuideMarkdownSections` without `dangerouslySetInnerHTML`, and cover URLs are validated to allow only local storage paths or `https://` URLs.
- **Scheduled Publication Enforcement**: Migration `20261218001100_editorial_cms_and_seo.sql` tightens public `articles` and `article_related_products` RLS policies so unpublished drafts and future-scheduled guides (`scheduled_for > NOW()`) remain inaccessible to anonymous callers and excluded from `/guides` and `/sitemap.xml`.

## 11. Consent-Gated Analytics, Attribution & Ad Safety

- **Consent-First Telemetry (`src/lib/analytics/consent.ts`, `tracker.ts`)**: Optional GA4 (`gtag.js`), advertising tags, and `/api/analytics/visit` collection default to `denied` and remain unloaded until the user grants consent. PostgreSQL RLS enforces `WITH CHECK (consent_granted = true)` on `analytics_visit_events`, and `/go/[offerId]` omits anonymous `session_hash` values whenever analytics consent is absent.
- **PII Stripping**: `buildValidatedAnalyticsEvent` recursively drops email, phone, OTP, password, IP, and secret fields before dispatching events to Google Analytics 4.
- **Surface-Restricted AdSense Guardrails (`src/lib/monetization/adsense-policy.ts`)**: PostgreSQL `ad_slots` constraints and client `isAdAllowedOnPathname` checks restrict AdSense placements strictly to approved `HOME_INLINE`, `CATEGORY_INLINE`, and `EDITORIAL_INLINE` surfaces and never allow ad rendering on `/admin/*`, `/account/*`, auth routes, redirects, or modals.
- **Conversion Reconciliation RLS**: `affiliate_conversions` and `get_admin_phase10_analytics_report()` are restricted strictly to `ADMIN` / `SUPER_ADMIN` / `service_role`.
