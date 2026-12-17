# Dapper Drop — 12-Phase Engineering Roadmap

- Domain: `https://dapperdrop.online`
- Integration Branch: `develop`
- Production Branch: `main`

| Phase        | Scope                                                                          | Status       |
| ------------ | ------------------------------------------------------------------------------ | ------------ |
| Phase 01     | Application Foundation, Architecture, Docker, CI/CD & Docs                     | Complete     |
| Phase 02     | Brand System, Design Tokens, Campaign Imagery & Responsive UI System           | Complete     |
| **Phase 03** | **PostgreSQL Database Architecture, RLS, Storage, Repositories & Migrations**  | **Complete** |
| Phase 04     | Official Marketplace Provider Integration (Flipkart Affiliate API & Feed Sync) | Planned      |
| Phase 05     | Live Catalog Search, Deal Verification Engine & Price History Tracking         | Planned      |
| Phase 06     | User Saved Drops Sync, Comparison Persistence & Preferences                    | Planned      |
| Phase 07     | Automated Scheduled Sync Jobs (`CRON_SECRET` Protected Pipelines)              | Planned      |
| Phase 08     | Transactional Email (SMTP) & SMS Price-Drop Alert Delivery                     | Planned      |
| Phase 09     | Editorial Style Guides, Capsule Wardrobes & Curated Drops                      | Planned      |
| Phase 10     | Analytics (GA4), Affiliate Attribution Telemetry & SEO Schema                  | Planned      |
| Phase 11     | Performance Hardening, Caching Strategy, Rate Limiting & Load Testing          | Planned      |
| Phase 12     | Production Release Readiness, Monitoring, Runbooks & Launch on `main`          | Planned      |

## Phase 03 Deliverables Checklist

- [x] Supabase CLI workspace (`supabase/config.jsonc`), Edge Function foundation (`supabase/functions/health-check`), and `db:*` scripts
- [x] 5 version-controlled SQL migrations creating 31 normalized tables across Identity, Catalogue, Marketplace, Pricing History, User Activity, Administration, and Content
- [x] Three product types (`AFFILIATE`, `MANUAL`, `OWNED`), numeric-safe `NUMERIC(12,2)` offer pricing, and PostgreSQL full-text + trigram search
- [x] Append-only `price_history`, `stock_history`, and `admin_audit_logs` ledgers plus DB constraint preventing failed API checks from marking `OUT_OF_STOCK`
- [x] Row-Level Security enabled across all 31 tables with role self-escalation prevention and automatic user onboarding trigger
- [x] 4 Supabase Storage buckets (`product-uploads`, `brand-assets`, `promotional-banners`, `editorial-media`) with MIME/size caps and admin-only write policies
- [x] Generated TypeScript database types (`src/lib/db/types.ts`), Zod write schemas, and 7 server-only repository modules (`src/repositories/`)
- [x] Deterministic development seed data (`supabase/seed.sql`), ERD, data dictionary, and migration/rollback guide
- [x] Verified live migrations, `supabase db lint`, unit tests, and live PostgreSQL RLS/storage tests (`npm run test:db`)
