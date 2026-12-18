# Flipkart Affiliate API Integration Guide

## 1. Official References

- API Overview: `https://affiliate.flipkart.com/api-docs/af_overview.html`
- Product APIs Reference (`v1.1.0` Feeds / `v1.0` Search & Lookup): `https://affiliate.flipkart.com/api-docs/af_prod_ref.html`
- Offer APIs Reference (`v1` Active Offers & Deals of the Day): `https://affiliate.flipkart.com/api-docs/af_offer_ref.html`

## 2. Registration, Eligibility & Unresolved Access Requirements

1. **Account Enrollment**: Apply through the official portal (`https://affiliate.flipkart.com/`) with your verified website property (`https://dapperdrop.online`), Indian tax/KYC details (PAN, payout bank account, GST details where applicable), and category traffic profile.
2. **Program Access & Approval Dependencies (Unresolved Until Issued)**:
   - Generating an API Token requires an active, approved Flipkart Affiliate account (`Affiliate Tools -> API -> API Token`).
   - Flipkart periodically pauses or limits new affiliate sign-ups and API token issuances depending on publisher review queues and category compliance.
   - Until live `FLIPKART_AFFILIATE_ID` and `FLIPKART_AFFILIATE_TOKEN` credentials are approved and configured in the server environment, `/admin/integrations` accurately displays **Disconnected**, and catalogue team members continue operating seamlessly via the **Manual Fallback CMS** (`/admin/products/new`).
   - An isolated **Development Mock Provider** (`MockDevMarketplaceProvider`) exists solely for non-production development and automated verification (`NODE_ENV !== "production"`), marking every fixture `isDemo: true` and `DRAFT` so mock values never pose as genuine live deals.

## 3. Credential Management

Credentials are read strictly server-side behind `import "server-only"` via [`src/config/env.server.ts`](../../src/config/env.server.ts):

| Environment Variable       | HTTP Request Header  | Exposure Rule                                                    |
| -------------------------- | -------------------- | ---------------------------------------------------------------- |
| `FLIPKART_AFFILIATE_ID`    | `Fk-Affiliate-Id`    | Server-only; never included in UI state, URLs returned to client |
| `FLIPKART_AFFILIATE_TOKEN` | `Fk-Affiliate-Token` | Server-only; masked in logger and stripped from API responses    |

## 4. Documented Endpoints & Operational Limits

All API requests execute over HTTPS against `affiliate-api.flipkart.net` (`src/providers/marketplace/flipkart-affiliate.provider.ts`):

| Capability                 | Endpoint Pattern                                           | Notes                                                          |
| -------------------------- | ---------------------------------------------------------- | -------------------------------------------------------------- |
| Product Feed Listing       | `/affiliate/api/<trackingId>.json`                         | Returns `apiGroups.affiliate.apiListings` (`v1.1.0` preferred) |
| Category Product Feed      | `<availableVariants["v1.1.0"].get>`                        | Paginates via `nextUrl` (~500/page); expires after ~10 hours   |
| Category Delta Feed        | `<availableVariants["v1.1.0"].deltaGet>`                   | Incremental changes since prior snapshot                       |
| Keyword Search (`v1.0`)    | `/affiliate/1.0/search.json?query=<q>&resultCount=<1..10>` | Maximum `resultCount` capped at `10` per Flipkart docs         |
| Product ID Lookup (`v1.0`) | `/affiliate/1.0/product.json?id=<productId>`               | Single product detail refresh                                  |
| Active Offers (`v1`)       | `/affiliate/offers/v1/all/json`                            | Active promotional offer campaigns (`allOffersList`)           |
| Deals of the Day (`v1`)    | `/affiliate/offers/v1/dotd/json`                           | Curated Deal of the Day campaigns (`dotdList`)                 |

### Resilience & Rate-Limit Rules

