// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError, UnauthorizedError } from "@/utils/errors";

const mockAuthSession = vi.hoisted(() => ({
  requireAdminApiContext: vi.fn(),
  getOptionalAuthContext: vi.fn(),
}));

const mockSupabaseServer = vi.hoisted(() => ({
  createSupabaseServerClient: vi.fn(),
}));

const mockRedirectService = vi.hoisted(() => ({
  resolveAndTrackOutboundOffer: vi.fn(),
}));

const mockSyncService = vi.hoisted(() => ({
  getAffiliateIntegrationStatus: vi.fn(),
  runMarketplaceSync: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => mockAuthSession);
vi.mock("@/lib/db/supabase-server", () => mockSupabaseServer);
vi.mock("@/services/outbound-redirect.service", () => mockRedirectService);
vi.mock("@/services/marketplace-sync.service", () => mockSyncService);

import {
  GET as integrationsGet,
  POST as integrationsPost,
} from "@/app/api/admin/integrations/route";
import { GET as outboundGoGet } from "@/app/go/[offerId]/route";

describe("Phase 06 Outbound Redirect (/go/[offerId]) & Admin Integrations API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSupabaseServer.createSupabaseServerClient.mockResolvedValue({});
  });

  it("redirects approved active offers with 302 and no-store cache headers", async () => {
    mockAuthSession.getOptionalAuthContext.mockResolvedValue({
      userId: "90000000-0000-4000-8000-000000000001",
    });
    mockRedirectService.resolveAndTrackOutboundOffer.mockResolvedValue({
      status: "REDIRECT",
      destinationUrl: "https://www.flipkart.com/shirt/p/itm1?affid=dapper123",
      offerId: "50000000-0000-4000-8000-000000000001",
      productId: "40000000-0000-4000-8000-000000000001",
      marketplaceName: "Flipkart",
      productTitle: "Brushed Oxford Shirt",
    });

    const response = await outboundGoGet(
      new Request("http://localhost:3000/go/50000000-0000-4000-8000-000000000001", {
        headers: { referer: "https://dapperdrop.online/deals" },
      }),
      { params: Promise.resolve({ offerId: "50000000-0000-4000-8000-000000000001" }) },
    );

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(
      "https://www.flipkart.com/shirt/p/itm1?affid=dapper123",
    );
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("handles expired (410), unavailable (410), unapproved open redirect (400), and missing (404) offers gracefully", async () => {
    mockAuthSession.getOptionalAuthContext.mockResolvedValue(null);

    mockRedirectService.resolveAndTrackOutboundOffer.mockResolvedValueOnce({
      status: "EXPIRED",
      reason: "This deal offer has expired on Dapper Drop.",
      productSlug: "oxford-shirt",
    });
    const expiredRes = await outboundGoGet(
      new Request("http://localhost:3000/go/50000000-0000-4000-8000-000000000001"),
      { params: Promise.resolve({ offerId: "50000000-0000-4000-8000-000000000001" }) },
    );
    expect(expiredRes.status).toBe(410);
    expect(await expiredRes.text()).toContain("Offer Has Expired");

    mockRedirectService.resolveAndTrackOutboundOffer.mockResolvedValueOnce({
      status: "INVALID_DESTINATION",
      reason: "Destination URL does not match an approved marketplace domain.",
    });
    const blockedRes = await outboundGoGet(
      new Request("http://localhost:3000/go/50000000-0000-4000-8000-000000000001"),
      { params: Promise.resolve({ offerId: "50000000-0000-4000-8000-000000000001" }) },
    );
    expect(blockedRes.status).toBe(400);
    expect(blockedRes.headers.get("location")).toBeNull();

    mockRedirectService.resolveAndTrackOutboundOffer.mockResolvedValueOnce({
      status: "NOT_FOUND",
      reason: "Requested offer does not exist.",
    });
    const missingRes = await outboundGoGet(
      new Request("http://localhost:3000/go/00000000-0000-4000-8000-000000000999"),
      { params: Promise.resolve({ offerId: "00000000-0000-4000-8000-000000000999" }) },
    );
    expect(missingRes.status).toBe(404);
  });

  it("enforces fail-closed RBAC on /api/admin/integrations and never leaks secrets", async () => {
    mockAuthSession.requireAdminApiContext.mockRejectedValueOnce(
      new UnauthorizedError("Authentication is required."),
    );
    const anonRes = await integrationsGet();
    expect(anonRes.status).toBe(401);

    mockAuthSession.requireAdminApiContext.mockRejectedValueOnce(
      new ForbiddenError("Admin role required."),
    );
    const userRes = await integrationsPost(
      new Request("http://localhost:3000/api/admin/integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "DOTD_FEED" }),
      }),
    );
    expect(userRes.status).toBe(403);

    mockAuthSession.requireAdminApiContext.mockResolvedValue({
      userId: "90000000-0000-4000-8000-000000000001",
      roles: ["ADMIN"],
      isAdmin: true,
      isSuperAdmin: false,
      highestRole: "ADMIN",
    });

    mockSyncService.getAffiliateIntegrationStatus.mockResolvedValueOnce({
      providerId: "flipkart-affiliate",
      displayName: "Flipkart Affiliate API",
      connected: true,
      isMockAllowed: true,
      marketplaceId: "30000000-0000-4000-8000-000000000001",
      lastSuccessfulSync: null,
      lastFailedSync: null,
      totals: { imported: 4, updated: 2, rejected: 1 },
      latestSyncErrors: [],
      recentLogs: [],
      mappedCategories: [],
    });

    const okGet = await integrationsGet();
    expect(okGet.status).toBe(200);
    const payloadText = await okGet.text();
    expect(payloadText).not.toContain("FLIPKART_AFFILIATE_TOKEN");
    expect(payloadText).not.toContain("affiliateToken");

    mockSyncService.runMarketplaceSync.mockResolvedValueOnce({
      status: "SUCCEEDED",
      processedCount: 2,
      createdCount: 2,
      updatedCount: 0,
      rejectedCount: 0,
      offersFetched: 0,
      errors: [],
      syncLog: { id: "log-1" },
    });

    const okPost = await integrationsPost(
      new Request("http://localhost:3000/api/admin/integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "CATEGORY_FEED" }),
      }),
    );
    expect(okPost.status).toBe(200);
  });
});
