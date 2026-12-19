# Dapper Drop — Phase 11 Security Audit

- Audit Date: `2026-12-19`
- Audited Branch: `develop`
- Baseline Reference: [Security Baseline](security-baseline.md)

## 1. Access Control, RBAC & Supabase RLS

- **Three-Tier Role Model**: `USER`, `ADMIN`, and `SUPER_ADMIN` enforced server-side via `src/lib/auth/session.ts` (`requireAuthApiContext`, `requireAdminApiContext`, `requireSuperAdminApiContext`) and `src/lib/auth/roles.ts`. Role assignment/revocation (`/api/admin/roles`) is restricted exclusively to `SUPER_ADMIN`.
- **Fail-Closed Proxy & Admin Boundary**: `src/proxy.ts` redirects unauthenticated requests targeting `/account/*` and `/admin/*` to `/login?next=...`, and every `/api/admin/*` and `/api/account/*` handler verifies session authentication independently on the server (Verified: `admin-cms.spec.ts`, `auth.spec.ts`, `production-journeys.spec.ts`).
- **PostgreSQL RLS Audit**: Across `13` versioned migrations under `supabase/migrations/`, the schema enforces `44` `ENABLE ROW LEVEL SECURITY` statements and `95` `CREATE POLICY` statements:
  - Anonymous read access is restricted to `PUBLISHED` (`is_demo = false`) catalog entities, active marketplaces, active promotional sections, published non-future-scheduled articles, and monetization disclosure settings.
  - Private user state (`saved_products`, `recently_viewed`, `search_history`, `user_preferences`, `user_notification_preferences`, `account_deletion_requests`, `dapper_drop_product_feedback`) requires `auth.uid() = user_id`.
  - Admin CMS tables, `automation_job_runs`, `failed_sync_jobs`, `operational_alerts`, `affiliate_conversions`, and admin RPCs (`get_admin_dashboard_metrics`, `get_admin_automation_summary`, `get_admin_phase10_analytics_report`) require `public.is_admin(auth.uid())` or `service_role`.
  - `analytics_visit_events` enforces `WITH CHECK (consent_granted = true)` and disallows anonymous `SELECT`.
- **Remaining Check**: Re-run `npm run test:db` once Docker Desktop (`com.docker.service`) is started on the host (last passed `8` files / `21` tests in Phase 10; `0` SQL schema changes in Phase 11).

## 2. Authentication, Session Cookies & CSRF

- **Passwordless Auth Only**: Email OTP and Indian `+91` Mobile OTP via Supabase GoTrue (`src/app/api/auth/otp/{send,verify}/route.ts`, `/api/auth/challenge`), protected by 60-second resend cooldowns, 15-minute IP/target attempt limits, single-use HMAC challenges (`AUTH_CHALLENGE_SECRET`), and optional Cloudflare Turnstile (`TURNSTILE_SECRET_KEY`).
- **Cookie Hardening (`src/lib/auth/cookies.ts`)**: `HttpOnly`, `SameSite=Lax`, root `Path=/`, and HTTPS-aware `Secure` flags on Supabase SSR cookies.
- **CSRF Defense-in-Depth (Added in Phase 11)**: `isSameOriginMutationAllowed` (`src/lib/auth/origin.ts`) blocks state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) presenting cross-origin `Origin`, `Origin: null`, `Sec-Fetch-Site: cross-site`, or mismatched `Referer` headers in `src/proxy.ts` and mutating route handlers (`/api/admin/media/upload`, `/api/account/delete-request`, `/api/analytics/visit`, `/api/catalog/views`, `/api/catalog/feedback`, `/api/auth/logout`), while exempting `CRON_SECRET`-authenticated `/api/cron/*` endpoints.

## 3. Injection, XSS, Open Redirect & HTTP Headers