- **Rate Cap**: Pacing guard limits requests to <= **20 calls/sec per affiliate** (`minRequestSpacingMs = 50`). HTTP `429` responses preserve `Retry-After`.
- **URL Expiry**: Handles both HTTP `410 Gone` and expired `validTill` timestamps (`FEED_URL_EXPIRED`), automatically refreshing the feed listing URL once during category/delta syncs.
- **Transient Failures & Partial Batches**: Bounded retries recover temporary `5xx`/network timeouts; malformed individual items increment `records_rejected` (`status = 'PARTIAL'`) without dropping valid entries.
- **No Unapproved Scraping**: Dapper Drop never scrapes Flipkart web pages or circumvents anti-bot protections.

## 5. Normalized Data Mapping

| Flipkart API Field (`productBaseInfoV1` / `categorySpecificInfoV1`) | Dapper Drop Destination Column (`products` / `product_offers` / child tables) | Rule / Guard                                                              |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `productId`                                                         | `external_product_identifiers.external_product_id` & `product_offers`         | Deduplicated cleanly via `(marketplace_id, external_product_id)`          |
| `title`, `productDescription`                                       | `products.title`, `products.description`                                      | Sanitized & bounded                                                       |
| `productBrand`                                                      | `brands` (resolved or created by slug)                                        | Linked via `products.brand_id`                                            |
| `categoryPath`                                                      | `marketplace_categories` -> `categories.id`                                   | Mapped cleanly to Men's Clothing, Shoes, Accessories, or Grooming         |
| `imageUrls` (`800x800`, `400x400`, `unknown`, `default`)            | `product_images` (`image_source = 'PARTNER_FEED'`)                            | Ordered by highest available resolution first                             |
| `maximumRetailPrice.amount`                                         | `product_offers.mrp`                                                          | Fixed `numeric(12,2)`; ignored cleanly if `< selling_price`               |
| `flipkartSpecialPrice.amount` / `flipkartSellingPrice.amount`       | `product_offers.selling_price` & `price_history`                              | Calculated discount uses integer paise math (`offer-pricing.service.ts`)  |
| `productUrl` (clean)                                                | `product_offers.source_product_url`                                           | Stripped of tracking parameters                                           |
| `productUrl` + `affid`                                              | `product_offers.affiliate_url` via `generateAffiliateUrl()`                   | Never double-appends `affid=` parameters                                  |
| `attributes.size`, `attributes.color`                               | `product_variants`                                                            | Size and colour attributes stored cleanly                                 |
| `inStock`                                                           | `product_offers.stock_status` & `stock_history`                               | API errors record `UNKNOWN` (`apiCheckSucceeded = false`)                 |
| `sellerName`                                                        | `product_offers.seller_name`                                                  | Strictly separated; `productRating` remains `null` (no synthetic reviews) |
| `lastUpdated`                                                       | `product_offers.source_last_updated_at`                                       | Parsed to UTC ISO-8601 when supplied                                      |

## 6. Outbound Affiliate Redirects (`/go/[offerId]`)

Outbound retailer clicks route through [`GET /go/[offerId]`](../../src/app/go/%5BofferId%5D/route.ts), backed by [`src/services/outbound-redirect.service.ts`](../../src/services/outbound-redirect.service.ts):

1. Validates UUID `offerId` and queries `product_offers` joined with `products` and `marketplaces`.
2. Rejects inactive, unpublished (`DRAFT`/`ARCHIVED`), demo (`is_demo = true`), or expired (`offer_expiry <= now()`) offers gracefully (`404`/`410`).
3. Enforces exact hostname validation against `marketplaces.allowed_redirect_hosts` (`flipkart.com`, `www.flipkart.com`, `dl.flipkart.com`, `fkrt.it`, `dapperdrop.online`), blocking user-info phishing and open redirects (`400`).
4. Appends an anonymized record (`user_id`, hashed session key, sanitized referrer pathname) into `outbound_clicks` before returning an HTTP `302` redirect with `Cache-Control: no-store`.

## 7. Scheduled Synchronization & Freshness Lifecycle

Ongoing scheduled Delta Feeds (30-minute cadence), daily Full Category reconciliations, stale offer degradation (`24h` default freshness window -> `NEEDS_VERIFICATION` & `UNKNOWN` stock), dead-letter retries, and verified email alerting are documented in [Automation, Sync Schedule & Alerting Guide](../operations/automation-sync-and-alerts.md).
