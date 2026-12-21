# Dapper Drop — Entity Relationship Diagram (ERD)

This ERD covers normalized PostgreSQL tables across Identity, Catalogue, Reviews/Feedback, Marketplace, Pricing History, User Activity, Administration, Automation/Alerts, and Content.

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "1:1 onboarding"
    AUTH_USERS ||--o{ USER_ROLES : "RBAC grants"
    AUTH_USERS ||--|| USER_PREFERENCES : "1:1 preferences"
    AUTH_USERS ||--|| USER_NOTIFICATION_PREFERENCES : "1:1 alert prefs"
    AUTH_USERS ||--o{ SAVED_PRODUCTS : "bookmarks"
    AUTH_USERS ||--o{ RECENTLY_VIEWED : "views"
    AUTH_USERS ||--o{ SEARCH_HISTORY : "searches"
    AUTH_USERS ||--o{ NOTIFICATIONS : "receives"
    AUTH_USERS ||--o{ USER_PUSH_SUBSCRIPTIONS : "registers push"
    AUTH_USERS ||--o{ ACCOUNT_DELETION_REQUESTS : "requests removal"

    CATEGORIES ||--o{ CATEGORIES : "parent hierarchy"
    BRANDS ||--o{ PRODUCTS : "produces"
    CATEGORIES ||--o{ PRODUCTS : "primary category"
    PRODUCTS ||--o{ PRODUCT_VARIANTS : "variants"
    PRODUCTS ||--o{ PRODUCT_IMAGES : "images"
    PRODUCTS ||--o{ EXTERNAL_PRODUCT_REVIEWS : "attributed reviews"
    PRODUCTS ||--o{ DAPPER_DROP_PRODUCT_FEEDBACK : "member fit notes"
    AUTH_USERS ||--o{ DAPPER_DROP_PRODUCT_FEEDBACK : "writes feedback"
    PRODUCTS ||--o{ PRODUCT_TAGS : "tags"
    PRODUCTS ||--o{ PRODUCT_CATEGORIES : "multi-category"
    CATEGORIES ||--o{ PRODUCT_CATEGORIES : "mapped"

    MARKETPLACES ||--o{ EXTERNAL_PRODUCT_IDENTIFIERS : "tracks"
    PRODUCTS ||--o{ EXTERNAL_PRODUCT_IDENTIFIERS : "linked"
    MARKETPLACES ||--o{ MARKETPLACE_CATEGORIES : "feeds"
    CATEGORIES ||--o{ MARKETPLACE_CATEGORIES : "maps to"

    PRODUCTS ||--o{ PRODUCT_OFFERS : "retailer offers"
    MARKETPLACES ||--o{ PRODUCT_OFFERS : "hosts"

    PRODUCT_OFFERS ||--o{ PRICE_HISTORY : "append-only"
    PRODUCT_OFFERS ||--o{ STOCK_HISTORY : "append-only"
    PRODUCT_OFFERS ||--o{ DEAL_EVENTS : "emits"

    AUTOMATION_JOB_RUNS ||--o{ FAILED_SYNC_JOBS : "dead-letters on exhaustion"
    MARKETPLACES ||--o{ FAILED_SYNC_JOBS : "sync target"
    PRODUCTS ||--o{ NOTIFICATIONS : "deal context"
    PRODUCT_OFFERS ||--o{ NOTIFICATIONS : "offer context"

    PRODUCTS ||--o{ SAVED_PRODUCTS : "saved"
    PRODUCTS ||--o{ PRODUCT_VIEW_EVENTS : "viewed"
    PRODUCTS ||--o{ OUTBOUND_CLICKS : "attributed"
    PRODUCT_OFFERS ||--o{ OUTBOUND_CLICKS : "target offer"
    CATEGORIES ||--o{ OUTBOUND_CLICKS : "category attribution"
    MARKETPLACES ||--o{ AFFILIATE_CONVERSIONS : "reports"
    PRODUCT_OFFERS ||--o{ AFFILIATE_CONVERSIONS : "matches"
    OUTBOUND_CLICKS ||--o{ AFFILIATE_CONVERSIONS : "reconciles"

    ARTICLE_CATEGORIES ||--o{ ARTICLES : "groups"
    ARTICLES ||--o{ ARTICLE_RELATED_PRODUCTS : "references"
    PRODUCTS ||--o{ ARTICLE_RELATED_PRODUCTS : "featured in"
```

## Storage Buckets

| Bucket                | Public Read | Write / Delete              | Size Limit | Allowed MIME Types                                    |
| --------------------- | ----------- | --------------------------- | ---------- | ----------------------------------------------------- |
| `product-uploads`     | Yes         | Admin / `service_role` only | 5 MB       | `image/jpeg`, `image/png`, `image/webp`, `image/avif` |
| `brand-assets`        | Yes         | Admin / `service_role` only | 2 MB       | `image/svg+xml`, `image/png`, `image/webp`            |
| `promotional-banners` | Yes         | Admin / `service_role` only | 5 MB       | `image/jpeg`, `image/png`, `image/webp`               |
| `editorial-media`     | Yes         | Admin / `service_role` only | 5 MB       | `image/jpeg`, `image/png`, `image/webp`               |
| `category-artwork`    | Yes         | Admin / `service_role` only | 5 MB       | `image/jpeg`, `image/png`, `image/webp`, `image/avif` |
