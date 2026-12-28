# Production Security Checklist

Verify every item below **before** merging `develop` → `main` and tagging `v1.0.0`.

## Hosting, Domain & Transport

- [ ] Dedicated Hostinger plan purchased (`Unlimited`/`Cloud Pro` managed Node.js `24.x` or `KVM 2` VPS) and linked exclusively to GitHub `main`
- [ ] DNS snapshot saved; all `MX`, `SPF`, `DMARC`, `DKIM a/b/c`, `autodiscover`, and `autoconfig` records for `@dapperdrop.online` preserved verbatim
- [ ] Managed SSL (or Certbot TLS 1.2/1.3) active; HTTP → HTTPS redirect active; `www.dapperdrop.online` redirects to `https://dapperdrop.online`
- [ ] Production headers confirmed live (`Content-Security-Policy` without `'unsafe-eval'`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy: same-origin`, no `X-Powered-By`)
- [ ] If VPS Docker path is used: `ufw` allows only `22/tcp` (SSH key-only, root login disabled), `80/tcp`, and `443/tcp`; app port `3000` bound solely to `127.0.0.1`; non-root user `nextjs` (`UID 1001`) active

## Secrets, Auth & Access Control

- [ ] Production `.env` keys stored strictly in Hostinger env manager (or `/etc/dapperdrop/.env.production` `chmod 600` on VPS); zero `.env` files committed in Git
- [ ] Separate Supabase production project provisioned (never sharing local/staging keys)
- [ ] `CRON_SECRET` (`>= 32` random chars) and `AUTH_CHALLENGE_SECRET` freshly generated for production
- [ ] Cloudflare Turnstile keys (`NEXT_PUBLIC_TURNSTILE_SITE_KEY` & `TURNSTILE_SECRET_KEY`) configured for OTP abuse protection
- [ ] GitHub `main` branch protection enabled (PR review + `ci.yml` + `security.yml` required; no force pushes) and `production` GitHub environment protected
- [ ] Custom transactional SMTP provider authenticated (SPF/DKIM/DMARC merged cleanly without overwriting Hostinger mailbox SPF)
- [ ] TRAI DLT entity/sender/template approved before enabling Indian `+91` SMS OTP in production

## Database, Uploads & Application Controls

- [ ] All `13` migrations applied via `supabase db push` without demo `seed.sql` records
- [ ] Daily Supabase backups (+ PITR where available) enabled and one staging restore drill executed
- [ ] `44` RLS tables & `95` policies verified via `npm run test:db` against staging
- [ ] `SUPER_ADMIN` role assigned only to authorized owner account(s); zero test accounts remain
- [ ] `FLIPKART_AFFILIATE_ID` and `FLIPKART_AFFILIATE_TOKEN` configured server-side only; `/go/[offerId]` redirects verified against approved hostnames
- [ ] Development demo fixtures removed/absent from public production catalog

## Observability, CI & Supply Chain

- [ ] `.github/workflows/security.yml` passing (`npm audit --audit-level=high`, CodeQL, Gitleaks, Trivy container scan pinned to `v0.36.0` commit SHA)
- [ ] Uptime monitors active on `https://dapperdrop.online/` and `https://dapperdrop.online/api/health/ready`
- [ ] Optional `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` configured with PII/token redaction verified
- [ ] Legal/trust pages live (`/affiliate-disclosure`, `/privacy`, `/terms`, `/cookies`, `/contact`) and Google Search Console sitemap submitted
