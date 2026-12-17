export type DepartmentSlug = "menswear" | "essentials" | "footwear" | "deal-discovery";

export type CurrencyCode = "INR" | "USD";

export interface DepartmentDefinition {
  readonly slug: DepartmentSlug;
  readonly name: string;
  readonly tagline: string;
  readonly description: string;
  readonly highlights: readonly string[];
}

export interface IntegrationCapabilities {
  readonly supabaseConfigured: boolean;
  readonly flipkartAffiliateConfigured: boolean;
  readonly smtpConfigured: boolean;
  readonly smsConfigured: boolean;
  readonly analyticsConfigured: boolean;
  readonly cronSecretConfigured: boolean;
}

export interface HealthReport {
  readonly status: "ok";
  readonly service: "dapper-drop";
  readonly environment: "development" | "test" | "production";
  readonly timestamp: string;
  readonly capabilities: IntegrationCapabilities;
}
