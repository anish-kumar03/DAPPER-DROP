# Dapper Drop — Final Pre-Production Audit

- **Domain**: `https://dapperdrop.online`
- **Repository**: `https://github.com/anish-kumar03/DAPPER-DROP`
- **Audited Base Commit**: `4ab3c49` (`develop`, `15` commits ahead of `origin/main` at `dc7a5b1`)
- **Release Tag Status**: **None** (`v1.0.0` intentionally NOT tagged until live deployment & smoke verification succeed)
- **Audit Date**: `2026-12-21`
- **Overall Verdict**: **CODEBASE READY — GO-LIVE BLOCKED ON EXTERNAL INFRASTRUCTURE & CREDENTIALS**

---

## 1. Git Repository, Branches & Phase History Review

- **Working Tree**: Clean before audit edits (`0` untracked/uncommitted files).
- **Branches**:
  - `main` (`origin/main`): `dc7a5b1` (`Delete README.md`) — untouched production branch.
  - `develop` (`origin/develop`): `4ab3c49` (`0` commits behind `origin/main`, `15` commits ahead of `origin/main`).
- **All 12 Phase Commits Verified on `develop`**:
  1. `e4e8a13` — `feat(phase-01): initialize project foundation`
  2. `4002808` — `feat(phase-02): implement brand and UI system` (`5f8d4fd` Vitest cleanup fix)
  3. `a5c7169` — `feat(phase-03): implement database architecture` (`9d10846` Edge Function strict TS fix)
  4. `43da781` — `feat(phase-04): implement authentication` (`56db9db` `supabase/config.jsonc` update)
  5. `4659891` — `feat(phase-05): build admin CMS`
  6. `d32bcfb` — `feat(phase-06): integrate marketplace provider`
  7. `1489f84` — `feat(phase-07): build product discovery engine`
  8. `5f00500` — `feat(phase-08): automate deals and stock monitoring`
  9. `7c809c5` — `feat(phase-09): implement SEO and editorial system`
  10. `75247d6` — `feat(phase-10): implement analytics and monetization`
  11. `0fee33c` — `test(phase-11): harden production quality`
  12. `4ab3c49` — `chore(phase-12): configure production deployment`
- **Tracked Secret Hygiene**: `0` tracked `.env` or private-key files (`.env.example` only). `git grep` secret pattern scan across tracked source returned `0` hardcoded secrets.

---

## 2. Verification Command Results

| Command                                       | Result                 | Details                                                                                                                                      |
| --------------------------------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm ci`                                      | **Passed** (`exit 0`)  | `699` packages added, `700` audited, **`0` vulnerabilities** (3 ESLint peer-dep warnings noted under `LOW`)                                  |
| `npm run lint`                                | **Passed** (`exit 0`)  | Clean ESLint check (post-fix verified)                                                                                                       |
| `npm run typecheck`                           | **Passed** (`exit 0`)  | `next typegen`, `tsc --noEmit`, `supabase/functions/tsconfig.json` (post-fix verified)                                                       |
| `npm test`                                    | **Passed** (`exit 0`)  | `26` test files, **`133` tests passed** (post-fix verified, includes 2 new regression assertions)                                            |
| `npm run build`                               | **Passed** (`exit 0`)  | `Next.js 16.5.3` Turbopack standalone build (`150/150` static/PPR routes + dynamic API routes, post-fix verified)                            |
| `PORT=3100 npm run test:e2e`                  | **Passed** (`exit 0`)  | `9` Chromium spec files, **`58` tests passed** in `2.1m` (post-fix verified)                                                                 |
| `npm run format:check`                        | **Passed** (`exit 0`)  | Prettier verified after fixes                                                                                                                |
| `docker build -t dapper-drop:preprod-audit .` | **Blocked** (`exit 1`) | `failed to connect to the docker API at npipe:////./pipe/dockerDesktopLinuxEngine` — Windows `com.docker.service` offline after host restart |
| `npm run test:db`                             | **Not Re-Run**         | Blocked by offline Docker daemon locally (last passed `8` files / `21` tests in Phase 10; `0` SQL schema changes since Phase 10)             |

