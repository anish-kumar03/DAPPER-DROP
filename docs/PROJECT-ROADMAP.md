# Dapper Drop — 12-Phase Engineering Roadmap

- Domain: `https://dapperdrop.online`
- Integration Branch: `develop`
- Production Branch: `main`

| Phase        | Scope                                                                             | Status       |
| ------------ | --------------------------------------------------------------------------------- | ------------ |
| Phase 01     | Application Foundation, Architecture, Docker, CI/CD & Docs                        | Complete     |
| Phase 02     | Brand System, Design Tokens, Campaign Imagery & Responsive UI System              | Complete     |
| Phase 03     | PostgreSQL Database Architecture, RLS, Storage, Repositories & Migrations         | Complete     |
| **Phase 04** | **Passwordless Authentication (Supabase Email OTP, +91 SMS OTP), RBAC & Account** | **Complete** |
| Phase 05     | Official Marketplace Provider Integration (Flipkart Affiliate API & Feed Sync)    | Planned      |
| Phase 06     | Live Catalog Search, Deal Verification Engine & Price History Tracking            | Planned      |
| Phase 07     | User Saved Drops Sync, Comparison Persistence & Preferences                       | Planned      |
| Phase 08     | Automated Scheduled Sync Jobs (`CRON_SECRET` Protected Pipelines)                 | Planned      |
| Phase 09     | Transactional Email (SMTP) & SMS Price-Drop Alert Delivery                        | Planned      |
| Phase 10     | Editorial Style Guides, Capsule Wardrobes & Curated Drops                         | Planned      |
| Phase 11     | Analytics (GA4), Affiliate Attribution Telemetry, Caching & Load Hardening        | Planned      |
| Phase 12     | Production Release Readiness, Monitoring, Runbooks & Launch on `main`             | Planned      |

## Phase 04 Deliverables Checklist

- [x] Passwordless **Supabase Auth** Email OTP and Indian **`+91` Mobile OTP** (`E.164` `+91[6-9]\d{9}` normalization) with branded templates under `supabase/templates/` and deterministic local `test_otp` / Mailpit testing
- [x] Next.js 16 `src/proxy.ts` SSR session refresh with `HttpOnly`, `SameSite=Lax`, HTTPS-aware `Secure` cookies and server-side `getUser()` DAL validation (`src/lib/auth/session.ts`)
- [x] Auth endpoints (`/api/auth/challenge`, `/api/auth/otp/send`, `/api/auth/otp/verify`, `/api/auth/session`, `/api/auth/logout`, `/auth/callback`) with per-IP/per-target rate limits, 60s resend cooldown, and Turnstile / single-use HMAC abuse protection
- [x] Accessible passwordless auth UI (`/login`, `/register`, `/verify-otp`) featuring keyboard-navigable Email vs Mobile (`+91`) tabs, resend timer, OTP expiry feedback, and fail-closed open-redirect sanitization
- [x] PostgreSQL migration `20261217000600_auth_identity_sync_and_deletion.sql` synchronizing `auth.users` email/phone confirmations to `profiles`, blocking duplicate identities, and adding `account_deletion_requests`
- [x] Protected eight-section **Account Dashboard** (`/account`, `saved`, `recent`, `activity`, `notifications`, `preferences`, `security`, `privacy`) supporting display name edits, preferences, notifications, secondary OTP verification, deletion requests, and sign-out
- [x] Strict RBAC hierarchy (`USER`, `ADMIN`, `SUPER_ADMIN`) protecting `/admin` and restricting role assignment (`POST/DELETE /api/admin/roles`) exclusively to `SUPER_ADMIN` with immutable audit logs
- [x] Unit, API route integration, live Supabase GoTrue/Mailpit OTP tests (`npm run test:db`), Playwright E2E auth checks, and [SMTP/SMS/DLT auth security documentation](security/auth-smtp-sms.md)
