import { afterEach, describe, expect, it, vi } from "vitest";
import { parseServerEnv } from "@/config/env.server";
import {
  getCanonicalHostRedirectUrl,
  isDemoFixtureFallbackAllowed,
  isMaintenanceExemptPath,
  isMaintenanceModeEnabled,
} from "@/lib/ops/routing";

describe("Phase 12 Production Routing, Maintenance & Env Controls", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("redirects www.dapperdrop.online to canonical HTTPS apex while leaving local/apex untouched", () => {
    const wwwReq = new Request(
      "https://www.dapperdrop.online/men/clothing/shirts?sort=price_asc",
      {
        headers: {
          host: "www.dapperdrop.online",
          "x-forwarded-proto": "https",
        },
      },
    );
    expect(getCanonicalHostRedirectUrl(wwwReq)?.toString()).toBe(
      "https://dapperdrop.online/men/clothing/shirts?sort=price_asc",
    );

    const apexReq = new Request("https://dapperdrop.online/deals", {
      headers: { host: "dapperdrop.online" },
    });
    expect(getCanonicalHostRedirectUrl(apexReq)).toBeNull();

    const localReq = new Request("http://127.0.0.1:3000/deals", {
      headers: { host: "127.0.0.1:3000" },
    });
    expect(getCanonicalHostRedirectUrl(localReq)).toBeNull();
  });

  it("evaluates maintenance mode flag and exempted health/cron/maintenance paths", () => {
    expect(isMaintenanceModeEnabled("true")).toBe(true);
    expect(isMaintenanceModeEnabled(" TRUE ")).toBe(true);
    expect(isMaintenanceModeEnabled("false")).toBe(false);
    expect(isMaintenanceModeEnabled(undefined)).toBe(false);

    expect(isMaintenanceExemptPath("/maintenance")).toBe(true);
    expect(isMaintenanceExemptPath("/api/health")).toBe(true);
    expect(isMaintenanceExemptPath("/api/health/ready")).toBe(true);
    expect(isMaintenanceExemptPath("/api/cron/sync")).toBe(true);
    expect(isMaintenanceExemptPath("/")).toBe(false);
    expect(isMaintenanceExemptPath("/api/catalog/search")).toBe(false);
  });

  it("coerces MAINTENANCE_MODE cleanly in boot server env schema", () => {
    expect(parseServerEnv({}).MAINTENANCE_MODE).toBe(false);
    expect(parseServerEnv({ MAINTENANCE_MODE: "true" }).MAINTENANCE_MODE).toBe(true);
    expect(parseServerEnv({ MAINTENANCE_MODE: "false" }).MAINTENANCE_MODE).toBe(false);
  });

  it("blocks development fixture fallback strictly on canonical HTTPS production deployments", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://dapperdrop.online");
    expect(isDemoFixtureFallbackAllowed()).toBe(false);

    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000");
    expect(isDemoFixtureFallbackAllowed()).toBe(true);

    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://dapperdrop.online");
    expect(isDemoFixtureFallbackAllowed()).toBe(true);
  });
});
