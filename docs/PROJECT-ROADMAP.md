# Dapper Drop — 12-Phase Engineering Roadmap

- Domain: `https://dapperdrop.online`
- Integration Branch: `develop`
- Production Branch: `main`

| Phase        | Scope                                                                          | Status       |
| ------------ | ------------------------------------------------------------------------------ | ------------ |
| **Phase 01** | **Application Foundation, Architecture, Docker, CI/CD & Docs**                 | **Complete** |
| Phase 02     | Supabase Schema, Migrations, Row-Level Security & Auth Flows                   | Planned      |
| Phase 03     | Official Marketplace Provider Integration (Flipkart Affiliate API & Feed Sync) | Planned      |
| Phase 04     | Catalog Discovery, Search, Department Filtering & Product Detail Pages         | Planned      |
| Phase 05     | Deal Verification Engine, Price History Tracking & Scoring                     | Planned      |
| Phase 06     | User Saved Drops, Size/Brand Preferences & Wishlist                            | Planned      |
| Phase 07     | Automated Scheduled Sync Jobs (`CRON_SECRET` Protected Pipelines)              | Planned      |
| Phase 08     | Transactional Email (SMTP) & SMS Price-Drop Alert Delivery                     | Planned      |
| Phase 09     | Editorial Style Guides, Capsule Wardrobes & Curated Drops                      | Planned      |
| Phase 10     | Analytics (GA4), Affiliate Attribution Telemetry & SEO Schema                  | Planned      |
| Phase 11     | Performance Hardening, Caching Strategy, Rate Limiting & Load Testing          | Planned      |
| Phase 12     | Production Release Readiness, Monitoring, Runbooks & Launch on `main`          | Planned      |

## Phase 01 Deliverables Checklist

- [x] Repository inspected and `main` / `develop` Git branching strategy configured
- [x] Next.js 16 App Router with TypeScript strict mode, ESLint, Prettier, Tailwind CSS v4, and `shadcn/ui`
- [x] Extensible feature-based `src/` architecture and permanent `AGENTS.md` rules
- [x] Zod environment validation and `.env.example` template
- [x] Multi-stage non-root `Dockerfile`, `compose.yaml`, and `.dockerignore`
- [x] GitHub Actions CI, Security baseline workflow, and Dependabot configuration
- [x] Architecture, deployment, security docs, and updated `README.md`
- [x] All quality checks verified (`lint`, `typecheck`, `test`, `build`, `docker build .`)
- [x] Ready for Phase 01 commit on `develop` and push to `origin/develop`
