// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError, UnauthorizedError } from "@/utils/errors";

const mockAuthSession = vi.hoisted(() => ({
  requireAdminApiContext: vi.fn(),
  getOptionalAuthContext: vi.fn(),
}));

const mockSupabaseServer = vi.hoisted(() => ({
  createSupabaseServerClient: vi.fn(),
  isSupabaseAuthConfigured: vi.fn(() => true),
}));

const mockAdminRepo = vi.hoisted(() => ({
  getAdminDashboardMetrics: vi.fn(),
  getAdminPhase10AnalyticsReport: vi.fn(),
}));

const mockMonetizationService = vi.hoisted(() => ({
  getAdminMonetizationWorkspace: vi.fn(),
  saveMonetizationSettingsWithAudit: vi.fn(),
  saveAdSlotWithAudit: vi.fn(),
  reconcileAffiliateConversionWithAudit: vi.fn(),
}));

const mockRedirectService = vi.hoisted(() => ({
  resolveAndTrackOutboundOffer: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => mockAuthSession);
vi.mock("@/lib/db/supabase-server", () => mockSupabaseServer);
vi.mock("@/repositories", () => ({ adminRepository: mockAdminRepo }));
vi.mock("@/services/monetization.service", () => mockMonetizationService);
vi.mock("@/services/outbound-redirect.service", () => mockRedirectService);

import { GET as analyticsGet } from "@/app/api/admin/analytics/route";
import {
  GET as monetizationGet,
  POST as monetizationPost,
  PUT as monetizationPut,
} from "@/app/api/admin/monetization/route";
import { POST as visitPost } from "@/app/api/analytics/visit/route";
import { GET as outboundGoGet } from "@/app/go/[offerId]/route";

describe("Phase 10 Analytics, Monetization & /go Attribution API Routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthSession.getOptionalAuthContext.mockResolvedValue(null);
    mockSupabaseServer.isSupabaseAuthConfigured.mockReturnValue(true);
    mockSupabaseServer.createSupabaseServerClient.mockResolvedValue({
      from: () => ({
        insert: async () => ({ error: null }),
      }),
    });
  });

  it("enforces consentGranted=true on /api/analytics/visit and inserts clean consented telemetry", async () => {
    const rejected = await visitPost(
      new Request("http://localhost:3000/api/analytics/visit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          visitorTokenHash: "dd_test_visitor_two",
          pagePath: "/deals",
          acquisitionChannel: "direct",
          consentGranted: false,
        }),
      }),
    );
    expect(rejected.status).toBe(400);

    const accepted = await visitPost(
      new Request("http://localhost:3000/api/analytics/visit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          visitorTokenHash: "dd_test_visitor_two",
          pagePath: "/men/clothing/shirts",
          utmSource: "google",
          utmMedium: "cpc",
          utmCampaign: "shirts_q4",
          acquisitionChannel: "paid_search",
          isReturning: false,
          consentGranted: true,
        }),
      }),
    );
    expect(accepted.status).toBe(200);
    const body = (await accepted.json()) as { ok: boolean; recorded: boolean };
    expect(body.ok).toBe(true);
    expect(body.recorded).toBe(true);
  });

  it("passes parsed consent cookie and attribution URL cleanly through /go/[offerId]", async () => {
    mockRedirectService.resolveAndTrackOutboundOffer.mockResolvedValue({
      status: "REDIRECT",
      destinationUrl:
        "https://www.flipkart.com/shirt/p/itm1?affid=dapper&affExtParam1=paid_search_google_winter",
      offerId: "50000000-0000-4000-8000-000000000001",
      productId: "40000000-0000-4000-8000-000000000001",
      marketplaceName: "Flipkart",
      productTitle: "Oxford Shirt",
    });

    const res = await outboundGoGet(
      new Request(
        "http://localhost:3000/go/50000000-0000-4000-8000-000000000001?src=%2Fdeals&ch=paid_search&utm_campaign=winter&aid=paid_search_google_winter",
        {
          headers: {
            cookie:
              "dd_consent_v1=%7B%22version%22%3A1%2C%22essential%22%3Atrue%2C%22analytics%22%3Atrue%2C%22advertising%22%3Afalse%2C%22decided%22%3Atrue%7D",
            referer: "https://dapperdrop.online/deals",
          },
        },
      ),
      { params: Promise.resolve({ offerId: "50000000-0000-4000-8000-000000000001" }) },
    );

    expect(res.status).toBe(302);
    expect(mockRedirectService.resolveAndTrackOutboundOffer).toHaveBeenCalledWith(
      expect.objectContaining({
        offerId: "50000000-0000-4000-8000-000000000001",
        consentGranted: true,
        requestUrl: expect.stringContaining("utm_campaign=winter"),
      }),
    );
  });

  it("blocks non-admin access on /api/admin/analytics and /api/admin/monetization and returns admin reports cleanly", async () => {
    mockAuthSession.requireAdminApiContext.mockRejectedValueOnce(
      new UnauthorizedError("Auth required."),
    );
    const anonAnalytics = await analyticsGet();
    expect(anonAnalytics.status).toBe(401);

    mockAuthSession.requireAdminApiContext.mockRejectedValueOnce(
      new ForbiddenError("Admin role required."),
    );
    const userMonetization = await monetizationGet();
    expect(userMonetization.status).toBe(403);

    mockAuthSession.requireAdminApiContext.mockResolvedValue({
      userId: "90000000-0000-4000-8000-000000000001",
    });
    mockAdminRepo.getAdminDashboardMetrics.mockResolvedValue({ totalProducts: 10 });
    mockAdminRepo.getAdminPhase10AnalyticsReport.mockResolvedValue({
      windowDays: 30,
      dailyVisitors: 12,
      clickThroughRatePercent: 4.5,
    });

    const okAnalytics = await analyticsGet(
      new Request("http://localhost:3000/api/admin/analytics?days=30"),
    );
    expect(okAnalytics.status).toBe(200);
    const analyticsPayload = (await okAnalytics.json()) as {
      ok: boolean;
      report: { clickThroughRatePercent: number };
    };
    expect(analyticsPayload.report.clickThroughRatePercent).toBe(4.5);

    mockMonetizationService.saveMonetizationSettingsWithAudit.mockResolvedValue({
      id: "default",
      adsense_enabled: true,
    });
    const savedSettings = await monetizationPut(
      new Request("http://localhost:3000/api/admin/monetization", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "SAVE_SETTINGS",
          settings: {
            adsenseEnabled: true,
            adsensePublisherId: "ca-pub-1234567890123456",
            sponsoredPlacementsEnabled: true,
            defaultAffiliateDisclosure:
              "Approved affiliate disclosure message covering commission attribution clearly.",
          },
        }),
      }),
    );
    expect(savedSettings.status).toBe(200);

    mockMonetizationService.reconcileAffiliateConversionWithAudit.mockResolvedValue({
      id: "10000000-0000-4000-8000-000000000099",
      conversion_status: "APPROVED",
    });
    const reconciled = await monetizationPost(
      new Request("http://localhost:3000/api/admin/monetization", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          marketplaceId: "30000000-0000-4000-8000-000000000001",
          externalOrderRef: "OD123456789",
          conversionStatus: "APPROVED",
          orderAmountMinor: 149900,
          commissionMinor: 8900,
        }),
      }),
    );
    expect(reconciled.status).toBe(201);
  });
});
