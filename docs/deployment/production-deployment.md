# Production Deployment & Final Production Readiness Report

- Production Domain: `https://dapperdrop.online`
- Canonical Host Redirect: `https://www.dapperdrop.online` → `https://dapperdrop.online` (`HTTP 308`)
- Git Integration Branch: `develop` → Production Branch: `main` (PR-gated)
- Audit Timestamp: `2026-12-20`

> [!IMPORTANT]
> **Live Deployment Status — Not Yet Deployed (`v1.0.0` Not Tagged):** Live read-only inspection of the connected Hostinger account confirmed that **`dapperdrop.online`**, **Starter Business Email** (`in_trial`), and **Reach 100** (`in_trial`) are active, while **zero** Web/Cloud Hosting plans, **zero** Agency Hosting websites, and **zero** VPS instances are currently purchased. Per release policy, `develop` has **not** been merged to `main` and release tag `v1.0.0` has **not** been created yet.

---

## 1. Environment Strategy

| Environment    | Purpose                                     | Branch / Host                    | Supabase Project                       | Credentials                                        |
| -------------- | ------------------------------------------- | -------------------------------- | -------------------------------------- | -------------------------------------------------- |
| **LOCAL**      | Active development & unit/DB testing        | Local machine (`localhost:3000`) | Local Supabase CLI (`127.0.0.1:54321`) | Ignored `.env.local` only                          |
| **STAGING**    | Pre-release QA, k6 load tests & OTP smoke   | Preview host / staging Node app  | Separate Supabase staging project      | Hosting env manager / GitHub `staging` environment |
| **PRODUCTION** | Live traffic at `https://dapperdrop.online` | Hostinger `main`-only deployment | Dedicated Supabase production project  | Hostinger env manager (never `.env` in Git)        |

Never reuse production Supabase keys, `CRON_SECRET`, `SMTP_PASS`, or Flipkart Affiliate tokens in local or staging environments.

---

## 2. Hostinger Account & Plan Compatibility Audit

Observed via read-only Hostinger MCP queries on `2026-12-20`:

| Resource                                    | Observed Status | Details                                                                                                                                                                    |
| ------------------------------------------- | --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.ONLINE Domain` (`dapperdrop.online`)      | **Active**      | Registered `2026-12-17`, expires `2027-12-17`, nameservers `aurora.dns-parking.com` / `nebula.dns-parking.com`, DNS privacy & registrar lock enabled, owner email verified |
| `Starter Business Email`                    | **In Trial**    | Next billing `2027-01-16T06:50:53Z` (preserve all MX/SPF/DKIM/DMARC records!)                                                                                              |
| `Reach 100`                                 | **In Trial**    | Next billing `2027-12-17T07:03:59Z`                                                                                                                                        |
| Web / Cloud Hosting Orders                  | **None (`0`)**  | No managed Node.js Web App plan purchased yet                                                                                                                              |
| Agency Hosting Orders                       | **None (`0`)**  | No Agency plan purchased yet                                                                                                                                               |
| VPS Instances (`vps_virtual-machines_list`) | **None (`0`)**  | No KVM VPS currently provisioned                                                                                                                                           |

### Recommended Hosting Plan Comparison (INR Catalog)

- **Default (Recommended): Managed Node.js Web App**
  - Choose **Unlimited Web Hosting** (`hostingerin-hosting-unlimited` — NPROC `120`, Entry Processes `60`) or **Cloud Pro** (`hostingerin-hosting-cloudeconomy` — NPROC `200`, Entry Processes `100`).
  - Avoid **Single** (NPROC `40`) and **Premium** (NPROC `80`) for production Next.js, because Next.js itself spawns ~10–11 threads under load.
  - **Runtime & Build Settings** (configured in Hostinger hPanel):
    - Framework: `Next.js` (auto-detected)
    - Node.js Version: `24.x` (supported: `18`, `20`, `22`, `24`)
    - Package Manager: `npm`
    - Build Command: `npm run build`
    - Start Command: `npm start` (do **not** hardcode `PORT` — Hostinger assigns it dynamically)
    - Git Branch: **`main` only** (connected via Hostinger native GitHub App integration)
    - Request Timeout Limit: `120s`; no inbound WebSockets; no permanent background workers (scheduled sync runs via Supabase Cron + Edge Function `supabase/functions/scheduled-sync/index.ts`).
- **Optional Alternative: Hostinger KVM VPS + Docker**
  - Choose **KVM 2** (`hostingerin-vps-kvm2` — 2 vCPU, 8 GB RAM, 100 GB NVMe) or **KVM 1** (`hostingerin-vps-kvm1` — 1 vCPU, 4 GB RAM, 50 GB NVMe) only if full Docker/Nginx/firewall control is desired.
  - Production Compose and Nginx configs live in [infra/vps/compose.prod.yaml](../../infra/vps/compose.prod.yaml) and [infra/vps/nginx/dapperdrop.conf](../../infra/vps/nginx/dapperdrop.conf). Never attempt Docker deployment on a managed Node.js Web App plan.

---

## 3. GitHub Branch Protection & CI/CD Workflows

1. **Branch Policy**:
   - `develop`: Active integration branch.
   - `main`: Protected production branch (`Require pull request before merging`, `Require status checks to pass` for `ci.yml` & `security.yml`, disallow force pushes & deletions).
   - Configure a protected GitHub Environment named **`production`** with required reviewers before running post-deployment verification.
2. **Workflows**:
   - [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml): Lint, Prettier check, TypeScript typecheck, Vitest unit/integration tests, Next.js production build, Playwright Chromium E2E, and Docker non-root startup/healthcheck/SIGTERM verification.
   - [`.github/workflows/security.yml`](../../.github/workflows/security.yml): `npm audit --audit-level=high`, CodeQL SAST (`javascript-typescript`), tracked `.env`/key check + Gitleaks scan, and Trivy container vulnerability scan (`CRITICAL,HIGH`) pinned to `aquasecurity/trivy-action@ed142fd0673e97e23eac54620cfb913e5ce36c25 # v0.36.0`.
   - [`.github/workflows/deploy.yml`](../../.github/workflows/deploy.yml): Post-deployment smoke, TLS, header, redirect, SEO, and fail-closed `/admin` verification executed inside `environment: production` **after** Hostinger's native GitHub deployment finishes.

