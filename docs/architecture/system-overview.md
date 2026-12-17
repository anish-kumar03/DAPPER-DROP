# System Overview

## Purpose

**Dapper Drop** (`https://dapperdrop.online`) is a full-stack discovery platform focused on Men's Fashion, Everyday Essentials, Footwear, and Verified Deal Discovery. Phase 01 establishes a modular, type-safe, container-ready application foundation designed to grow across 12 engineering phases without architectural rewrites.

## Architectural Layers

```text
Browser / Client UI (React 19 + Tailwind CSS v4 + shadcn/ui)
        │
        ▼
Next.js 16 App Router (Server Components, Route Handlers, Cache Components)
        │
        ├──▶ Feature Modules (`src/features/*`)
        │      ├── Pure domain calculations (`discount.ts`)
        │      ├── Feature schemas (`deals`, `alerts`)
        │      └── Presentational vertical UI (`category-showcase.tsx`)
        │
        ├──▶ Application Services (`src/services/*`)
        │      ├── Structured secret-redacting logger (`logger.service.ts`)
        │      └── Health & capability reporter (`health.service.ts`)
        │
        ├──▶ Marketplace Providers (`src/providers/marketplace/*`)
        │      ├── Unified `MarketplaceProvider` interface
        │      └── Official partner adapters (`FlipkartAffiliateProvider`)
        │
        └──▶ Data & Configuration Boundaries (`src/lib/db/*`, `src/config/*`)
               ├── Zod environment validation (`env.schema.ts`)
               ├── Supabase SSR & browser clients (`@supabase/ssr`)
               └── Privileged server-only admin client (`supabase-admin.ts`)
```

## Core Design Principles

1. **Strict Server/Client Separation**: Private keys (`SUPABASE_SERVICE_ROLE_KEY`, `FLIPKART_AFFILIATE_TOKEN`, SMTP, SMS, `CRON_SECRET`) live exclusively behind `import "server-only"`.
2. **Honest Runtime States**: Phase 01 never fabricates deals, prices, or catalog metrics. Unprovisioned integrations report `false` capability flags via `/api/health` and fail closed when invoked.
3. **Official APIs Only**: Marketplace adapters require authorized partner API credentials; unapproved HTML scraping is disallowed by policy (`AGENTS.md`).
4. **Standalone Portability**: `output: "standalone"` enables minimal Node.js 24 Alpine containers deployable consistently locally and in cloud environments.
