# Domain, DNS Export & Email-Safety Guide (`dapperdrop.online`)

- Domain: `dapperdrop.online` (Hostinger Domain ID: `37533413`)
- Registered: `2026-12-17` | Expires: `2027-12-17`
- Active Nameservers: `aurora.dns-parking.com`, `nebula.dns-parking.com`
- Registrar Lock: **Enabled** | WHOIS Privacy: **Enabled** | Contact Email: **Verified**

> [!CAUTION]
> **Active Business Email Protection:** `dapperdrop.online` has an active **Starter Business Email** subscription (`in_trial`, next billing `2027-01-16T06:50:53Z`). **NEVER replace the entire DNS zone or reset email records** when connecting web hosting. Update only web routing records (`@` `A` and `www` if instructed by Hostinger).

## 1. Exported Live DNS Zone Snapshot (`2026-12-20`)

Observed via read-only `hostinger-dns` (`dns_records_list`):

| Name                         | Type    | TTL     | Current Value                                   | Action During Hosting Launch                                              |
| ---------------------------- | ------- | ------- | ----------------------------------------------- | ------------------------------------------------------------------------- |
| `@`                          | `A`     | `60`    | `2.57.91.91`                                    | **UPDATE** to Hostinger Node.js/VPS IPv4 provided in hPanel               |
| `www`                        | `CNAME` | `300`   | `dapperdrop.online.`                            | **KEEP** (app redirects `www` → apex via HTTP `308`)                      |
| `@`                          | `MX`    | `14400` | `5 mx1.hostinger.com.`                          | **PRESERVE** (Email delivery)                                             |
| `@`                          | `MX`    | `14400` | `10 mx2.hostinger.com.`                         | **PRESERVE** (Email failover)                                             |
| `@`                          | `TXT`   | `3600`  | `"v=spf1 include:_spf.mail.hostinger.com ~all"` | **PRESERVE** (SPF — merge if adding external transactional SMTP)          |
| `_dmarc`                     | `TXT`   | `3600`  | `"v=DMARC1; p=none"`                            | **PRESERVE** (Consider tightening to `p=quarantine` after SPF/DKIM audit) |
| `hostingermail-a._domainkey` | `CNAME` | `300`   | `hostingermail-a.dkim.mail.hostinger.com.`      | **PRESERVE** (DKIM)                                                       |
| `hostingermail-b._domainkey` | `CNAME` | `300`   | `hostingermail-b.dkim.mail.hostinger.com.`      | **PRESERVE** (DKIM)                                                       |
| `hostingermail-c._domainkey` | `CNAME` | `300`   | `hostingermail-c.dkim.mail.hostinger.com.`      | **PRESERVE** (DKIM)                                                       |
| `autodiscover`               | `CNAME` | `300`   | `autodiscover.mail.hostinger.com.`              | **PRESERVE** (Mail client setup)                                          |
| `autoconfig`                 | `CNAME` | `300`   | `autoconfig.mail.hostinger.com.`                | **PRESERVE** (Mail client setup)                                          |

## 2. Safe Web-Hosting DNS Cutover Procedure

1. Take a fresh DNS snapshot in hPanel (`Domains` → `dapperdrop.online` → `DNS / Nameservers`) before making any edit.
2. Confirm all 8 mail records (`MX`, `SPF`, `DMARC`, `DKIM a/b/c`, `autodiscover`, `autoconfig`) match the backup snapshot above.
3. Update **only** the `@` `A` record (`2.57.91.91`) to the IPv4 address supplied by your newly provisioned Hostinger Node.js Web App or KVM VPS plan.
4. Keep `www` `CNAME` pointing to `dapperdrop.online.` so `src/proxy.ts` (and Nginx on VPS) redirects `https://www.dapperdrop.online/*` cleanly to `https://dapperdrop.online/*` with `HTTP 308`/`301`.
5. If adding a dedicated transactional SMTP provider (e.g., Resend, Brevo, SES, Postmark) for high-volume OTP emails, **merge** its SPF `include:` into the existing `@` `TXT` SPF record (never overwrite `include:_spf.mail.hostinger.com`) and add its separate DKIM selector records.
6. After DNS propagation, send & receive a test email on the `@dapperdrop.online` mailbox to confirm email continuity.

## 3. SSL, HTTPS Redirect & HSTS Verification

1. Enable Hostinger Managed SSL (or Let's Encrypt Certbot on VPS via `infra/vps/nginx/dapperdrop.conf`).
2. Enable **Force HTTPS** redirect (`http://` → `https://`).
3. Verify live response headers after HTTPS is confirmed:
   - `Strict-Transport-Security: max-age=63072000; includeSubDomains` (emitted automatically by `next.config.ts` when `NEXT_PUBLIC_SITE_URL` starts with `https://`)
   - `X-Content-Type-Options: nosniff`
   - `X-Frame-Options: DENY`
   - `Content-Security-Policy` (no `'unsafe-eval'`)
4. Confirm canonical URLs and crawl endpoints:
   - `https://dapperdrop.online/robots.txt` (`HTTP 200`)
   - `https://dapperdrop.online/sitemap.xml` (`HTTP 200`)
   - `curl -sI https://www.dapperdrop.online/` returns redirect to `https://dapperdrop.online/`
