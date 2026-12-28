# Dapper Drop — PR #1 Remediation Report

- **Repository**: `https://github.com/anish-kumar03/DAPPER-DROP`
- **Pull Request**: `#1` (`base: main` ← `head: develop`)
- **Inspected Failing Commit**: `4f1ded8453055d2685af7689e4362ddd63ee1136`
- **Remediation Branch**: `develop` only (`main` untouched; PR #1 not merged; no new PR created; existing phase commits preserved)
- **Date**: `2026-12-28`

---

## 1. Source-of-Truth Failing Checks on Commit `4f1ded8`

Queried directly from the GitHub Actions & Check Runs API for commit `4f1ded8453055d2685af7689e4362ddd63ee1136`:

| Workflow / Check                         | Event                  | Previous Result | Primary Failure Cause                                                                                                                                                                                |
| ---------------------------------------- | ---------------------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Playwright E2E & Accessibility Smoke`   | `push`, `pull_request` | **Failure**     | `2 failed` (`automation-and-lifecycle.spec.ts`, `production-journeys.spec.ts`), `2 flaky` (`analytics-and-monetization.spec.ts`, `discovery.spec.ts`); `next start` used with `output: "standalone"` |
| `Gitleaks & Tracked Secret Hygiene`      | `pull_request`         | **Failure**     | 4 `generic-api-key` hits on synthetic `visitorTokenHash` test fixtures in historical phase commits `75247d6` and `0fee33c` (`push` passed because it only scanned `4ab3c49..4f1ded8`)                |
| `Docker Image Trivy Scan`                | `push`, `pull_request` | **Failure**     | Alpine OS/BusyBox packages and bundled global `npm` `tar` package inside `node:24-alpine` (project `package-lock.json` itself has `0` vulnerabilities and no `tar` dependency)                       |
| `CodeQL` check run                       | `pull_request`         | **Failure**     | 4 security failures + 1 code-quality warning across 4 files (see Section 2.4)                                                                                                                        |
| `Lint, Format, Typecheck, Test & Build`  | `push`, `pull_request` | **Success**     | Already passing                                                                                                                                                                                      |
| `npm Dependency Audit`                   | `push`, `pull_request` | **Success**     | Already passing (`0` vulnerabilities)                                                                                                                                                                |
| `Docker Production Runtime Verification` | `push`, `pull_request` | **Success**     | Already passing                                                                                                                                                                                      |

---

## 2. Detailed Findings, Root Causes & Fixes Applied

### 2.1 Playwright E2E & Standalone Server (Task 1)

- **Root Cause**:
  1. `playwright.config.ts` launched `npm run start -- --port ${port}` in CI, even though `next.config.ts` configures `output: "standalone"`. Running `node .next/standalone/server.js` also requires copying `.next/static` and `public` into `.next/standalone/`.
  2. Next.js 16 (`cacheComponents: true`, `partialPrefetching: true`) + React 19 streaming SSR emit temporary hidden buffer containers (`<div hidden id="S:...">`) in the document body before swapping them into `<main>`. Probing `/men/clothing` and `/product/brushed-oxford-button-down-sky-blue` in Chromium confirmed that once streaming settles, every page contains strictly **1** `<h1>`, **1** `#offers-heading`, **1** affiliate disclosure, and **1** price history disclaimer — with `0` hidden `S:*` buffers left in the DOM. During CI runner timing, assertions fired while both the live node and hidden streaming node existed transiently, causing:
     - `production-journeys.spec.ts:217` — `Expected 1 <h1> on /men/clothing` / `/product/...` (received `2`).
     - `discovery.spec.ts:42` — strict mode violation on `Available Marketplace Offers` (`<h2 id="offers-heading">` matched twice).
     - `automation-and-lifecycle.spec.ts:45` — strict mode violation on `observations recorded|price observations recorded` (`2` elements).
     - `analytics-and-monetization.spec.ts:65` — strict mode violation on `Affiliate & External Purchase Disclosure` (`2` elements, one `hidden`).
- **Files Modified / Added**:
  - [start-standalone.mjs](file:///c:/DAPPER%20DROP/scripts/start-standalone.mjs) (added)
  - [playwright.config.ts](file:///c:/DAPPER%20DROP/playwright.config.ts)
  - [streaming.ts](file:///c:/DAPPER%20DROP/tests/e2e/helpers/streaming.ts) (added)
  - [automation-and-lifecycle.spec.ts](file:///c:/DAPPER%20DROP/tests/e2e/automation-and-lifecycle.spec.ts)
  - [production-journeys.spec.ts](file:///c:/DAPPER%20DROP/tests/e2e/production-journeys.spec.ts)
  - [analytics-and-monetization.spec.ts](file:///c:/DAPPER%20DROP/tests/e2e/analytics-and-monetization.spec.ts)
  - [discovery.spec.ts](file:///c:/DAPPER%20DROP/tests/e2e/discovery.spec.ts)
- **Fix Applied**:
  - Added cross-platform `scripts/start-standalone.mjs` to copy `.next/static` and `public` into `.next/standalone/` (matching `Dockerfile`) and launch `node .next/standalone/server.js` with `HOSTNAME=127.0.0.1` and `PORT`.
  - Updated `playwright.config.ts` to run `node scripts/start-standalone.mjs` under `CI=true` (retaining `npm run dev` locally).
  - Added `waitForStreamingSettled(page)` to wait for React/Next.js to detach all `div[hidden][id^="S:"]` streaming buffers before asserting DOM structure, and scoped product-content assertions strictly to `#main-content` without `.first()` or disabling assertions. Added an explicit `expect(audit.hiddenStreamDivs).toBe(0)` check alongside strict `expect(audit.h1Count).toBe(1)`.

### 2.2 Gitleaks Secret Scanning (Task 2)

- **Classification**: All 4 findings are **dummy synthetic test fixtures**, not real credentials. No revocation or rotation is required.
  - `75247d6d6b4875b114608bbed3b32556823c5018:tests/integration/analytics-and-monetization-routes.test.ts:generic-api-key:64` (`"visitor-abc12345"`)
  - `75247d6d6b4875b114608bbed3b32556823c5018:tests/integration/analytics-and-monetization-routes.test.ts:generic-api-key:78` (`"visitor-abc12345"`)
  - `0fee33c81380613425b28d7caccb7af51e00532c:tests/integration/production-hardening-routes.test.ts:generic-api-key:128` (`"visitor-abc-12345"`)
  - `0fee33c81380613425b28d7caccb7af51e00532c:tests/integration/production-hardening-routes.test.ts:generic-api-key:145` (`"visitor-abc-12345"`)
- **Root Cause**: The `generic-api-key` rule matched the field name `visitorTokenHash` paired with alphanumeric strings resembling short tokens. Because `security.yml` runs `gitleaks-action@v2` with `fetch-depth: 0`, PR #1 scans the full historical commit range (`dc7a5b1..HEAD`), where those two preserved phase commits remain.
- **Files Modified / Added**:
  - [production-hardening-routes.test.ts](file:///c:/DAPPER%20DROP/tests/integration/production-hardening-routes.test.ts)
  - [analytics-and-monetization-routes.test.ts](file:///c:/DAPPER%20DROP/tests/integration/analytics-and-monetization-routes.test.ts)
  - [.gitleaksignore](file:///c:/DAPPER%20DROP/.gitleaksignore) (added)
- **Fix Applied**:
  - Replaced `"visitor-abc-12345"` with `"dd_test_visitor_one"` and `"visitor-abc12345"` with `"dd_test_visitor_two"` (still satisfying `recordAnalyticsVisitSchema` `min(8).max(64)`).
  - Created a narrowly scoped `.gitleaksignore` containing **only** the 4 exact `commit:file:rule:line` fingerprints from `75247d6` and `0fee33c` so existing phase commits remain untouched while **all** Gitleaks rules remain enabled.
  - Verified with `gitleaks v8.30.1` that:
    - `gitleaks git --log-opts="dc7a5b1..HEAD"` reports **`0` leaks** (`exit 0`).
    - A synthetic high-entropy probe token still **fails** with `exit 1` (`leaks found: 1`).
    - `gitleaks dir` across `src`, `tests`, `scripts`, `.github`, and `docs` reports **`0` leaks**. (The 4 hits reported by `gitleaks dir supabase` are strictly inside the untracked, git-ignored local file `supabase/.temp/start-secrets/supabase_edge_runtime_dapper-drop/env/docker.env`; `tracked=False`.)

### 2.3 Trivy Docker Image Vulnerabilities (Task 3)

- **Root Cause**:
  - `npm ls tar` at project root returned `(empty)`.
  - `npm audit --all` returned `found 0 vulnerabilities` (`700` packages audited). No `package.json` override was added because project dependencies do not pull `tar`.
  - Vulnerabilities in the `runner` container image originate from the base image:
    1. Outdated Alpine OS packages (including BusyBox) in unpinned `node:24-alpine`.
    2. Bundled global `npm` (`11.13.0`) inside the official Node.js 24 image, which embeds `tar@7.5.13` under `/usr/local/lib/node_modules/npm/node_modules/tar`. (Latest `npm@12.2.3` depends on `tar@^7.5.22`, and the standalone Next.js runtime container does not invoke `npm`, `npx`, or `corepack` at all.)
- **Files Modified**:
  - [Dockerfile](file:///c:/DAPPER%20DROP/Dockerfile)
- **Fix Applied**:
  - Pinned the base stage to the maintained Alpine release `node:24.24-alpine3.25` (updated on Docker Hub `2026-12-16`).
  - Added `RUN apk upgrade --no-cache` in the `base` stage so BusyBox and all Alpine packages receive the latest patched releases in every stage.
  - Removed unused build-time package managers (`/usr/local/lib/node_modules/npm`, `/usr/local/lib/node_modules/corepack`, `/usr/local/bin/npm`, `/usr/local/bin/npx`, `/usr/local/bin/corepack`) from the `runner` stage, eliminating bundled global `npm`/`tar` vulnerabilities while keeping `node server.js` and the `node -e "fetch(...)"` `HEALTHCHECK` intact.

### 2.4 CodeQL Security Findings (Task 4)

All 5 annotations from check run `156598268136` were inspected and addressed without adding any suppression comments:

| File & Line                                | Rule                                | Root Cause & Security Fix Applied                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------------------ | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/api/catalog/search/route.ts:62`   | Remote property injection (failure) | Removed dynamic `rawRecord[key] = value` loop over untrusted query-string keys. Replaced with an explicit 16-key allowlisted object built via `readOptionalParam(params, ...)` and validated by `catalogSearchParamsSchema`. Added regression test rejecting/ignoring `__proto__`, `constructor`, and `prototype`.                                                                                                                                                                                                                                                                                                            |
| `src/app/api/auth/otp/verify/route.ts:63`  | User-controlled bypass (failure)    | Previously branched between two `supabase.auth.verifyOtp(...)` calls using `input.channel` and silently coerced incompatible `otpType` values. Now validates `channel`/`otpType` compatibility (rejecting mismatches with `400`), rejects empty normalized email/phone, executes one unconditional `supabase.auth.verifyOtp(verifyParams)` call, and enforces non-null `session` for `"email"`/`"sms"` sign-in OTPs before `syncVerifiedAuthUserToProfile()`. Added integration tests.                                                                                                                                        |
| `src/app/auth/callback/route.ts:40`, `:59` | User-controlled bypass (failure)    | Previously guarded `exchangeCodeForSession`, `verifyOtp`, `syncVerifiedAuthUserToProfile`, and redirects directly with raw `code` / `token_hash` checks. Now validates callback query params with strict Zod schemas (`pkceCodeSchema`, `tokenHashSchema`, `emailOtpTypeSchema`), rejects ambiguous callbacks containing both `code` and `token_hash`, executes verification via `verifyCallbackCredential()` requiring non-null `session` (except `email_change`), and only calls `syncVerifiedAuthUserToProfile()` and same-origin-verified redirects unconditionally after verification succeeds. Added integration tests. |
| `src/features/auth/utils/phone.ts:16`      | Self assignment (warning)           | Removed redundant `if (candidate.startsWith("+91")) { candidate = candidate; }` branch while keeping Indian E.164 normalization and validation identical.                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

- **Files Modified**:
  - [route.ts](file:///c:/DAPPER%20DROP/src/app/api/catalog/search/route.ts)
  - [route.ts](file:///c:/DAPPER%20DROP/src/app/api/auth/otp/verify/route.ts)
  - [route.ts](file:///c:/DAPPER%20DROP/src/app/auth/callback/route.ts)
  - [phone.ts](file:///c:/DAPPER%20DROP/src/features/auth/utils/phone.ts)
  - [auth-api-routes.test.ts](file:///c:/DAPPER%20DROP/tests/integration/auth-api-routes.test.ts)
  - [discovery-routes.test.ts](file:///c:/DAPPER%20DROP/tests/integration/discovery-routes.test.ts)

---

## 3. Local Verification Results

| Command / Scan                                                                     | Result                 | Details                                                                                                                                       |
| ---------------------------------------------------------------------------------- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm ci`                                                                           | **Passed (`exit 0`)**  | `699` packages added, `700` audited, `0` vulnerabilities (3 pre-existing non-blocking ESLint 10 peer warnings)                                |
| `npm ls tar`                                                                       | **Empty**              | No `tar` package present in project dependency tree                                                                                           |
| `npm audit --all`                                                                  | **Passed (`exit 0`)**  | `found 0 vulnerabilities`                                                                                                                     |
| `npm run lint`                                                                     | **Passed (`exit 0`)**  | Clean ESLint run                                                                                                                              |
| `npm run format:check`                                                             | **Passed (`exit 0`)**  | All matched files use Prettier code style                                                                                                     |
| `npm run typecheck`                                                                | **Passed (`exit 0`)**  | `next typegen`, `tsc --noEmit`, `supabase/functions/tsconfig.json` clean                                                                      |
| `npm test`                                                                         | **Passed (`exit 0`)**  | `26` test files, **`135` tests passed** (includes new auth/callback/prototype-pollution integration tests)                                    |
| `npm run build`                                                                    | **Passed (`exit 0`)**  | Next.js `16.5.3` Turbopack standalone (`150/150` static/PPR routes + dynamic/API routes)                                                      |
| `CI=1 PORT=3000 npx playwright test --retries=0 --reporter=list`                   | **Passed (`exit 0`)**  | **`58` passed** (`2.7m`, `0` retries, `0` flakes) against `node scripts/start-standalone.mjs`                                                 |
| `gitleaks git --log-opts="dc7a5b1..HEAD" --gitleaks-ignore-path=".gitleaksignore"` | **Passed (`exit 0`)**  | `16` commits scanned, `no leaks found` (new high-entropy probe token still flagged `exit 1`)                                                  |
| `gitleaks dir` (`src`, `tests`, `scripts`, `.github`, `docs`)                      | **Passed (`exit 0`)**  | `no leaks found` across all tracked source directories                                                                                        |
| `docker build -t dapper-drop:verification .`                                       | **Blocked (`exit 1`)** | `com.docker.service` is stopped locally (`Manual` start type; `npipe:////./pipe/dockerDesktopLinuxEngine` unavailable without elevated start) |
| Local `trivy` image scan                                                           | **Not Run Locally**    | `trivy` binary not installed locally and Docker daemon is stopped; must be confirmed by GitHub Actions `Docker Image Trivy Scan`              |
| Local `codeql` CLI scan                                                            | **Not Run Locally**    | `codeql` CLI not installed locally; must be confirmed by GitHub Actions `CodeQL SAST Analysis` & `CodeQL` check run on PR #1                  |

---

## 4. GitHub Actions Verification History & Follow-Up Fix

- **Run results on commit `70d026a`**:
  - `CodeQL` (`github-advanced-security`) & `CodeQL SAST Analysis`: **Success** (all 5 alerts cleared).
  - `Docker Image Trivy Scan` (`push` & `pull_request`): **Success** (zero fixable `HIGH`/`CRITICAL` OS or library CVEs).
  - `Docker Production Runtime Verification` (`push` & `pull_request`): **Success**.
  - `npm Dependency Audit` (`push` & `pull_request`): **Success** (`0` vulnerabilities).
  - `Lint, Format, Typecheck, Test & Build` (`push` & `pull_request`): **Success**.
  - `Playwright E2E & Accessibility Smoke` (`push`): **Success**.
  - `Gitleaks & Tracked Secret Hygiene`: **1 self-match** — `70d026ab8bb9c835c23d8867dc3e51b9f79cbc79:.gitleaksignore:generic-api-key:2` (fixed in `4e9619b`).
- **Run results on commit `4e9619b`**:
  - `Security Baseline` (`push` & `pull_request`): **Success** (all 4 jobs including `Gitleaks`, `Trivy`, `CodeQL`, and `npm Dependency Audit`).
  - `CodeQL` (`github-advanced-security`): **Success**.
  - `CI` (`pull_request`): **Success** (all 3 jobs including `Playwright E2E & Accessibility Smoke` and `Docker Production Runtime Verification`).
  - `CI` (`push`): **1 remaining streaming-SSR race** in `tests/e2e/discovery.spec.ts` (`lines 16` on `/men/clothing/shirts` and `87` on `/compare`), where `waitForStreamingSettled(page)` and `#main-content` scoping had only been applied to the `/product/...` block.
- **Follow-up fix**: Applied `waitForStreamingSettled(page)` and `#main-content` scoping to those two remaining assertions in `tests/e2e/discovery.spec.ts`.
- **Pending confirmation**: Wait for the fresh GitHub Actions runs on the follow-up commit to confirm all `push` and `pull_request` workflows complete green before merging PR #1.

## 5. Remaining Notes

1. **Local Docker daemon**: `com.docker.service` remained stopped on this workstation; container build and Trivy verification were confirmed via GitHub Actions instead of local Docker.
2. **Non-blocking CI runner deprecation warnings**: GitHub Actions warns that `actions/checkout@v4`, `actions/setup-node@v4`, `docker/setup-buildx-action@v3`, `docker/build-push-action@v6`, and `gitleaks/gitleaks-action@v2` target Node.js 20 while runners force Node.js 24. Track as a future workflow maintenance update.
