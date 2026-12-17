# Dapper Drop — 12-Phase Engineering Roadmap

- Domain: `https://dapperdrop.online`
- Integration Branch: `develop`
- Production Branch: `main`

| Phase        | Scope                                                                          | Status       |
| ------------ | ------------------------------------------------------------------------------ | ------------ |
| Phase 01     | Application Foundation, Architecture, Docker, CI/CD & Docs                     | Complete     |
| **Phase 02** | **Brand System, Design Tokens, Campaign Imagery & Responsive UI System**       | **Complete** |
| Phase 03     | Supabase Schema, Migrations, Row-Level Security & Auth Flows                   | Planned      |
| Phase 04     | Official Marketplace Provider Integration (Flipkart Affiliate API & Feed Sync) | Planned      |
| Phase 05     | Live Catalog Search, Deal Verification Engine & Price History Tracking         | Planned      |
| Phase 06     | User Saved Drops Sync, Comparison Persistence & Preferences                    | Planned      |
| Phase 07     | Automated Scheduled Sync Jobs (`CRON_SECRET` Protected Pipelines)              | Planned      |
| Phase 08     | Transactional Email (SMTP) & SMS Price-Drop Alert Delivery                     | Planned      |
| Phase 09     | Editorial Style Guides, Capsule Wardrobes & Curated Drops                      | Planned      |
| Phase 10     | Analytics (GA4), Affiliate Attribution Telemetry & SEO Schema                  | Planned      |
| Phase 11     | Performance Hardening, Caching Strategy, Rate Limiting & Load Testing          | Planned      |
| Phase 12     | Production Release Readiness, Monitoring, Runbooks & Launch on `main`          | Planned      |

## Phase 02 Deliverables Checklist

- [x] Brand palette CSS variables, WCAG AA contrast companions, `Inter` typography scale, and spacing tokens
- [x] Original text/vector brand logo variations, custom `favicon.ico`, `icon.svg`, `apple-icon`, OpenGraph, and Twitter templates
- [x] AI-generated editorial campaign banners separated strictly under `public/campaigns/`
- [x] Responsive header, search bar, 34-subcategory desktop mega menu, mobile drawer, mobile bottom navigation, and footer
- [x] Editable 15-section homepage pipeline + footer (`src/config/homepage.ts`)
- [x] Complete reusable component library (ProductCard, ProductGrid, BrandCard, CategoryTile, DealBadge, PriceDisplay, RatingDisplay, StockBadge, FilterSidebar, SortDropdown, Breadcrumb, Pagination, Modal, Drawer, ToastProvider, Skeletons, EmptyState, ErrorFallback, ProductGallery)
- [x] All user-facing routes (`/`, `/men`, `/men/clothing`, `/men/shoes`, `/men/accessories`, `/men/grooming`, `/deals`, `/brands`, `/search`, `/product/[slug]`, `/compare`, `/saved`, `/history`, `/account`, `/login`, `/register`) + private `/admin` shell
- [x] Clearly labelled development fixture dataset with zero fake live marketplace prices or ratings
- [x] Multi-viewport responsive E2E & screenshot inspection, lint, typecheck, unit tests, and production build verified