---

## 3. Audit Findings & Severity Classification

### CRITICAL Findings

None identified in repository source code, RLS policies, route authorization, or secret tracking.

### HIGH Findings (All Fixed in This Audit)

| ID     | Area                                      | Finding                                                                                                                                                                                                                                                       | Fix Applied & Verified                                                                                                                                                                                                                                                                                                                                                                |
| ------ | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `H-01` | Demo Data Guard (`AGENTS.md` Rule 11)     | `resolveSearchProvider()`, `discovery.service.ts`, and `sitemap.ts` fell back to `DEMO_FIXTURE_PRODUCTS` / `DEMO_FIXTURE_BRANDS` whenever Supabase env vars were absent — even if deployed with `NODE_ENV=production` on `https://dapperdrop.online`.         | Added `isDemoFixtureFallbackAllowed()` in `src/lib/ops/routing.ts` (returns `false` when `NODE_ENV === "production"` and `NEXT_PUBLIC_SITE_URL` starts with `https://dapperdrop.online`). Wired empty honest responses across `src/providers/search/registry.ts`, `src/services/discovery.service.ts`, and `src/app/sitemap.ts`. Verified via `tests/unit/phase12-readiness.test.ts`. |
| `H-02` | Fake Brand Filter Leak                    | `FilterSidebar` (`src/features/catalog/components/filter-sidebar.tsx`) fell back to `DEMO_FIXTURE_BRANDS` (`Northloom Atelier`, `Harbor Knit`, etc.) whenever `facets.brands` was empty — even in live PostgreSQL `dataMode === "database"`.                  | Passed `dataMode={searchResponse.dataMode}` from `CatalogBrowseView` into `DesktopFilterSidebar` / `MobileFilterTrigger` and restricted `DEMO_FIXTURE_BRANDS` fallback strictly to `dataMode === "fixture"` (`[]` in live DB mode).                                                                                                                                                   |
| `H-03` | Misleading Production Footer / Page Copy  | Global `SiteFooter` unconditionally rendered `siteConfig.fixtureBannerNotice`: `"Development UI Preview... Live verified marketplace feeds activate in Phase 03."`, and `/saved` displayed `"persist locally in your browser during Phase 02."`               | Updated `src/config/site.ts` (`phase` + production affiliate transparency notice) and `src/app/saved/page.tsx` (accurate guest persistence + account sync description).                                                                                                                                                                                                               |
| `H-04` | Error Handling (`AGENTS.md` Rules 6 & 10) | `POST /api/notifications/unsubscribe` called raw `await request.json()` + `tokenBodySchema.parse(json)`, returning HTTP `500 INTERNAL_ERROR` (and triggering monitoring noise) on malformed JSON or invalid token payloads instead of `400 VALIDATION_ERROR`. | Replaced with `readJsonBody(request)` + `parseWithSchema(...)`. Verified `400` responses via `tests/integration/phase12-routes.test.ts`.                                                                                                                                                                                                                                              |

### MEDIUM Findings (Documented — Launch / Manual Actions)

