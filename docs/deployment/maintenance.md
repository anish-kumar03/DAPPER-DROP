# Emergency Maintenance Mode Guide

Dapper Drop supports a built-in, zero-rebuild emergency maintenance mode controlled by the `MAINTENANCE_MODE` environment variable inside `src/proxy.ts` and `src/lib/ops/routing.ts`.

## 1. Activate Maintenance Mode

1. Open **Hostinger hPanel → Node.js Web App → Environment Variables** (or `/etc/dapperdrop/.env.production` on a VPS).
2. Set:
   ```text
   MAINTENANCE_MODE=true
   ```
3. Restart the Node.js application (`Restart application` in hPanel, or `docker compose -f infra/vps/compose.prod.yaml restart app` on VPS). No full rebuild is required.

### Behavior While Active

- Public HTML pages (`/`, `/men/*`, `/product/*`, `/deals`, `/account/*`, `/admin/*`) rewrite cleanly to [`/maintenance`](../../src/app/maintenance/page.tsx) with **`HTTP 503 Service Unavailable`**, `Retry-After: 300`, and `Cache-Control: no-store`.
- API endpoints (`/api/catalog/*`, `/api/account/*`, `/api/admin/*`, `/api/analytics/*`) return **`HTTP 503`** JSON `{ code: "SERVICE_UNAVAILABLE", message: "...", statusCode: 503 }`.
- `/maintenance`, `/api/health`, `/api/health/ready`, and `/api/cron/*` remain **exempt** so Docker healthchecks, uptime probes, and operators can verify recovery before reopening traffic.

## 2. Deactivate Maintenance Mode

1. Confirm `GET https://dapperdrop.online/api/health/ready` returns `HTTP 200` (`database: "connected"`).
2. Set `MAINTENANCE_MODE=false` (or remove the variable).
3. Restart the application process.
4. Run `.github/workflows/deploy.yml` (`target_url: https://dapperdrop.online`) to verify normal traffic.