---

## 4. Production Environment Variables (Set in Hostinger hPanel Only)

Populate all keys listed in [`.env.example`](../../.env.example) directly in the Hostinger Environment Variables dashboard (never commit `.env.production`):

- **Public (`NEXT_PUBLIC_*`)**: `NEXT_PUBLIC_SITE_URL=https://dapperdrop.online`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_GA4_MEASUREMENT_ID`, `NEXT_PUBLIC_ADSENSE_CLIENT_ID` (only after approval), `NEXT_PUBLIC_GOOGLE_ADS_ID`, `NEXT_PUBLIC_META_PIXEL_ID`, `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `NEXT_PUBLIC_SENTRY_DSN`.
- **Server-Only**: `SUPABASE_SERVICE_ROLE_KEY`, `FLIPKART_AFFILIATE_ID`, `FLIPKART_AFFILIATE_TOKEN`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM_EMAIL`, `SMTP_FROM_NAME`, `SMS_PROVIDER`, `SMS_API_KEY`, `SMS_API_SECRET`, `SMS_SENDER_ID`, `CRON_SECRET` (`>= 32` chars), `TURNSTILE_SECRET_KEY`, `AUTH_CHALLENGE_SECRET`, `SENTRY_DSN`, `SENTRY_ENVIRONMENT=production`, `SENTRY_TRACES_SAMPLE_RATE=0.1`, `MAINTENANCE_MODE=false`.

> **Build-time note:** Next.js inlines `NEXT_PUBLIC_*` variables during `npm run build`. Trigger a fresh rebuild on Hostinger whenever changing any `NEXT_PUBLIC_*` variable.

---

## 5. Supabase Production Rollout

1. Create a dedicated **Supabase Production** project (prefer Mumbai `ap-south-1` for lowest India latency).
2. Enable SSL enforcement, automated daily backups, and Point-in-Time Recovery (PITR) before go-live.
3. Apply all `13` versioned migrations in order via Supabase CLI (`supabase link --project-ref <prod-ref>` → `supabase db push`). **Do not run `supabase/seed.sql` demo fixtures into production.**
4. Verify all `44` RLS-enabled tables, `95` policies, `65` indexes, and `5` Storage buckets (`product-uploads`, `brand-assets`, `promotional-banners`, `editorial-media`, `category-artwork`).
5. Configure **Auth URLs**:
   - Site URL: `https://dapperdrop.online`
   - Redirect URLs: `https://dapperdrop.online/auth/callback`, `https://dapperdrop.online/verify-otp`
