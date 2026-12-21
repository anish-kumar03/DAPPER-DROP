# Technology Decisions

| Layer                | Selection                                                     | Rationale                                                                                                             |
| -------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Framework            | Next.js 16.5 (App Router, `cacheComponents`, `standalone`)    | Server-first rendering, streaming PPR shell, native Route Handlers, and small standalone container outputs.           |
| Language             | TypeScript 5 (`strict: true`, `noUncheckedIndexedAccess`)     | Eliminates nullability and indexing bugs at compile time across domain and UI boundaries.                             |
| Runtime              | Node.js 24.x (`24.16.0` / `node:24-alpine`)                   | Compatible with Next.js 16, `@supabase/supabase-js` v2, and Vitest 5 + jsdom 31 without legacy polyfills.             |
| Styling & UI         | Tailwind CSS v4 + `shadcn/ui` (Radix primitives) + Lucide     | Accessible, composable primitives owned directly in `src/components/ui/` with consistent design tokens.               |
| Validation           | Zod 4                                                         | Single schema source of truth for environment variables, request inputs, and external API payloads.                   |
| Database / Auth      | Supabase (`@supabase/supabase-js` + `@supabase/ssr`)          | Managed PostgreSQL with Row-Level Security (RLS) and cookie-backed SSR session handling.                              |
| Testing              | Vitest 5 + React Testing Library + Playwright                 | Fast unit/integration verification in jsdom/Node alongside real browser E2E checks against `/api/health` and routes.  |
| Formatting / Linting | ESLint 10 (`eslint-config-next` + Prettier compat) + Prettier | Zero explicit `any`, Next.js Core Web Vitals checks, and deterministic Tailwind class ordering.                       |
| Containers           | Multi-stage `Dockerfile` (`node:24-alpine`) + `compose.yaml`  | Non-root runtime execution (`nextjs:nodejs`), built-in Node `fetch` healthchecks, and zero secrets baked into images. |
