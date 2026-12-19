# Deal Lifecycle, Scheduled Sync & Notification Automation Operations Guide

This runbook documents Phase 08 operational contracts for **Dapper Drop** (`https://dapperdrop.online`): offer lifecycle transitions, approved source rules, freshness degradation, serverless cron synchronization, failure recovery, deal classification, price history disclosures, and transactional alert delivery.

---

## 1. Architecture Overview (Serverless Scheduling)

Dapper Drop **does not depend on a permanently running Node.js background process**. Automated synchronization and housekeeping run cleanly through stateless scheduled triggers invoking authenticated Next.js App Router endpoints:

1. **Trigger Layer (`supabase/functions/scheduled-sync/index.ts` & Supabase Cron / External Cron)**:
   - Verifies incoming requests using constant-time Bearer `CRON_SECRET` validation (`>= 32` characters).
   - Forwards requests with `x-trigger-source: EDGE_FUNCTION` (or `CRON`) and deterministic `x-idempotency-key` slot keys to Next.js App Router handlers.
2. **Authenticated Next.js Cron Handlers**:
   - `POST /api/cron/sync`: Runs `runReliableScheduledSync()` for `INITIAL_FULL` or `SCHEDULED_DELTA` syncs and optionally drains verified notification deliveries.
   - `POST /api/cron/lifecycle`: Runs `runDealLifecycleSweep()` to mark expired offers, degrade stale offers, and queue expiry reminders (`<= 48h` remaining on verified active offers).
   - `POST /api/cron/notifications`: Runs `dispatchQueuedEmailNotifications()` via configured transactional SMTP.
   - All cron handlers fail closed via `verifyCronAuthorization()` (`src/lib/auth/cron.ts`) using SHA-256 constant-time digest comparison (`timingSafeEqual`).

### Sync Frequency Schedule

| Job Name                             | Schedule (`pg_cron` / Trigger) | Target Endpoint           | Responsibility                                                                                       |
| ------------------------------------ | ------------------------------ | ------------------------- | ---------------------------------------------------------------------------------------------------- |
| `verified-notification-dispatch`     | `*/15 * * * *` (Every 15 min)  | `/api/cron/notifications` | Dispatches queued transactional alert emails with exponential retry delays and unsubscribe headers   |
| `scheduled-delta-sync`               | `*/30 * * * *` (Every 30 min)  | `/api/cron/sync`          | Polls Flipkart Delta Feeds, detects selling price / MRP transitions, updates verified stock statuses |
| `deal-lifecycle-and-freshness-sweep` | `15 * * * *` (Hourly at :15)   | `/api/cron/lifecycle`     | Marks lapsed offers `EXPIRED`, degrades stale offers to `NEEDS_VERIFICATION`, queues 48h reminders   |
| `full-catalog-reconciliation`        | `30 2 * * *` (Daily 02:30 UTC) | `/api/cron/sync`          | Executes `INITIAL_FULL` category reconciliation across active partner feeds                          |

---

## 2. Approved Source Restrictions

- All automated product, price, and availability updates originate **exclusively** from registered `MarketplaceProvider` adapters (`FlipkartAffiliateProvider` via official HTTPS affiliate APIs) or authenticated Admin CMS manual entries (`/admin/products`).
- Unapproved storefront HTML scraping, headless browser crawling, CAPTCHA circumvention, and synthetic price/stock fabrication remain strictly forbidden (`AGENTS.md`).
- Development-only mock entries (`MockDevMarketplaceProvider`) are flagged `is_demo = true`, remain filtered out of live storefront discovery, and **never trigger user notifications**.

---

## 3. Offer Lifecycle, Price & Stock Semantics

### Offer Lifecycle States (`public.deal_lifecycle_status`)

- Product visibility (`products.publishing_status`: `DRAFT` | `PUBLISHED` | `ARCHIVED`) is maintained **independently** from individual retailer offer availability (`product_offers.deal_status`):
  - `ACTIVE`: Offer is live, non-expired, and within its verification window.
  - `EXPIRED`: `offer_expiry <= now()`. Cannot be purchased via `/go/[offerId]` (`410`).
  - `PAUSED`: Manually paused by merchandising team (`is_active = false` or `deal_status = 'PAUSED'`).
  - `UNAVAILABLE`: Partner API explicitly reported discontinuation or unavailability.
  - `NEEDS_VERIFICATION`: Offer verification window elapsed or upstream checks failed repeatedly.

### Freshness & Stale Degradation Rules

- Default freshness threshold: **`DEFAULT_STALE_AFTER_HOURS = 24` hours** (`product_offers.stale_after_hours`, configurable per offer `1..720h`).
- Each successful verification sets `last_checked_at = fetchedAt` and `verified_until = fetchedAt + stale_after_hours`.
- Both database sweeps (`sweepStaleOffersDb`) and runtime evaluation (`resolveEffectiveOfferLifecycle`) enforce conservative degradation:
  - When `now() > verified_until` or `now() - last_checked_at > stale_after_hours`, the offer transitions to `NEEDS_VERIFICATION` and its storefront stock badge degrades to **`UNKNOWN`** (`"Verification pending"`).
  - Stale/unverified offers stop displaying `"Best Deal"` or `"Verified Price Cut"` claims until refreshed cleanly.

### Price Comparison & Duplicate Prevention

