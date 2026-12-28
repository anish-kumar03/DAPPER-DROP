export type DepartmentSlug = "menswear" | "essentials" | "footwear" | "deal-discovery";

export type StorefrontDepartment = "clothing" | "shoes" | "accessories" | "grooming";

export type StockStatus = "in_stock" | "low_stock" | "out_of_stock" | "unknown";

export type SortOption =
  | "featured"
  | "recommended"
  | "newest"
  | "price_asc"
  | "price_desc"
  | "discount_desc"
  | "popular"
  | "trending";

export type CurrencyCode = "INR" | "USD";

export interface DepartmentDefinition {
  readonly slug: DepartmentSlug;
  readonly name: string;
  readonly tagline: string;
  readonly description: string;
  readonly highlights: readonly string[];
}

export interface CategorySubcategory {
  readonly slug: string;
  readonly name: string;
  readonly href: string;
  readonly description: string;
}

export interface StorefrontCategoryGroup {
  readonly slug: StorefrontDepartment;
  readonly name: string;
  readonly href: string;
  readonly summary: string;
  readonly campaignImage: string;
  readonly campaignAlt: string;
  readonly subcategories: readonly CategorySubcategory[];
}

export interface CatalogProductFixture {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly brand: string;
  readonly brandSlug: string;
  readonly department: StorefrontDepartment;
  readonly subcategory: string;
  readonly subcategoryLabel: string;
  readonly originalPriceMinor: number;
  readonly salePriceMinor: number;
  readonly currency: CurrencyCode;
  readonly dealLabel: string;
  readonly stockStatus: StockStatus;
  readonly fixtureRating: number | null;
  readonly fixtureRatingCount: number | null;
  readonly retailerLabel: string;
  readonly externalUrl: string;
  readonly sizes: readonly string[];
  readonly highlights: readonly string[];
  readonly tags: readonly string[];
  readonly isTodaysBest: boolean;
  readonly isRecentlyAdded: boolean;
  readonly isFixture: true;
}

export interface BrandFixture {
  readonly slug: string;
  readonly name: string;
  readonly specialty: string;
  readonly department: StorefrontDepartment;
  readonly originLabel: string;
  readonly activeFixtureCount: number;
  readonly isFixture: true;
}

export interface EditorialCollection {
  readonly id: string;
  readonly title: string;
  readonly eyebrow: string;
  readonly description: string;
  readonly href: string;
  readonly imageSrc: string;
  readonly imageAlt: string;
  readonly ctaLabel: string;
}

export type HomepageSectionKey =
  | "hero"
  | "shop-by-category"
  | "todays-best-deals"
  | "trending-shirts"
  | "tees-and-essentials"
  | "bottoms"
  | "shoes-and-sneakers"
  | "formal-footwear"
  | "accessories"
  | "grooming"
  | "budget-collections"
  | "featured-brands"
  | "recently-added"
  | "editorial-collections"
  | "newsletter";

export interface HomepageSectionConfig {
  readonly id: HomepageSectionKey;
  readonly order: number;
  readonly enabled: boolean;
  readonly eyebrow?: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly ctaLabel?: string;
  readonly ctaHref?: string;
  readonly maxItems?: number;
}

export interface IntegrationCapabilities {
  readonly supabaseConfigured: boolean;
  readonly flipkartAffiliateConfigured: boolean;
  readonly smtpConfigured: boolean;
  readonly smsConfigured: boolean;
  readonly analyticsConfigured: boolean;
  readonly cronSecretConfigured: boolean;
  readonly monitoringConfigured: boolean;
}

export interface HealthReport {
  readonly status: "ok";
  readonly service: "dapper-drop";
  readonly environment: "development" | "test" | "production";
  readonly timestamp: string;
  readonly capabilities: IntegrationCapabilities;
}

export type DatabaseConnectivityStatus = "connected" | "unreachable" | "unconfigured";

export interface ReadinessReport {
  readonly status: "ready" | "degraded" | "not_configured";
  readonly service: "dapper-drop";
  readonly environment: "development" | "test" | "production";
  readonly timestamp: string;
  readonly database: DatabaseConnectivityStatus;
  readonly dbLatencyMs: number | null;
  readonly capabilities: IntegrationCapabilities;
}
