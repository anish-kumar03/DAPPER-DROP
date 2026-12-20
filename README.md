# Dapper Drop

**Dapper Drop** (`https://dapperdrop.online`) is a production-grade full-stack platform for **Men's Fashion, Everyday Essentials, Footwear, and Verified Deal Discovery**.

## Technology Stack

- **Framework**: Next.js 16 (App Router, `cacheComponents`, `standalone` output) & React 19
- **Language**: TypeScript (strict mode)
- **Runtime**: Node.js `24.x` (`npm`)
- **UI & Styling**: Tailwind CSS v4, `shadcn/ui` (Radix UI), Lucide React
- **Backend & Database**: Supabase (`@supabase/supabase-js`, `@supabase/ssr`)
- **Validation**: Zod
- **Testing**: Vitest, React Testing Library, Playwright
- **Tooling**: ESLint, Prettier (`prettier-plugin-tailwindcss`)
- **Containers & CI/CD**: Docker, Docker Compose, GitHub Actions, Dependabot

## Prerequisites

- Node.js `24.x` (see `.nvmrc`)
- npm `10+`
- Git
- Docker Desktop / Docker Engine (for container builds and Compose execution)

## Local Setup

1. Clone the repository and check out the integration branch:

```bash
git clone https://github.com/anish-kumar03/DAPPER-DROP.git
cd DAPPER-DROP
git checkout develop
```

2. Install dependencies:

```bash
npm ci
```

3. Copy the environment template and fill in your local credentials:

```bash
cp .env.example .env.local
```

4. Start the local development server:

```bash
npm run dev
```

Open `http://localhost:3000` in your browser or inspect `http://localhost:3000/api/health`.

## Docker Setup

Build the multi-stage non-root production image:

```bash
docker build -t dapper-drop:local .
```

Or run locally via Docker Compose:

```bash
docker compose up --build
```

For full container details and health-check configuration, see [Docker Deployment Guide](docs/deployment/docker.md).

## Environment Variables

All environment variables are documented in [`.env.example`](.env.example) and validated via Zod in [`src/lib/validation/env.schema.ts`](src/lib/validation/env.schema.ts).

| Variable                                                                                               | Scope       | Purpose                                                                                 |
| ------------------------------------------------------------------------------------------------------ | ----------- | --------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`                                                                                 | Public      | Canonical site URL (`http://localhost:3000` or `https://dapperdrop.online`)             |
| `NEXT_PUBLIC_SUPABASE_URL`                                                                             | Public      | Supabase project URL                                                                    |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`                                                                        | Public      | Supabase anonymous public key                                                           |
| `NEXT_PUBLIC_GA4_MEASUREMENT_ID`                                                                       | Public      | Optional Google Analytics 4 measurement ID (`G-XXXXXXXXXX`)                             |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`                                                                       | Public      | Optional Cloudflare Turnstile CAPTCHA site key for OTP forms                            |
| `SUPABASE_SERVICE_ROLE_KEY`                                                                            | Server-only | Privileged Supabase service-role key (never expose to client)                           |
| `FLIPKART_AFFILIATE_ID`                                                                                | Server-only | Official Flipkart Affiliate tracking ID                                                 |
| `FLIPKART_AFFILIATE_TOKEN`                                                                             | Server-only | Official Flipkart Affiliate API token                                                   |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM_EMAIL`, `SMTP_FROM_NAME` | Server-only | Dedicated transactional auth/alert SMTP settings (see `docs/security/auth-smtp-sms.md`) |
| `SMS_PROVIDER`, `SMS_API_KEY`, `SMS_API_SECRET`, `SMS_SENDER_ID`                                       | Server-only | SMS OTP & alert provider credentials (`disabled`, `twilio`, `msg91`, `aws-sns`)         |
| `TURNSTILE_SECRET_KEY`, `AUTH_CHALLENGE_SECRET`                                                        | Server-only | Turnstile verification secret & HMAC OTP challenge signing secret                       |
| `CRON_SECRET`                                                                                          | Server-only | Minimum 32-char secret protecting scheduled sync jobs                                   |

> Never commit `.env.local` or real credentials to Git.

## Testing & Quality Commands

```bash
npm run lint           # Run ESLint across the repository
npm run format         # Format files with Prettier
npm run format:check   # Verify Prettier formatting without writing
npm run typecheck      # Run TypeScript strict compiler checks
npm test               # Run Vitest unit & integration suites
npm run test:watch     # Run Vitest in interactive watch mode
npm run test:e2e       # Run Playwright E2E tests
npm run test:e2e:ui    # Open Playwright interactive UI runner
npm run db:start       # Start local Supabase stack (PostgreSQL 17, Auth, Storage)
npm run db:reset       # Reset local database with migrations and seed data
npm run db:lint        # Lint PostgreSQL schemas
npm run test:db        # Run live Supabase RLS & constraint tests
npm run build          # Create production Next.js standalone build
```

## Git Workflow

- `main`: Production branch. Never push unfinished development work directly to `main`.
- `develop`: Active integration branch where all 12 development phases are committed and verified before release promotion to `main`.

## Documentation

- [Permanent Engineering Rules (`AGENTS.md`)](AGENTS.md)
- [12-Phase Project Roadmap](docs/PROJECT-ROADMAP.md)
- [Design System & Brand Tokens](docs/architecture/design-system.md)
- [Database ERD](docs/database/erd.md)
- [Database Data Dictionary](docs/database/data-dictionary.md)
- [Migrations & Rollback Runbook](docs/database/migrations-and-rollback.md)
- [System Overview](docs/architecture/system-overview.md)
- [Discovery & Search Engine Guide](docs/architecture/discovery-search-engine.md)
- [Flipkart Affiliate Integration Guide](docs/integrations/flipkart-affiliate.md)
- [Automation, Sync Schedule & Alerting Guide](docs/operations/automation-sync-and-alerts.md)
- [Technical SEO, Editorial CMS & Search Console Guide](docs/operations/seo-and-editorial-guide.md)
- [Analytics, Attribution & Monetization Guide](docs/operations/analytics-attribution-monetization.md)
- [Authentication, SMTP, SMS & DLT Guide](docs/security/auth-smtp-sms.md)
- [Technology Decisions](docs/architecture/technology-decisions.md)
- [Folder Structure](docs/architecture/folder-structure.md)
- [Local Development Guide](docs/deployment/local-development.md)
- [Docker Guide](docs/deployment/docker.md)
- [Security Baseline](docs/security/security-baseline.md)
- [Phase 11 Security Audit](docs/security/security-audit.md)
- [Phase 11 QA & Test Report](docs/testing/test-report.md)
- [Phase 11 Performance & Load Report](docs/testing/performance-report.md)
- [Production Deployment & Final Report](docs/deployment/production-deployment.md)
- [Domain, DNS & Email-Safety Guide](docs/deployment/domain-dns.md)
- [Rollback Runbook](docs/deployment/rollback.md)
- [Backup & Disaster Recovery](docs/deployment/backup-recovery.md)
- [Emergency Maintenance Guide](docs/deployment/maintenance.md)
- [Production Security Checklist](docs/security/production-security-checklist.md)
- [Incident Response Runbook](docs/operations/incident-response.md)
- [Infrastructure Decision (No Kubernetes)](docs/architecture/infrastructure-decision-kubernetes.md)