- Comparisons convert numeric decimals into exact integer minor units (`toIntegerMinorUnits`) before evaluating changes via `evaluateDealPriceTransition()`:
  - **Initial**: Records `INITIAL`.
  - **Price Reduction**: Records `PRICE_DROP` in `price_history` and emits `PRICE_DROP` in `deal_events`.
  - **Price Increase**: Records `PRICE_INCREASE` in `price_history` and emits `PRICE_INCREASE` in `deal_events`.
  - **MRP Change Only**: Records `MRP_CHANGE` in `price_history` without emitting spurious price-drop alerts.
  - **Unchanged Re-sync**: Returns `NO_CHANGE` (`shouldRecordHistory: false`), preventing duplicate `price_history` rows.

### Conservative Stock Policy

- Upstream stock checks map strictly to `IN_STOCK`, `OUT_OF_STOCK`, or `UNKNOWN`.
- Missing stock attributes, API timeouts, HTTP `5xx`, or authentication errors **never** mark an offer `OUT_OF_STOCK`:
  - `resolveNextStockTransition({ apiCheckSucceeded: false })` and database `CHECK (api_check_succeeded OR new_status = 'UNKNOWN')` force `UNKNOWN`.
  - `recordFailedOfferVerification()` increments `failure_streak`, sets `deal_status = 'NEEDS_VERIFICATION'`, sets `stock_status = 'UNKNOWN'`, and logs an immutable `stock_history` entry with `api_check_succeeded = false`.

---

## 4. Deal Classification Labels & Price History Integrity

### Classification Rules (`classifyDealLabels`)

Labels are rendered only on live non-fixture listings (`isFixture: false`) when backed by verified data or explicit admin metadata (`products.editorial_labels`):

- `Editor's Pick`: Admin checked `EDITORS_PICK`.
- `Best Deal`: Admin checked `BEST_DEAL`, or verified active & `in_stock` with discount `>= 35%`.
- `Trending`: `trendingScore >= 3` (derived from real view/save/click activity) or `featuredStatus === 'TRENDING'`.
- `Price Drop`: Verified active listing with a `PRICE_DROP` deal event within the past 7 days.
- `Budget Pick`: Verified active listing priced at `<= ₹1,999` (`199_900` minor units).
- `New Arrival`: Published within the past 14 days.
- `Limited Offer`: Admin checked `LIMITED_OFFER`, or verified active offer expiring within 72 hours.

### Price History Window Disclosures (`summarizePriceHistory`)

- Both `/history` and `/product/[slug]` display the exact tracked observation count and date span (`coverageSummary`).
- Window lows are highlighted **only** when history meets both thresholds: `>= 5` timestamped observations spanning `>= 14` days (`MIN_OBSERVATIONS_FOR_WINDOW_LOW`, `MIN_COVERAGE_DAYS_FOR_WINDOW_LOW`). Shorter spans surface an explicit insufficient-history disclosure and never claim an unverified "all-time lowest price".

---

## 5. Job Reliability, Idempotency & Failure Recovery

### Idempotency & Retry Policy

- `automation_job_runs` enforces a partial unique index on non-null `idempotency_key` values so duplicate cron invocations skip safely (`duplicate: true`).
- `withRetry()` (`src/services/retry.service.ts`) executes transient upstream calls using bounded attempts, exponential backoff + jitter (`calculateExponentialBackoffMs`), and per-attempt `AbortController` timeouts. Non-transient `ValidationError` / `ConfigurationError` / `NotFoundError` terminate retries immediately.

### Dead-Letter Queue & Repeated Failure Alerting

- Exhausted sync runs persist their full sanitized request payload into `failed_sync_jobs` (`status = 'DEAD_LETTERED'` or `'PENDING_RETRY'`) and update `automation_job_runs.status = 'DEAD_LETTERED'`.
- Whenever failed sync runs in the trailing 24h reach `>= 2` (`REPEATED_FAILURE_ALERT_THRESHOLD`), an entry is logged in `operational_alerts` (`severity = 'CRITICAL'`).
- Administrators inspect, retry (`retryDeadLetterSyncJob`), dismiss (`DISMISS_FAILED_JOB`), and acknowledge/resolve alerts (`RESOLVE_ALERT`) directly inside **`/admin/automation`** (`/api/admin/automation`) with full audit logging in `admin_audit_logs`.

---

## 6. Transactional Notifications & Unsubscribe Controls

- Supported alert types (`notifications.notification_type`): `PRICE_DROP_ALERT`, `BACK_IN_STOCK`, `NEW_DEAL_ALERT`, `SAVED_PRODUCT_UPDATE`, `DEAL_EXPIRY_REMINDER`.
- **Verified-Deal Gate**: `queueVerifiedDealNotifications()` aborts immediately unless `publishingStatus === 'PUBLISHED'`, `isDemo === false`, `dealStatus === 'ACTIVE'`, and the offer is inside its freshness window (`isVerifiedFresh === true`).
- **Delivery Channels**:
  - **Email (Primary Active Channel)**: Rendered with reusable responsive HTML/plain-text templates (`src/services/notification-templates.ts`) linking to `/go/[offerId]` and dispatched via `NodemailerSmtpProvider` (`SMTP_*` server env vars) with up to 3 exponential retry attempts (`attempt_count`, `next_retry_at`, `sent_at`, `failure_reason`).
  - **Web Push (Future Channel Ready)**: Subscriptions are modeled in `user_push_subscriptions` behind `PushNotificationProvider` (`NoopFuturePushProvider`), activated cleanly once VAPID push keys are added in a future phase.
- **Opt-In & One-Click Unsubscribe**:
  - Users control granular alert types, minimum discount percent, UTC quiet hours, push readiness, and a master `unsubscribedAll` switch at `/account/privacy`.
  - Every alert email includes a tamper-resistant HMAC-SHA256 unsubscribe link (`/notifications/unsubscribe?token=...` & `/api/notifications/unsubscribe`) capable of opting out of a single alert type or all alerts without exposing account secrets.
