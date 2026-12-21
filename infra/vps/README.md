# Optional Hostinger VPS Docker Stack

Use this folder **only** if deploying Dapper Drop to an actual **Hostinger KVM VPS** (do not attempt on a managed Node.js Web App plan).

## Quick Setup Checklist

1. Install Docker Engine + Compose plugin (`docker compose version`), configure non-root deploy user with SSH keys only (disable password SSH & root login).
2. Configure firewall (`ufw`): allow `22/tcp`, `80/tcp`, and `443/tcp` only. Deny all other inbound ports.
3. Create `/etc/dapperdrop/.env.production` (`chmod 600`) populated from `.env.example` (never store production secrets inside the Git checkout).
4. Provision TLS certificates via Certbot (`certbot certonly --webroot -w /var/www/certbot -d dapperdrop.online -d www.dapperdrop.online`) and enable automatic renewal cron/systemd timer.
5. Start stack:
   ```bash
   docker compose -f infra/vps/compose.prod.yaml up -d --build
   ```
6. Verify:
   - `docker compose -f infra/vps/compose.prod.yaml ps` (`app` reports `healthy`)
   - `curl -sf https://dapperdrop.online/api/health/ready`
   - `curl -sI https://www.dapperdrop.online/` returns `301` to `https://dapperdrop.online/`
7. Log rotation is configured inline (`json-file`, `max-size: 10m`, `max-file: 5`). Back up `/etc/dapperdrop/.env.production`, `/etc/letsencrypt`, and Supabase PostgreSQL per [Backup & Recovery](../../docs/deployment/backup-recovery.md).