| ID     | Area                         | Finding                                                                                                                                                                                                                                                            | Resolution Path                                                                                                                                                 |
| ------ | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `M-01` | Hosting Plan                 | Connected Hostinger account (`2026-12-20` audit) has **`0` Web/Cloud Hosting plans**, **`0` Agency websites**, and **`0` VPS instances**. Only `dapperdrop.online`, `Starter Business Email` (`in_trial`), `Reach 100` (`in_trial`), and `anishofficial.in` exist. | Purchase Hostinger **Unlimited** / **Cloud Pro** (managed Node.js `24.x`, default) or **KVM 2** VPS before deploying `main`.                                    |
| `M-02` | External Credentials         | None of the production external integrations have been exercised against live production credentials yet (Supabase prod, Flipkart Affiliate API, SMTP, TRAI DLT `+91` SMS, Turnstile, GA4, AdSense, Sentry).                                                       | Provision secrets in Hostinger env manager & Supabase project settings, then run live smoke verification before tagging `v1.0.0`.                               |
| `M-03` | GitHub Environment Warning   | `.github/workflows/deploy.yml` references `environment: production`, which is not yet created in GitHub repository settings (causes VS Code Actions schema warning).                                                                                               | Create protected environment `production` in GitHub Settings → Environments with required reviewers & `main` restriction.                                       |
| `M-04` | Branch Divergence            | `origin/main` is `15` commits behind `origin/develop` (`dc7a5b1` vs `4ab3c49`).                                                                                                                                                                                    | Intentional until hosting & production env vars exist; merge via PR after CI passes.                                                                            |
| `M-05` | Build-Time Static Params     | `src/app/brands/[brand]/page.tsx` `generateStaticParams()` emits `DEMO_FIXTURE_BRANDS` slugs at build time; `editorial-cms.service.ts` falls back to `STARTER_EDITORIAL_GUIDES` when unconfigured.                                                                 | In live DB mode, catalog/brand/guide reads query PostgreSQL; seed/publish real brands & guides in production DB and update static params if needed post-launch. |
| `M-06` | Local Container Verification | Windows `com.docker.service` is stopped after host restart, preventing local `docker build .`, `npm run test:db`, Trivy scan, and `grafana/k6` execution.                                                                                                          | Start Docker Desktop (elevated) or confirm GitHub Actions `ci.yml` + `security.yml` Docker/Trivy jobs pass cleanly on `develop`.                                |

### LOW Findings

| ID     | Area                | Finding                                                                                                                                                                                                           | Note                                                                                                         |
| ------ | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `L-01` | npm Peer Warnings   | `npm ci` emits `ERESOLVE overriding peer dependency` warnings for `eslint-plugin-import@2.32.0`, `eslint-plugin-jsx-a11y@6.10.2`, and `eslint-plugin-react@7.37.5` (peer `eslint <= 9`) against `eslint@10.17.0`. | Non-blocking (`npm run lint` passes); monitor `eslint-config-next` upgrade for ESLint 10 peer range support. |
| `L-02` | Statement Coverage  | `@vitest/coverage-v8` is not installed in `package.json`, so exact line/branch coverage percentage is not automatically reported.                                                                                 | Optional future devDependency improvement.                                                                   |
| `L-03` | Mailbox Aliases     | `/contact` and SMTP config reference `support@dapperdrop.online`, `grievance@dapperdrop.online`, and `no-reply@dapperdrop.online`.                                                                                | Ensure aliases/mailboxes exist in Hostinger Mail before launch.                                              |
| `L-04` | Admin UI Input Hint | `src/features/admin/components/brands-manager.tsx:299` uses `placeholder="https://example.com"`.                                                                                                                  | Pure HTML input hint; harmless.                                                                              |

---

## 4. Deep Audit Matrix (Items 1–15)

