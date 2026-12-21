# Database Migrations & Rollback Guide

## Version-Controlled Workflow

All PostgreSQL schema, RLS, index, and storage modifications MUST be authored as timestamped SQL files under `supabase/migrations/`. Manual unversioned production DDL edits are prohibited.

### Local Commands

```bash
npm run db:start    # Boot local Supabase Postgres 17, Auth, Storage, Studio & Edge Runtime
npm run db:status   # Inspect local connection URLs and keys
npm run db:reset    # Re-apply all migrations from scratch and run supabase/seed.sql
npm run db:lint     # Lint schemas for SQL/PLpgSQL issues
npm run test:db     # Run live PostgreSQL RLS, price constraint, and storage tests
npm run db:stop     # Stop local Supabase containers
```

### Regenerating TypeScript Types

After adding or updating any migration, regenerate `src/lib/db/types.ts` directly from PostgreSQL and re-run `npm run typecheck`:

```bash
npx supabase gen types typescript --local > src/lib/db/types.ts
npm run format
npm run typecheck
```

## Rollback Strategy

Dapper Drop follows a **forward-fix migration discipline** for production safety:

1. **Before Merging**: Every migration MUST cleanly execute from zero state via `npm run db:reset` and pass `npm run db:lint` + `npm run test:db`.
2. **Pre-Release Backup**: Take a logical backup / point-in-time recovery (PITR) snapshot in Supabase before applying destructive or table-altering migrations to production.
3. **Never Rewrite Applied Production Migrations**: Once a migration timestamp is applied to `main` / production, never edit that file retroactively. Author a new timestamped compensating migration instead (e.g., `ALTER TABLE ... DROP CONSTRAINT` or `CREATE OR REPLACE FUNCTION`).
4. **Local Schema Rollback**: During branch development prior to merge, test clean teardown and rebuild using `npm run db:reset`.
5. **Append-Only Ledger Protection**: `price_history`, `stock_history`, and `admin_audit_logs` carry `prevent_append_only_mutation` triggers; any emergency data correction requires an explicit new corrective entry or an audited maintenance migration.
