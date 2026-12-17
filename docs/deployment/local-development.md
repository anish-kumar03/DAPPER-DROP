# Local Development Guide

## Prerequisites

- **Node.js**: `24.x` (see `.nvmrc` and `package.json` `engines`)
- **npm**: `10+` (`11.x` verified with Node 24)
- **Git**: Configured with `main` (production) and `develop` (integration) branches
- **Docker Desktop / Docker Engine**: Required for container build verification

## Setup Steps

1. Clone the repository and switch to `develop`:

```bash
git clone https://github.com/anish-kumar03/DAPPER-DROP.git
cd DAPPER-DROP
git checkout develop
```

2. Install dependencies deterministically:

```bash
npm ci
```

3. Create your local environment file from `.env.example` (never commit `.env.local`):

```bash
cp .env.example .env.local
```

4. Start the development server:

```bash
npm run dev
```

Visit `http://localhost:3000` and inspect `http://localhost:3000/api/health`.

## Quality & Test Commands

```bash
npm run lint          # ESLint checks across the codebase
npm run format:check  # Prettier formatting verification
npm run typecheck     # Strict TypeScript check (tsc --noEmit)
npm test              # Vitest unit and integration tests
npm run test:db       # Live Supabase RLS, pricing & storage tests (requires local Supabase)
npm run build         # Next.js production build (standalone output)
npm run test:e2e      # Playwright E2E suite (install browsers once: npx playwright install chromium)
```

## Local Supabase Commands

```bash
npm run db:start      # Start local Supabase PostgreSQL, Auth, Storage, Studio & Mailpit
npm run db:status     # Print local Supabase API URL, keys and service ports
npm run db:reset      # Replay versioned migrations and deterministic supabase/seed.sql
npm run db:lint       # Lint SQL functions, triggers and RLS policies with Supabase CLI
npm run db:types      # Regenerate src/lib/db/types.ts from the local PostgreSQL schema
npm run db:stop       # Stop local Supabase containers
```
