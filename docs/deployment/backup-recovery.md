# Backup & Disaster Recovery Runbook

## 1. Recovery Objectives (Initial Launch Baseline)

- **Database RPO (Recovery Point Objective)**: Daily automated snapshot (minimum); enable Supabase **PITR** for sub-hour RPO once revenue/user volume warrants it.
- **Database RTO (Recovery Time Objective)**: `<= 60 minutes` to restore into a fresh or recovered Supabase project and point Hostinger env vars.
- **Application Code RPO**: Near-zero (source of truth in GitHub `main` + immutable release tags such as `v1.0.0`).

## 2. Backup Scope & Procedures

### A. Supabase PostgreSQL Database

1. Enable **Daily Backups** (and **PITR** where supported by plan tier) in Supabase Production Project Settings → Database → Backups.
2. Before any destructive migration or bulk data correction, capture an explicit logical backup outside Git:
   ```bash
   pg_dump "$PRODUCTION_DB_URL" \
     --format=custom \
     --no-owner \
     --no-privileges \
     --file="dapperdrop-prod-$(date -u +%Y%m%dT%H%M%SZ).dump"
   ```
   Encrypt backups at rest (e.g., `gpg`/`age` or encrypted object storage) and delete temporary plaintext dumps locally.

### B. Supabase Storage Buckets

Back up all 5 buckets (`product-uploads`, `brand-assets`, `promotional-banners`, `editorial-media`, `category-artwork`) weekly using Supabase Storage API export or S3-compatible sync (`rclone sync`) into an isolated encrypted backup bucket.

### C. DNS & Environment Configuration Recovery

- **DNS Zone**: Reference the exported snapshot in [Domain & DNS Guide](domain-dns.md) and hPanel DNS snapshots before every DNS change.
- **Environment Secrets**: Maintain an encrypted copy of production environment variable keys/values inside an approved team password manager (never in Git, Slack, or unencrypted notes).
- **Email Continuity**: Hostinger Starter Business Email mailbox data is managed independently from web hosting; verify mailbox backups/IMAP exports periodically.

## 3. Restoration & Quarterly DR Drill

1. **Test Restore (Quarterly / Pre-Launch)**:
   - Provision a temporary staging Supabase project (never overwrite production during drills).
   - Restore the latest `.dump` via `pg_restore --clean --if-exists --no-owner -d "$DRILL_DB_URL" backup.dump`.
   - Verify row counts on `products`, `product_offers`, `profiles`, `user_roles`, `saved_products`, `outbound_clicks`, and `admin_audit_logs`.
   - Verify RLS blocks anonymous access to private tables and `GET /api/health/ready` returns HTTP `200` against the drill database.
2. **Production Restore**:
   - Enable `MAINTENANCE_MODE=true`.
   - Restore via Supabase Dashboard PITR / Daily Backup (or `pg_restore` into a clean project and update `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` in Hostinger + rebuild).
   - Run `.github/workflows/deploy.yml` smoke checks before disabling maintenance mode.
