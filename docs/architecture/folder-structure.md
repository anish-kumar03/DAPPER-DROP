# Folder Structure

```text
.
├── .github/
│   ├── workflows/
│   │   ├── ci.yml                 # PR and develop CI pipeline (lint, format, typecheck, test, build, docker)
│   │   └── security.yml           # Dependency audit and secret hygiene scans
│   └── dependabot.yml             # Weekly npm, Docker, and Actions updates targeting develop
├── docs/
│   ├── architecture/              # System overview, tech decisions, and directory conventions
│   ├── deployment/                # Local development and Docker container guides
│   ├── security/                  # Security baseline controls and threat boundaries
│   └── PROJECT-ROADMAP.md         # 12-phase engineering roadmap and completion tracking
├── public/                        # Static public assets served verbatim
├── src/
│   ├── app/                       # Next.js App Router pages, layouts, error boundaries, and API routes
│   │   ├── api/health/route.ts    # Runtime health and safe capability flags endpoint
│   │   ├── error.tsx              # Route segment error boundary
│   │   ├── global-error.tsx       # Root document error boundary
│   │   ├── globals.css            # Tailwind CSS v4 + shadcn/ui semantic theme variables
│   │   ├── layout.tsx             # Root metadata, fonts, skip-link, header, and footer
│   │   ├── loading.tsx            # Root loading skeleton
│   │   ├── not-found.tsx          # Custom 404 page
│   │   ├── page.tsx               # Phase 01 foundation landing page
│   │   ├── robots.ts              # Robots crawl policy
│   │   └── sitemap.ts             # XML sitemap generator
│   ├── components/
│   │   ├── common/                # Reusable cross-feature UI components (BrandMark, ErrorFallback)
│   │   ├── layout/                # Application shell chrome (SiteHeader, SiteFooter)
│   │   └── ui/                    # shadcn/ui primitives (Button, Card, Badge, Input)
│   ├── config/                    # Site constants and Zod-validated public/server env loaders
│   ├── features/
│   │   ├── alerts/                # Price-drop notification channel validation schemas
│   │   ├── catalog/               # Core vertical definitions and presentational showcase
│   │   └── deals/                 # Deal validation schemas and pure discount math utilities
│   ├── hooks/                     # Reusable Client Component React hooks
│   ├── lib/
│   │   ├── db/                    # Supabase browser, SSR server, and admin clients + DB types
│   │   ├── utils.ts               # shadcn cn utility re-export
│   │   └── validation/            # Shared Zod schemas (env, pagination, URLs, emails, phones)
│   ├── providers/
│   │   └── marketplace/           # MarketplaceProvider contract, Flipkart adapter, and registry
│   ├── services/                  # Server-only orchestration (health, secret-redacting logger)
│   ├── types/                     # Shared API response and domain contracts
│   └── utils/                     # Typed AppError hierarchy, safe error serialization, formatters
├── tests/
│   ├── e2e/                       # Playwright end-to-end tests
│   ├── integration/               # Route handler and provider boundary integration tests
│   ├── unit/                      # Unit tests for env validation, domain math, logs, and components
│   └── setup.ts                   # Vitest + Testing Library + server-only test setup
├── AGENTS.md                      # Permanent engineering rules for contributors and agents
├── compose.yaml                   # Local Docker Compose service definition
├── Dockerfile                     # Multi-stage non-root Node 24 production image
├── eslint.config.mjs              # Flat ESLint configuration
├── next.config.ts                 # Standalone output, Cache Components, and security headers
├── playwright.config.ts           # Playwright E2E configuration
├── tsconfig.json                  # Strict TypeScript compiler configuration
└── vitest.config.mts              # Vitest configuration
```
