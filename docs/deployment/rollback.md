# Rollback Runbook

Use this runbook whenever a production release on `https://dapperdrop.online` introduces regressions, failed readiness checks, broken checkout/redirect links, or elevated error rates.

## 1. Immediate Stabilization (If Traffic Must Be Halted)

Set `MAINTENANCE_MODE=true` in Hostinger Environment Variables and restart the Node.js application (see [Maintenance Guide](maintenance.md)). Visitors receive branded `HTTP 503` maintenance responses while `/api/health`, `/api/health/ready`, and `/api/cron/*` remain reachable.

## 2. Hostinger Managed Node.js Rollback (Default)

1. Open **hPanel → Websites → `dapperdrop.online` → Deployments / Git**.
2. Select the last known-good completed deployment from deployment history and trigger **Redeploy / Rollback**, OR revert the bad merge commit cleanly on `main`:
   ```bash
   git checkout main
   git pull origin main
   git revert -m 1 <bad-merge-commit-sha>
   git push origin main
   ```
   (Never force push `main`.)
3. Confirm Hostinger completes the build and restarts the process.
4. Run `.github/workflows/deploy.yml` against `https://dapperdrop.online` and confirm `/api/health`, `/api/health/ready`, `/`, `/men/clothing`, and `/go/[offerId]` pass.

## 3. Optional Hostinger VPS Docker Rollback

```bash
cd /opt/dapper-drop
git fetch origin main --tags
git checkout <previous-verified-tag>
docker compose -f infra/vps/compose.prod.yaml build app
docker compose -f infra/vps/compose.prod.yaml up -d --no-deps app
docker compose -f infra/vps/compose.prod.yaml exec nginx nginx -s reload
curl -sf https://dapperdrop.online/api/health/ready
```

## 4. Database Migration Rollback Policy

- **Prefer forward-fix migrations** over destructive `DROP` rollbacks in production.
- All schema changes are versioned in `supabase/migrations/`. To undo a harmful migration, ship a new timestamped corrective SQL migration verified locally with `supabase db reset && supabase db lint`.
- Only use **Supabase Point-in-Time Recovery (PITR)** when data corruption or accidental deletion cannot be corrected safely with a forward migration. Follow [Backup & Recovery Guide](backup-recovery.md).
- After rolling back application code, verify the older release remains compatible with the current schema before disabling `MAINTENANCE_MODE`.
