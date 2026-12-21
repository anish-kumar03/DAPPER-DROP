// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mockSupabaseServer = vi.hoisted(() => ({
  isSupabaseAuthConfigured: vi.fn(),
  createSupabasePublicReadClient: vi.fn(),
}));

vi.mock("@/lib/db/supabase-server", () => mockSupabaseServer);

import { GET as readyGet } from "@/app/api/health/ready/route";
import { POST as unsubscribePost } from "@/app/api/notifications/unsubscribe/route";
import { proxy } from "@/proxy";

describe("Phase 12 Readiness Endpoint, Canonical www Redirect & Maintenance Proxy", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSupabaseServer.isSupabaseAuthConfigured.mockReturnValue(false);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns 503 not_configured when Supabase env is absent and 200 ready when query succeeds", async () => {
    const unconfiguredRes = await readyGet();
    expect(unconfiguredRes.status).toBe(503);
    const unconfiguredJson = (await unconfiguredRes.json()) as {
      ok: boolean;
      data: { status: string; database: string };
    };
    expect(unconfiguredJson.ok).toBe(false);
    expect(unconfiguredJson.data.status).toBe("not_configured");
    expect(unconfiguredJson.data.database).toBe("unconfigured");

    mockSupabaseServer.isSupabaseAuthConfigured.mockReturnValue(true);
    mockSupabaseServer.createSupabasePublicReadClient.mockReturnValue({
      from: () => ({
        select: () => ({
          limit: async () => ({ data: [{ id: "m-1" }], error: null }),
        }),
      }),
    });

    const readyRes = await readyGet();
    expect(readyRes.status).toBe(200);
    const readyJson = (await readyRes.json()) as {
      ok: boolean;
      data: { status: string; database: string; dbLatencyMs: number | null };
    };
    expect(readyJson.ok).toBe(true);
    expect(readyJson.data.status).toBe("ready");
    expect(readyJson.data.database).toBe("connected");
    expect(typeof readyJson.data.dbLatencyMs).toBe("number");
  });

  it("returns 503 degraded without leaking internal error text when database query fails", async () => {
    mockSupabaseServer.isSupabaseAuthConfigured.mockReturnValue(true);
    mockSupabaseServer.createSupabasePublicReadClient.mockReturnValue({
      from: () => ({
        select: () => ({
          limit: async () => ({
            data: null,
            error: { message: "secret-db-host:5432 connection refused" },
          }),
        }),
      }),
    });

    const res = await readyGet();
    expect(res.status).toBe(503);
    const raw = await res.text();
    expect(raw).not.toContain("secret-db-host");
    expect(raw).toContain('"database":"unreachable"');
  });

  it("enforces 308 redirect for www.dapperdrop.online and 503 maintenance mode while keeping health probes open", async () => {
    const wwwReq = new NextRequest(
      "https://www.dapperdrop.online/product/oxford-shirt?ref=share",
      { headers: { host: "www.dapperdrop.online" } },
    );
    const wwwRes = await proxy(wwwReq);
    expect(wwwRes.status).toBe(308);
    expect(wwwRes.headers.get("location")).toBe(
      "https://dapperdrop.online/product/oxford-shirt?ref=share",
    );

    vi.stubEnv("MAINTENANCE_MODE", "true");

    const apiMaintRes = await proxy(
      new NextRequest("https://dapperdrop.online/api/catalog/search?q=shirt"),
    );
    expect(apiMaintRes.status).toBe(503);
    expect(apiMaintRes.headers.get("Retry-After")).toBe("300");

    const pageMaintRes = await proxy(
      new NextRequest("https://dapperdrop.online/deals"),
    );
    expect(pageMaintRes.status).toBe(503);

    const healthExemptRes = await proxy(
      new NextRequest("https://dapperdrop.online/api/health/ready"),
    );
    expect(healthExemptRes.status).toBe(200);
  });

  it("returns 400 VALIDATION_ERROR instead of 500 for malformed JSON or invalid token payload on unsubscribe", async () => {
    const badJsonRes = await unsubscribePost(
      new Request("https://dapperdrop.online/api/notifications/unsubscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{not-json",
      }),
    );
    expect(badJsonRes.status).toBe(400);

    const shortTokenRes = await unsubscribePost(
      new Request("https://dapperdrop.online/api/notifications/unsubscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: "short" }),
      }),
    );
    expect(shortTokenRes.status).toBe(400);
  });
});
