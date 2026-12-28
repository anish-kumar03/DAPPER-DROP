# AGENTS.md — Dapper Drop Engineering Constitution

This document defines permanent, non-negotiable engineering standards for **Dapper Drop** (`https://dapperdrop.online`), a production-grade platform for Men's Fashion, Essentials, Footwear, and Deal Discovery.

Every contributor and AI coding agent working in this repository MUST follow these rules across all 12 engineering phases.

## 1. TypeScript Strict Mode

- `tsconfig.json` enforces `"strict": true`, `"noUncheckedIndexedAccess": true`, `"noImplicitOverride": true`, `"noFallthroughCasesInSwitch": true`, and `"forceConsistentCasingInFileNames": true`.
- Never relax compiler strictness flags or suppress type errors with `@ts-ignore`. If an extraordinary external typing defect requires `@ts-expect-error`, document the exact upstream reason in a comment on the preceding line.

## 2. No Unnecessary `any` Types

- ESLint enforces `@typescript-eslint/no-explicit-any: "error"`.
- Model untrusted inputs as `unknown`, validate them with Zod, and narrow explicitly.
- Do not use unsafe type assertions (`as Foo`) to bypass validation boundaries.

## 3. Reusable Components

- Place foundational UI primitives in `src/components/ui/` (managed with `shadcn/ui` + Radix primitives).
- Place cross-cutting shared UI components in `src/components/common/` and shared layout shells in `src/components/layout/`.
- Feature-specific UI lives under `src/features/<feature>/components/`.
- Do not duplicate UI primitives across routes or features.

## 4. No Business Logic Inside UI Components

- React components (both Server and Client Components) are responsible only for rendering, layout, and user interaction bindings.
- Pricing calculations, deal ranking, discount validation, affiliate provider normalization, alert eligibility, and authorization decisions MUST reside in `src/features/*/utils/`, `src/services/`, or `src/providers/` where they can be unit-tested independently of React.
- Keep Server Components and Client Components cleanly separated; only add `"use client"` at the lowest leaf component that requires browser APIs or interactivity.

## 5. Server-Only Secret Handling

- Modules that access private credentials (`SUPABASE_SERVICE_ROLE_KEY`, `FLIPKART_AFFILIATE_TOKEN`, SMTP credentials, SMS credentials, `CRON_SECRET`) MUST import `"server-only"` at the top of the file and read configuration via `src/config/env.server.ts`.
- Never pass server secrets into Client Component props, `NEXT_PUBLIC_*` variables, URL query parameters, or HTML payloads.
- Redact sensitive keys automatically in structured server logs (`src/services/logger.service.ts`).

## 6. Mandatory Validation

- Validate all external data at system boundaries using Zod (`src/lib/validation/` and `src/features/*/schemas.ts`):
  - Environment variables (public and server)
  - Route Handler request bodies, headers, and query parameters
  - Server Action inputs
  - External marketplace API responses and webhook payloads
  - Cron job authorization headers
- Reject invalid inputs fail-closed with consistent `ValidationError` responses.

## 7. Accessible Components

- Use semantic HTML landmarks (`<header>`, `<nav>`, `<main>`, `<footer>`), descriptive headings in hierarchical order, accessible button/link labels, and visible keyboard focus rings.
- Preserve ARIA semantics provided by Radix UI and `shadcn/ui`.
- Meet WCAG 2.1 AA contrast requirements across light and dark surfaces.

## 8. Secure Authorization

- Deny by default (`fail-closed`) on all protected APIs, admin routes, user-owned mutations, and cron endpoints.
- Enforce authentication and ownership both in server application code (using Supabase SSR sessions via `src/lib/db/supabase-server.ts`) and in PostgreSQL Row-Level Security (RLS) policies.
- Restrict `src/lib/db/supabase-admin.ts` (service-role client) exclusively to trusted server workflows (e.g., authorized cron syncs or webhooks) and never expose it to user-initiated browser paths without explicit authorization checks.

## 9. Unit and Integration Testing

- New domain logic, validation schemas, service orchestrators, and marketplace adapters MUST include Vitest unit and/or integration tests under `tests/unit/` and `tests/integration/`.
- Critical user flows and route contracts MUST have Playwright E2E coverage under `tests/e2e/`.
- Do not bypass failing tests or relax assertions to achieve green builds.

## 10. Consistent Error Handling

- Throw typed domain errors extending `AppError` (`src/utils/errors.ts`) with stable machine-readable error codes and HTTP status mappings.
- Serialize public error responses through `toSafeErrorPayload()` so stack traces, SQL errors, and internal hostnames are never exposed to clients.
- Maintain segment `error.tsx`, root `global-error.tsx`, and `not-found.tsx` boundaries.

## 11. No Fake Production Information

- Never render fabricated deal prices, fake discount percentages, simulated inventory counts, dummy customer testimonials, or hardcoded placeholder catalog rows as if they were live production data.
- When an integration or data source is not yet populated or configured, present an explicit architectural status or empty/unconfigured state honestly.

## 12. No Unapproved Scraping

- Product, price, and availability data MUST come exclusively from approved partner APIs, official affiliate feeds (e.g., Flipkart Affiliate API via `src/providers/marketplace/`), or licensed data providers.
- Never implement HTML scraping, anti-bot evasion, CAPTCHA bypassing, or unauthorized crawling against third-party storefronts.

## 13. No Secrets Committed to Git

- Never commit `.env.local`, `.env.production`, API keys, affiliate tokens, database passwords, SMTP passwords, SMS secrets, or private certificates.
- Store only documented placeholders in `.env.example` and keep real secrets in local ignored `.env.local` files or secret managers (GitHub Secrets / hosting platform env settings).
- Follow the Git branching policy: commit all phase work to `develop` via coherent commits; never push development work directly to `main`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
