# Dapper Drop — PostgreSQL Data Dictionary

All schema objects reside in `public` (and storage buckets in `storage`) and are versioned under `supabase/migrations/`.

## Custom PostgreSQL Enums

| Enum                       | Values                                       | Purpose                                                                       |
| -------------------------- | -------------------------------------------- | ----------------------------------------------------------------------------- |
| `public.app_role`          | `USER`, `EDITOR`, `ADMIN`, `SUPER_ADMIN`     | RBAC role assignment in `user_roles`                                          |
| `public.product_type`      | `AFFILIATE`, `MANUAL`, `OWNED`               | Distinguishes partner feed, curated manual, and first-party products          |
| `public.publishing_status` | `DRAFT`, `PUBLISHED`, `ARCHIVED`             | Controls public visibility across catalog, banners, and editorial content     |
| `public.featured_status`   | `NONE`, `FEATURED`, `TRENDING`, `HERO`       | Placement priority across storefront sections                                 |
| `public.stock_status`      | `IN_STOCK`, `OUT_OF_STOCK`, `UNKNOWN`        | Explicit stock state preventing failed API calls from pretending out-of-stock |
| `public.offer_data_source` | `API_FEED`, `ADMIN_MANUAL`, `PARTNER_EXPORT` | Provenance of offer pricing                                                   |
| `public.offer_sync_status` | `ACTIVE`, `STALE`, `PAUSED`, `ERROR`         | Sync pipeline status                                                          |

## Domain Tables (32 Normalized Tables)

### 1. Identity

| Table                           | Key Columns                                                                                                                                                                 | Security / RLS                                                                                          |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `profiles`                      | `id` (PK -> `auth.users`), `email`, `full_name`, `avatar_url`, `phone_e164`, `email_verified_at`, `phone_verified_at`, `last_sign_in_at`, `deletion_requested_at`, `status` | Users select/update display fields; triggers sync from `auth.users` and lock privileged columns         |
| `account_deletion_requests`     | `id`, `user_id`, `reason`, `status` (`PENDING`/`APPROVED`/`REJECTED`/`COMPLETED`/`CANCELLED`), `requested_at`, `reviewed_by`, `reviewed_at`                                 | Owner SELECT/INSERT (`PENDING`) and cancel (`CANCELLED`) only; trigger locks approvals to admin/service |
| `user_roles`                    | `id`, `user_id`, `role` (`app_role`), `granted_by`                                                                                                                          | Users select own roles; zero user INSERT/UPDATE/DELETE policies                                         |
| `user_preferences`              | `user_id` (PK), `preferred_currency`, `preferred_departments`, `preferred_sizes`, `max_budget_minor`                                                                        | Owner-only SELECT/INSERT/UPDATE                                                                         |
| `user_notification_preferences` | `user_id` (PK), `email_alerts_enabled`, `sms_alerts_enabled`, `weekly_digest_enabled`, `min_discount_percent`, `quiet_hours_start`, `quiet_hours_end`                       | Owner-only SELECT/INSERT/UPDATE                                                                         |

### 2. Catalogue

| Table                | Key Columns                                                                                                                                                    | Notes & Indexes                                                                                     |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `categories`         | `id`, `parent_id`, `slug` (UNIQUE), `name`, `department`, `sort_order`, `is_active`                                                                            | Indexed `(department, sort_order)`                                                                  |
| `brands`             | `id`, `slug` (UNIQUE), `name`, `logo_storage_path`, `website_url`, `is_featured`, `is_active`                                                                  | Indexed `(is_featured, name)`                                                                       |
| `products`           | `id`, `slug` (UNIQUE), `title`, `description`, `brand_id`, `category_id`, `product_type`, `publishing_status`, `featured_status`, `search_vector` (`tsvector`) | GIN FTS index + `pg_trgm` title GIN index + `(publishing_status, featured_status, created_at DESC)` |
| `product_variants`   | `id`, `product_id`, `sku`, `variant_label`, `size_code`, `color_name`, `color_hex`, `attributes`                                                               | Unique `(product_id, sku)`                                                                          |
| `product_images`     | `id`, `product_id`, `variant_id`, `storage_bucket`, `storage_path`, `external_url`, `alt_text`, `sort_order`, `is_primary`, `image_source`                     | Enforces either storage location or `external_url`                                                  |
| `product_tags`       | `id`, `product_id`, `tag`                                                                                                                                      | Unique `(product_id, tag)` + tag B-tree index                                                       |
| `product_categories` | `product_id`, `category_id`, `is_primary`                                                                                                                      | Composite PK `(product_id, category_id)`                                                            |

### 3. Marketplace & Offers

