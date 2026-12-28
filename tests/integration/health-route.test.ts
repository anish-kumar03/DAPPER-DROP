import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/health/route";
import { FlipkartAffiliateProvider } from "@/providers/marketplace/flipkart-affiliate.provider";
import { ConfigurationError, ExternalProviderError } from "@/utils/errors";

describe("Health route and provider boundaries", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns 200 OK with boolean capabilities and never leaks secrets", async () => {
    const secretSentinel = "super-secret-value-never-serialize";
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", secretSentinel);
    vi.stubEnv("FLIPKART_AFFILIATE_TOKEN", secretSentinel);
    vi.stubEnv("SMTP_PASS", secretSentinel);
    vi.stubEnv("CRON_SECRET", `${secretSentinel}-padded-32-chars`);

    const response = await GET();
    const rawBody = await response.text();
    const json = JSON.parse(rawBody) as {
      ok: boolean;
      data: {
        status: string;
        service: string;
        capabilities: Record<string, boolean>;
      };
    };

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    expect(json.ok).toBe(true);
    expect(json.data.status).toBe("ok");
    expect(json.data.service).toBe("dapper-drop");
    expect(json.data.capabilities.cronSecretConfigured).toBe(true);
    expect(rawBody).not.toContain(secretSentinel);
  });

  it("fails closed when Flipkart Affiliate credentials are missing", async () => {
    vi.stubEnv("FLIPKART_AFFILIATE_ID", "");
    vi.stubEnv("FLIPKART_AFFILIATE_TOKEN", "");

    const provider = new FlipkartAffiliateProvider();
    expect(provider.isConfigured()).toBe(false);

    await expect(
      provider.searchOffers({ query: "chelsea boots", limit: 10 }),
    ).rejects.toThrow(ConfigurationError);
  });

  it("does not fabricate deals when Flipkart Affiliate adapter is invoked in Phase 01", async () => {
    vi.stubEnv("FLIPKART_AFFILIATE_ID", "demo-id");
    vi.stubEnv("FLIPKART_AFFILIATE_TOKEN", "demo-token");

    const provider = new FlipkartAffiliateProvider();
    expect(provider.isConfigured()).toBe(true);

    await expect(
      provider.searchOffers({ query: "oxford shirt", limit: 10 }),
    ).rejects.toThrow(ExternalProviderError);
  });
});
