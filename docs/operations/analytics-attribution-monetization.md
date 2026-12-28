# Analytics, Attribution & Monetization Guide (Phase 10)

## 1. Google Analytics 4 & Consent Mode Architecture

Dapper Drop (`https://dapperdrop.online`) integrates **Google Analytics 4** through a single centralized event dispatch pipeline (`src/lib/analytics/`):

- **Configuration**: `NEXT_PUBLIC_GA4_MEASUREMENT_ID` (`G-XXXXXXXXXX`), validated via `src/lib/validation/env.schema.ts`.
- **Consent Gate (`src/lib/analytics/consent.ts`)**:
  - Defaults to `analytics: false` and `advertising: false` (`ConsentMode`: `analytics_storage = "denied"`, `ad_storage = "denied"`, `ad_user_data = "denied"`, `ad_personalization = "denied"`).
  - Neither `googletagmanager.com/gtag/js` nor `/api/analytics/visit` fires until the visitor grants analytics consent via `ConsentBanner` or `/cookies`.
- **Tracked Event Catalog (`src/lib/analytics/events.ts`, `src/lib/analytics/tracker.ts`)**:
  1. `page_view`
  2. `view_item_list`
  3. `select_item`
  4. `view_item`
  5. `search`
  6. `add_to_wishlist`
  7. `remove_from_wishlist`
  8. `sign_up`
  9. `login`
  10. `comparison_created`
  11. `outbound_affiliate_click`
  12. `notification_opt_in`
- **Deduplication & PII Scrubbing**: Every event passes through `buildValidatedAnalyticsEvent` (stripping emails, phones, OTPs, IPs, and tokens) and `AnalyticsEventDeduplicator` before emission.

## 2. Attribution, UTM Parameters & Channel Classification

First-party UTM and click-ID capture (`src/lib/analytics/attribution.ts` + `AnalyticsProvider`) classifies sessions into five channels:

| Channel          | Match Criteria                                                                                         |
| ---------------- | ------------------------------------------------------------------------------------------------------ |
| `paid_search`    | `gclid` query param or `utm_medium` matching `cpc`, `ppc`, `paid_search`, `sem`, `google_ads`          |
| `social_media`   | `fbclid` query param, social `utm_medium`, or Meta/Instagram/X/YouTube/Reddit/LinkedIn source/referrer |
| `organic_search` | `utm_medium=organic` or external search engine referrers (`google.*`, `bing.com`, `duckduckgo.com`)    |
| `referral`       | Other external referrers, `utm_source`, or `?ref=` links                                               |
| `direct`         | Direct navigation with no external referrer or campaign params                                         |

### Recommended Campaign UTM Tagging Standards

- **Google Ads (Search)**: `?utm_source=google&utm_medium=cpc&utm_campaign=dd_shirts_in&utm_content=oxford_exact`
- **Meta Ads (Instagram/Facebook)**: `?utm_source=instagram&utm_medium=paid_social&utm_campaign=dd_sneakers_reel&utm_content=court_white`
- **Email Price Alerts**: `?utm_source=dapperdrop_email&utm_medium=referral&utm_campaign=price_drop_alert`

Note: `NEXT_PUBLIC_GOOGLE_ADS_ID` (`AW-XXXXXXXXXX`) and `NEXT_PUBLIC_META_PIXEL_ID` placeholders stay dormant unless configured AND the user explicitly opts into **Advertising** consent.

## 3. Affiliate Click Tracking & Order Reconciliation

- Clicking external CTA links routes cleanly via `/go/[offerId]` (`src/app/go/[offerId]/route.ts` -> `src/services/outbound-redirect.service.ts`).
- `outbound_clicks` records `product_id`, `offer_id`, `marketplace_id`, `category_id`, `source_page`, `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `acquisition_channel`, `attribution_id`, `consent_granted`, `session_hash` (recorded only when analytics consent is granted), and `user_id` (only when authenticated).
- `buildAttributedDestinationUrl` preserves existing approved `affid` parameters without duplicate keys and populates safe non-PII `affExtParam1` sub-tracking on approved Flipkart destination URLs when unassigned.
- Rapid duplicate clicks inside a 5-second window are deduplicated in `resolveAndTrackOutboundOffer` while keeping redirects working.
- **Reconciliation Policy**: Outbound clicks are never treated as completed purchases. Verified partner orders and commissions are recorded exclusively in `affiliate_conversions` via `/admin/monetization` (`POST /api/admin/monetization`) when partner order reports arrive.

## 4. Admin Analytics, Sponsored Labels & Google AdSense Guardrails

- **Admin Analytics Dashboard (`/admin/analytics`)**: Backed by PostgreSQL RPC `get_admin_phase10_analytics_report(days_back)` reporting daily/returning consented visitors, product views, popular categories, top brands, top products, saved deals, search activity, outbound clicks, real CTR %, notification opt-ins/engagement, marketplace/category/product/channel/campaign click splits, and conversion reconciliation totals.
- **Sponsored Content Separation**: `banners`, `editorial_collections`, and `articles` carry explicit `is_sponsored`, `sponsor_name`, and `sponsorship_disclosure` fields surfaced with `<SponsoredBadge />` so paid brand placements remain clearly separated from organic editorial guides.
- **Google AdSense Safety (`src/lib/monetization/adsense-policy.ts`, `/admin/monetization`)**:
  - Disabled globally by default (`monetization_settings.adsense_enabled = false`); never assumes AdSense approval.
  - Restricted strictly by PostgreSQL check constraint and client policy guard to `HOME_INLINE`, `CATEGORY_INLINE`, and `EDITORIAL_INLINE` surfaces.
  - Hard-blocked on `/login`, `/register`, `/verify-otp`, `/auth/*`, `/admin/*`, `/account/*`, `/go/*`, `/search`, `/saved`, `/compare`, and inside modals (`insideModal = true`), and never loads `pagead2.googlesyndication.com` before `advertising` consent is granted.

## 5. Compliance & Legal Routes

- [Affiliate Disclosure](../../src/app/affiliate-disclosure/page.tsx) (`/affiliate-disclosure`)
- [Privacy Policy](../../src/app/privacy/page.tsx) (`/privacy`)
- [Terms of Use](../../src/app/terms/page.tsx) (`/terms`)
- [Cookie & Consent Center](../../src/app/cookies/page.tsx) (`/cookies`)
- [Contact & Grievance Redressal](../../src/app/contact/page.tsx) (`/contact`)