6. Configure **Custom Transactional SMTP** (dedicated transactional provider recommended over bulk use of the starter mailbox), **OTP expiry**, and **SMS provider** (after TRAI DLT entity/sender/template approval for Indian `+91` delivery).
7. Deploy Edge Functions (`supabase functions deploy scheduled-sync` and `health-check`), set Edge Function secrets (`CRON_SECRET`, `APP_SITE_URL=https://dapperdrop.online`), and schedule cron triggers.

---

## 6. Monitoring Endpoints

- **Liveness**: `GET /api/health` — fast process check returning boolean integration capability flags (`status: "ok"`). Used by Docker `HEALTHCHECK` and basic uptime probes.
- **Readiness**: `GET /api/health/ready` — executes a bounded 3s read-only PostgreSQL connectivity probe (`marketplaces LIMIT 1`), returning `200` (`ready`) or `503` (`not_configured` / `degraded`) with `dbLatencyMs` and zero leaked error text.
- **Uptime & Error Monitoring**: Configure external uptime monitoring (e.g., Better Stack / UptimeRobot) on `https://dapperdrop.online/` and `https://dapperdrop.online/api/health/ready` (1-min interval, email/Slack alerts) and set `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` for scrubbed error tracking.

---

## 7. Release Management & `v1.0.0` Tagging Gate

1. Purchase & provision Hostinger plan (`Unlimited` / `Cloud Pro` or `KVM 2`).
2. Complete Supabase Production setup & migrate schema cleanly (without demo seed data).
3. Update **only** the apex `A` record (`@`) while preserving all mail records per [Domain & DNS Guide](domain-dns.md).
4. Set all production env vars in Hostinger and enable managed SSL + HTTPS redirect.
5. Open PR `develop` → `main`, confirm `ci.yml` + `security.yml` pass, review & merge.
6. Verify Hostinger builds and deploys `main`.
7. Execute `.github/workflows/deploy.yml` (`target_url: https://dapperdrop.online`) and complete manual pre-launch checks (homepage, categories, search, product detail, `/go/[offerId]`, saved deals, Email OTP, `+91` SMS OTP, Admin CRUD, sync, SEO/sitemap/robots, GA4 consent, legal/contact pages).
8. Verify DR rollback drill ([Rollback Guide](rollback.md)) and backup restore checklist ([Backup & Recovery](backup-recovery.md)).
9. **Only after steps 1–8 succeed**, create annotated tag:
   ```bash
   git checkout main && git pull origin main
   git tag -a v1.0.0 -m "release(v1.0.0): initial verified production launch of Dapper Drop"
   git push origin v1.0.0
   ```

---

## 8. Final Production Report (As of `2026-12-20`)

| Dimension               | Current Status                              | Notes                                                                                                                                    |
| ----------------------- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Deployment Status       | **Blocked — Pending Hosting Purchase**      | Hostinger account has `0` hosting plans and `0` VPS instances                                                                            |
| Hosting Configuration   | **Ready (Docs + CI + Optional VPS)**        | Managed Node.js `24.x` default; Docker/Nginx VPS configs under `infra/vps/`                                                              |
| Domain Status           | **Active (`dapperdrop.online`)**            | DNS zone exported; `@` `A` currently points to parking IP `2.57.91.91`; email DNS intact                                                 |
| SSL / HSTS Status       | **Pending Live Host**                       | App emits conditional HSTS for HTTPS origins; Hostinger managed SSL activates after plan connection                                      |
| Git Branch & Tag        | **`develop` prepared; `v1.0.0` NOT tagged** | Pending hosting, live deployment, and post-deploy smoke pass                                                                             |
| Database Status         | **Local Schema Complete (13 migrations)**   | Production Supabase project not yet linked/migrated; local `com.docker.service` stopped on host                                          |
| Authentication Status   | **Code Complete**                           | Email OTP & `+91` SMS OTP implemented; prod SMTP & TRAI DLT registration required before live OTP                                        |
| Marketplace Integration | **Code Complete**                           | `FlipkartAffiliateProvider` + `/go/[offerId]` ready; live Flipkart Affiliate ID/Token required                                           |
| Monitoring Status       | **Endpoints & Hooks Ready**                 | `/api/health`, `/api/health/ready`, redacted logger & optional Sentry hooks live; external Sentry/uptime accounts to connect post-launch |
| Remaining Limitations   | Listed above                                | Hostinger plan purchase, prod Supabase/SMTP/DLT/Flipkart keys, live Docker/Trivy/`k6` staging runs, and authenticated staging E2E        |