| Table                          | Key Columns                                                                                                                                                                                                                                                                                                                            | Financial & Integrity Rules                                                                                                                                       |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `marketplaces`                 | `id`, `code` (UNIQUE), `name`, `base_url`, `affiliate_program_name`, `is_active`, `sync_enabled`                                                                                                                                                                                                                                       | Public read active rows; admin write                                                                                                                              |
| `external_product_identifiers` | `id`, `product_id`, `marketplace_id`, `external_product_id`, `external_sku`, `canonical_url`                                                                                                                                                                                                                                           | Unique `(marketplace_id, external_product_id)`                                                                                                                    |
| `product_offers`               | `id`, `product_id`, `marketplace_id`, `external_product_id`, `source_product_url`, `affiliate_url`, `selling_price` (`numeric(12,2)`), `mrp` (`numeric(12,2)`), `discount_percent` (generated int), `currency`, `stock_status`, `source_last_updated_at`, `last_checked_at`, `offer_expiry`, `data_source`, `sync_status`, `is_active` | Numeric-safe fixed decimals; `selling_price > 0`; `mrp >= selling_price`; indexed on `selling_price`, `discount_percent`, availability, and `external_product_id` |
| `marketplace_categories`       | `id`, `marketplace_id`, `external_category_id`, `external_category_name`, `category_id`, `feed_endpoint`                                                                                                                                                                                                                               | Unique `(marketplace_id, external_category_id)`                                                                                                                   |

### 4. Pricing & Stock History

| Table           | Key Columns                                                                                                                                 | Invariants                                                                       |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `price_history` | `id`, `offer_id`, `product_id`, `marketplace_id`, `previous_price`, `new_price`, `currency`, `observed_at`, `source_reference`              | **Append-only** trigger blocks `UPDATE` and `DELETE`                             |
| `stock_history` | `id`, `offer_id`, `product_id`, `marketplace_id`, `previous_status`, `new_status`, `observed_at`, `source_reference`, `api_check_succeeded` | **Append-only** trigger; `CHECK (api_check_succeeded OR new_status = 'UNKNOWN')` |
| `deal_events`   | `id`, `offer_id`, `product_id`, `marketplace_id`, `event_type`, `previous_price`, `new_price`, `discount_percent`, `detected_at`            | Public read for published products; admin/service write                          |

### 5. User Activity

| Table               | Key Columns                                                                                                | Security                                           |
| ------------------- | ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `saved_products`    | `id`, `user_id`, `product_id`, `offer_id`, `target_price`, `notes`                                         | Strict owner-only RLS (`auth.uid() = user_id`)     |
| `recently_viewed`   | `id`, `user_id`, `product_id`, `viewed_at`                                                                 | Strict owner-only RLS                              |
| `outbound_clicks`   | `id`, `user_id`, `product_id`, `offer_id`, `marketplace_id`, `session_hash`, `referrer_path`, `clicked_at` | Validated insert; owner/admin select               |
| `search_history`    | `id`, `user_id`, `query_text`, `department_filter`, `result_count`, `searched_at`                          | Strict owner-only RLS                              |
| `platform_feedback` | `id`, `user_id`, `category`, `subject`, `message`, `page_path`, `status`                                   | User/anon insert; owner/admin select; admin update |

### 6. Administration & 7. Content

| Table                   | Key Columns                                                                                                                                                              | Security                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| `banners`               | `id`, `slug`, `title`, `subtitle`, `cta_label`, `cta_href`, `storage_bucket`, `storage_path`, `placement`, `publishing_status`, `sort_order`, `starts_at`, `ends_at`     | Public read `PUBLISHED` only; admin write                                                |
| `homepage_sections`     | `id`, `section_key`, `display_order`, `is_enabled`, `eyebrow`, `title`, `subtitle`, `cta_label`, `cta_href`, `max_items`, `config`                                       | Public read `is_enabled = true`; admin write                                             |
| `notifications`         | `id`, `user_id`, `channel`, `title`, `body`, `metadata`, `status`, `sent_at`, `read_at`                                                                                  | Owner read & mark-read; admin/service insert                                             |
| `sync_logs`             | `id`, `marketplace_id`, `job_name`, `status`, `records_processed`, `records_updated`, `error_summary`, `started_at`, `finished_at`                                       | Admin & `service_role` only                                                              |
| `admin_audit_logs`      | `id`, `actor_user_id`, `action`, `entity_type`, `entity_id`, `payload`, `created_at`                                                                                     | Admin & `service_role` select/insert; **append-only** trigger blocks `UPDATE` / `DELETE` |
| `article_categories`    | `id`, `slug`, `name`, `description`, `sort_order`                                                                                                                        | Public read; admin write                                                                 |
| `articles`              | `id`, `slug`, `title`, `excerpt`, `body_markdown`, `article_category_id`, `cover_storage_bucket`, `cover_storage_path`, `author_id`, `publishing_status`, `published_at` | Public read `PUBLISHED` only; admin write                                                |
| `editorial_collections` | `id`, `slug`, `eyebrow`, `title`, `description`, `cta_label`, `cta_href`, `cover_storage_bucket`, `cover_storage_path`, `publishing_status`, `sort_order`                | Public read `PUBLISHED` only; admin write                                                |
