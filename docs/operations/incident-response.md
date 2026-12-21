# Incident Response Runbook

## 1. Severity Classification

| Severity             | Criteria                                                                                               | Target Initial Response |
| -------------------- | ------------------------------------------------------------------------------------------------------ | ----------------------- |
| **SEV-1 (Critical)** | Site down (`5xx`), DB unreachable, active security breach, secret leak, broken auth/redirect hijacking | `< 15 min`              |
| **SEV-2 (High)**     | Elevated errors (`> 2%`), OTP delivery outage, Flipkart sync failing repeatedly, broken admin CMS      | `< 1 hour`              |
| **SEV-3 (Medium)**   | Stale offers failing freshness check, single-category rendering bug, analytics consent/event drop      | `< 1 business day`      |
| **SEV-4 (Low)**      | Minor visual/copy flaw, non-blocking dependency advisory                                               | Next scheduled release  |

## 2. Detection Sources

- Uptime probes on `https://dapperdrop.online/` and `https://dapperdrop.online/api/health/ready`
- Scrubbed error reports in Sentry (when `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` are configured)
- Structured JSON logs from Node.js / Docker (`logger.service.ts`)
- Admin Automation Panel (`/admin/automation`) dead-letter queue and `operational_alerts`
- GitHub Actions `security.yml` weekly scheduled scan alerts (`npm audit`, CodeQL, Gitleaks, Trivy)

## 3. Standard Triage Playbooks

### Outage / Failing `/api/health/ready`

1. Check `curl -i https://dapperdrop.online/api/health` and `/api/health/ready`.
2. If `status: "degraded"` / `database: "unreachable"`, inspect Supabase status page, connection limits, and recent migrations.
3. If caused by a recent deployment, execute [Rollback Runbook](../deployment/rollback.md) immediately.
4. Enable `MAINTENANCE_MODE=true` ([Maintenance Guide](../deployment/maintenance.md)) if partial corruption or cascading errors risk user data.

### Suspected Secret or Credential Compromise

1. Immediately rotate the affected credential (`SUPABASE_SERVICE_ROLE_KEY`, `FLIPKART_AFFILIATE_TOKEN`, `SMTP_PASS`, `SMS_API_SECRET`, `CRON_SECRET`, or `AUTH_CHALLENGE_SECRET`) in the upstream provider and Hostinger Environment Variables.
2. Restart/rebuild production app and re-deploy Edge Function secrets if `CRON_SECRET` rotated.
3. Review `admin_audit_logs` and Supabase Auth/Storage logs for unauthorized access.
4. Run Gitleaks locally/CI to confirm the secret is absent from Git history (never force-push `main` without security review).

### Passwordless OTP Delivery Outage

1. Check `/api/auth/otp/send` structured logs (masked targets only) and Supabase Auth logs.
2. Confirm SMTP/SMS provider quota, SPF/DKIM alignment, and TRAI DLT template status.
3. Confirm `@dapperdrop.online` DNS mail records match [Domain & DNS Guide](../deployment/domain-dns.md).

### Marketplace Sync Failures (`FlipkartAffiliateProvider`)

1. Inspect `/admin/automation` and `/admin/integrations` for HTTP `401/403` (auth), `410` (expired feed URL), `429` (rate limit), or timeout spikes.
2. Confirm failed checks degraded affected offers to `NEEDS_VERIFICATION` / `UNKNOWN` (never erroneously `OUT_OF_STOCK`).
3. Retry manually after upstream recovery; clear resolved items in the dead-letter review queue.

## 4. Communication & Post-Mortem

- Record incident start/end timestamps (UTC), user impact, root cause, corrective actions, and regression tests added.
- Never paste raw user emails, phone numbers, OTPs, cookies, or secrets into incident tickets or post-mortems.