- **Hardened Security Headers (`next.config.ts`, Updated in Phase 11)**:
  - `poweredByHeader: false` removes `X-Powered-By`.
  - `Content-Security-Policy` enforces `default-src 'self'`, `base-uri 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, `form-action 'self'`, explicit origin allowlists for Supabase, GA4, AdSense, Turnstile, Flipkart images, and Sentry ingest, and omits `'unsafe-eval'` in `NODE_ENV=production` builds (Verified against live `next start` headers).
  - `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Cross-Origin-Opener-Policy: same-origin`, `X-Permitted-Cross-Domain-Policies: none`, `X-Robots-Tag: noindex, nofollow` on `/admin/*` & `/api/*`, and conditional `Strict-Transport-Security` for HTTPS origins.
- **XSS Controls**: Editorial markdown is parsed into React elements without `dangerouslySetInnerHTML`. The sole `dangerouslySetInnerHTML` usage in `src/components/seo/json-ld.tsx` escapes `<` as `\u003c` before serializing JSON-LD.
- **Open Redirect Prevention**: Auth redirects normalize via `sanitizeRedirectPath()` (`/^\/(?![/\\])/`). Affiliate redirects via `GET /go/[offerId]` resolve offers exclusively from PostgreSQL and enforce `marketplaces.allowed_redirect_hosts` hostname allowlists.
- **SQL Injection**: All database operations use Supabase query builders or parameterized PostgreSQL RPCs with Zod UUID/slug/numeric input parsing (`src/lib/validation/`).

## 4. SSRF, File Uploads & API Abuse Protection

- **SSRF Hardening (`src/lib/validation/common.schema.ts`, Updated in Phase 11)**: `safeExternalUrlSchema` uses `isDisallowedSsrfHostname()` to reject loopback (`127.*`, `localhost`, `::1`), cloud metadata (`169.254.169.254`, `metadata.google.internal`), RFC1918/CGNAT private ranges, obfuscated hex/integer IPs, and credentialed URLs (`user:pass@`). `FlipkartAffiliateProvider` additionally pins upstream API fetches strictly to `https://affiliate-api.flipkart.net`.
- **Upload Validation (`src/app/api/admin/media/upload/route.ts`, `media-upload.service.ts`)**:
  - Phase 11 hardening enforces `BUCKET_UPLOAD_POLICIES` size checks prior to reading multipart file buffers into RAM.
  - Verifies binary PNG/JPEG/WebP/AVIF magic bytes and rejects active SVG payloads (`<script>`, `<foreignObject>`, `<iframe>`, `<animate>`, `<set>`, inline `on*` handlers, `javascript:`, `@import`, external `<use href>`/`xlink:href`).
- **Rate Limiting & Memory Bounds (`src/services/auth-rate-limit.service.ts`)**: Upgraded bucket store with a hard `MAX_RATE_LIMIT_BUCKETS = 10_000` ceiling and applied `enforcePublicApiRateLimit` across `/api/analytics/visit` (`60/min/IP`), `/api/catalog/views` (`90/min/IP`), `/api/catalog/feedback` (`10/15m/user+IP`), `/api/catalog/search` (`360/min/IP`), and `/api/account/delete-request` (`5/hr/user+IP`).

## 5. Secrets, Logging, Observability & Supply Chain

- **Log Redaction & Optional Sentry (`src/lib/monitoring/redact.ts`, `sentry.ts`, `monitoring.service.ts`)**:
  - Redacts secrets, OTPs, passwords, SMTP credentials (`smtpUser`/`smtpPass`), cookies, DSNs, raw `email`/`phone`/`mobile` fields (preserving explicit `maskedTarget` hints), plus inline `Bearer` tokens, query secrets, and URL credentials.
  - Optional Sentry Envelope error capture (`SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`) safely no-ops when unconfigured and scrubs sensitive fields before transmission.
- **Supply Chain & CI Security (`.github/workflows/security.yml`, `.github/dependabot.yml`)**:
  - `npm audit --audit-level=high`: **`0` high/critical vulnerabilities** observed on `2026-12-19`.
  - Configured GitHub Actions jobs for `npm audit`, **CodeQL** (`javascript-typescript`, `security-extended,security-and-quality`), **Gitleaks** secret scanning + tracked `.env`/key hygiene, and **Trivy** container vulnerability scanning (`HIGH,CRITICAL`) + non-root `nextjs` assertion.
  - Automated weekly Dependabot updates configured for `npm`, `github-actions`, and `docker` targeting `develop`.

## 6. Infrastructure & Database Security Posture (Production Checklist)

- **Supabase Managed PostgreSQL**: Production deployment requires SSL-enforced database connections (`sslmode=require`), automated daily backups + Point-in-Time Recovery (PITR) enabled in Supabase project settings, and network restrictions on direct database ports where applicable.
- **Docker Container Hardening (`Dockerfile`, `compose.yaml`)**: Multi-stage `node:24-alpine` build copying `.next/standalone` only, excludes `.env*` via `.dockerignore`, drops privileges to non-root user `nextjs` (`UID 1001`), uses `init: true` for signal handling, and defines `/api/health` Docker `HEALTHCHECK`. **Unverified locally in this session** because host `com.docker.service` is stopped.