- **Build Status**: **PASS** (`next build` standalone Turbopack, `150` prerendered/PPR paths + dynamic/API routes; `docker build .` blocked locally only by stopped Docker daemon).
- **Test Status**: **PASS** (`npm test`: `26` files / `133` tests; `PORT=3100 npm run test:e2e`: `9` spec files / `58` Chromium tests).
- **Security Status**:
  - `npm audit`: **`0` vulnerabilities** (`700` packages audited).
  - Hardcoded secrets / tracked `.env`: **`0` found**.
  - Route auth: All `16` `/api/admin/*` handlers enforce `requireAdminApiContext()` / `requireSuperAdminApiContext()`; all `5` `/api/account/*` handlers enforce `requireAuthApiContext()`; all `3` `/api/cron/*` handlers enforce constant-time `CRON_SECRET` Bearer verification; all `14` `/admin/*` pages enforce `requireAdminPageContext()` alongside `admin/layout.tsx` and `proxy.ts`.
  - Supabase RLS: **`44 / 44` public tables have `ENABLE ROW LEVEL SECURITY`** (`95` policies, `65` indexes across `13` migrations). All `createSupabaseAdminClient()` usages are confined to trusted server-only paths.
  - Affiliate Redirects (`/go/[offerId]`): Database-backed lookup, marketplace host allowlist validation, HTML-escaped fallback page, `no-store` + `noindex`, non-duplicating tracking params, consent-gated session hash.
  - HTTP Headers, CSRF & SSRF: CSP (no `'unsafe-eval'` in prod), `DENY`, `nosniff`, `COOP: same-origin`, conditional HSTS, `SameSite=Lax` `HttpOnly` cookies, `isSameOriginMutationAllowed()`, `isDisallowedSsrfHostname()`.
  - CI Workflows: `ci.yml` (lint, format, typecheck, test, build, E2E, Docker runtime verify), `security.yml` (`npm audit`, CodeQL, Gitleaks, Trivy pinned to `ed142fd0673e97e23eac54620cfb913e5ce36c25 # v0.36.0`), `deploy.yml` (post-deploy smoke check inside `environment: production`).
- **Integration Status (Real Credentials NOT Yet Tested)**:
  - **Supabase Production**: Schema/RLS/code complete — **not connected/tested against prod credentials**.
  - **Flipkart Affiliate API**: Adapter/schemas/sync complete — **not tested against live `FLIPKART_AFFILIATE_ID`/`TOKEN`**.
  - **Transactional SMTP (`NodemailerSmtpProvider`)**: Code complete — **not tested against live prod SMTP**.
  - **Indian `+91` SMS OTP / TRAI DLT**: Code complete — **DLT registration & live provider credentials pending**.
  - **GA4 / AdSense / Google Ads / Meta Pixel / Turnstile / Sentry**: Consent-gated hooks ready — **live IDs/approvals pending**.
  - **Hostinger Web App / VPS**: **No plan purchased yet**; DNS mail records exported & preserved untouched.

---

## 5. Deployment Blockers & Remaining Manual Configuration

1. Purchase Hostinger **Unlimited Web Hosting** / **Cloud Pro** (managed Node.js `24.x`) or **KVM 2 VPS**.
2. Create dedicated **Supabase Production** project (enable SSL, daily backups / PITR, push `13` migrations without `seed.sql`, configure Auth URLs & Storage buckets, deploy Edge Functions `scheduled-sync` and `health-check`).
3. Create protected GitHub **`production`** environment and branch protection on **`main`** requiring passing `ci.yml` and `security.yml`.
4. Provision real production secrets in Hostinger Environment Variables (`SUPABASE_*`, `FLIPKART_AFFILIATE_*`, `SMTP_*`, `SMS_*`, `CRON_SECRET`, `AUTH_CHALLENGE_SECRET`, `TURNSTILE_*`, `NEXT_PUBLIC_GA4_MEASUREMENT_ID`, optional `SENTRY_DSN`).
5. Ensure `support@dapperdrop.online`, `grievance@dapperdrop.online`, and `no-reply@dapperdrop.online` work on Hostinger Mail, update **only** the apex `@` `A` record (`2.57.91.91`) while keeping all 8 mail DNS records intact, enable managed SSL + Force HTTPS.
6. Confirm GitHub Actions `ci.yml` + `security.yml` green on `develop`, merge PR `develop` → `main`, run `.github/workflows/deploy.yml`, test live Email/`+91` OTP, Admin CRUD, Flipkart sync, `/go/[offerId]`, and then create tag **`v1.0.0`**.
