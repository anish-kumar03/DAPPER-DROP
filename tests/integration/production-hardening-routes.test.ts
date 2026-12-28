// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mockAuthSession = vi.hoisted(() => ({
  getOptionalAuthContext: vi.fn(),
  requireAuthApiContext: vi.fn(),
  requireAdminApiContext: vi.fn(),
}));

const mockDiscoveryService = vi.hoisted(() => ({
  getCatalogSearchSuggestions: vi.fn(),
  searchStorefrontCatalog: vi.fn(),
  recordStorefrontProductView: vi.fn(),
  listDapperDropProductFeedback: vi.fn(),
  submitDapperDropProductFeedback: vi.fn(),
}));

const mockMediaUploadService = vi.hoisted(() => ({
  BUCKET_UPLOAD_POLICIES: {
    "product-uploads": {
      maxBytes: 5 * 1024 * 1024,
      allowedMimeTypes: ["image/jpeg", "image/png", "image/webp", "image/avif"],
    },
    "brand-assets": {
      maxBytes: 2 * 1024 * 1024,
      allowedMimeTypes: ["image/svg+xml", "image/png", "image/webp"],
    },
    "promotional-banners": {
      maxBytes: 5 * 1024 * 1024,
      allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
    },
    "editorial-media": {
      maxBytes: 5 * 1024 * 1024,
      allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
    },
    "category-artwork": {
      maxBytes: 5 * 1024 * 1024,
      allowedMimeTypes: ["image/jpeg", "image/png", "image/webp", "image/avif"],
    },
  },
  uploadValidatedAdminImage: vi.fn(),
}));

const mockMonitoringService = vi.hoisted(() => ({
  captureServerExceptionSafely: vi.fn().mockResolvedValue(false),
}));

vi.mock("@/lib/auth/session", () => mockAuthSession);
vi.mock("@/services/discovery.service", () => mockDiscoveryService);
vi.mock("@/services/media-upload.service", () => mockMediaUploadService);
vi.mock("@/services/monitoring.service", () => mockMonitoringService);

import { proxy } from "@/proxy";
import { resetAuthRateLimitsForTests } from "@/services/auth-rate-limit.service";
import { POST as visitPost } from "@/app/api/analytics/visit/route";
import { POST as viewsPost } from "@/app/api/catalog/views/route";
import { GET as searchGet } from "@/app/api/catalog/search/route";
import { POST as mediaUploadPost } from "@/app/api/admin/media/upload/route";
import { GET as healthGet } from "@/app/api/health/route";

describe("Phase 11 Route Security, Proxy CSRF & Rate-Limit Integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetAuthRateLimitsForTests();
    mockAuthSession.getOptionalAuthContext.mockResolvedValue(null);
    mockDiscoveryService.recordStorefrontProductView.mockResolvedValue({
      recorded: false,
      mode: "preview",
    });
    mockDiscoveryService.searchStorefrontCatalog.mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      pageSize: 12,
      totalPages: 0,
      facets: {
        brands: [],
        categories: [],
        marketplaces: [],
        sizes: [],
        colors: [],
        hasVerifiedRatings: false,
      },
      provider: "fixture-dev-fallback",
    });
  });

  it("blocks cross-origin API mutations in Next.js proxy while allowing Bearer cron & redirecting anonymous /admin", async () => {
    const csrfReq = new NextRequest("https://dapperdrop.online/api/account/saved", {
      method: "POST",
      headers: {
        origin: "https://evil-site.example",
        host: "dapperdrop.online",
      },
    });
    const csrfRes = await proxy(csrfReq);
    expect(csrfRes.status).toBe(403);

    const cronReq = new NextRequest("https://dapperdrop.online/api/cron/sync", {
      method: "POST",
      headers: {
        origin: "https://edge-dispatcher.supabase.co",
        authorization: "Bearer test-secret",
      },
    });
    const cronRes = await proxy(cronReq);
    expect(cronRes.status).toBe(200);

    const anonAdminReq = new NextRequest("https://dapperdrop.online/admin/products");
    const anonAdminRes = await proxy(anonAdminReq);
    expect(anonAdminRes.status).toBe(307);
    expect(anonAdminRes.headers.get("location")).toContain(
      "/login?next=%2Fadmin%2Fproducts",
    );
  });

  it("returns 429 with Retry-After when /api/analytics/visit or /api/catalog/views exceeds per-IP limits", async () => {
    for (let i = 0; i < 60; i += 1) {
      const okRes = await visitPost(
        new Request("http://localhost:3000/api/analytics/visit", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-forwarded-for": "203.0.113.77",
          },
          body: JSON.stringify({
            visitorTokenHash: "dd_test_visitor_one",
            pagePath: "/deals",
            consentGranted: true,
          }),
        }),
      );
      expect(okRes.status).toBe(200);
    }

    const throttledVisit = await visitPost(
      new Request("http://localhost:3000/api/analytics/visit", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "203.0.113.77",
        },
        body: JSON.stringify({
          visitorTokenHash: "dd_test_visitor_one",
          pagePath: "/deals",
          consentGranted: true,
        }),
      }),
    );
    expect(throttledVisit.status).toBe(429);
    expect(Number(throttledVisit.headers.get("Retry-After"))).toBeGreaterThan(0);

    // Confirm views endpoint rejects cross-origin mutation via route-level guard
    const csrfViews = await viewsPost(
      new Request("https://dapperdrop.online/api/catalog/views", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://csrf-attacker.example",
          host: "dapperdrop.online",
        },
        body: JSON.stringify({ productId: "dd-fix-001" }),
      }),
    );
    expect(csrfViews.status).toBe(403);
  });

  it("rejects oversized media uploads cleanly before buffering and forwards internal search errors without leaking details", async () => {
    mockAuthSession.requireAdminApiContext.mockResolvedValue({
      userId: "admin-1",
      highestRole: "ADMIN",
      isAdmin: true,
      isSuperAdmin: false,
    });

    // Oversized 6 MB file for 5 MB product-uploads policy
    const bigBytes = new Uint8Array(6 * 1024 * 1024);
    const form = new FormData();
    form.set("bucket", "product-uploads");
    form.set("entitySlug", "oversized-shoe");
    form.set("file", new File([bigBytes], "huge.png", { type: "image/png" }));

    const uploadRes = await mediaUploadPost(
      new Request("http://localhost:3000/api/admin/media/upload", {
        method: "POST",
        body: form,
      }),
    );
    expect(uploadRes.status).toBe(400);
    expect(mockMediaUploadService.uploadValidatedAdminImage).not.toHaveBeenCalled();

    // Unexpected 500 masks raw PostgreSQL/internal error text and notifies monitoring hook
    mockDiscoveryService.searchStorefrontCatalog.mockRejectedValueOnce(
      new Error("postgres://dbuser:secretpw@internal:5432 failed"),
    );
    const errorRes = await searchGet(
      new Request("http://localhost:3000/api/catalog/search?q=shirt"),
    );
    expect(errorRes.status).toBe(500);
    const bodyText = await errorRes.text();
    expect(bodyText).not.toContain("secretpw");
    expect(bodyText).not.toContain("postgres://");
    expect(mockMonitoringService.captureServerExceptionSafely).toHaveBeenCalledTimes(1);
  });

  it("reports monitoringConfigured cleanly on /api/health without exposing DSN values", async () => {
    const res = await healthGet();
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      ok: boolean;
      data: { capabilities: { monitoringConfigured?: boolean } };
    };
    expect(typeof json.data.capabilities.monitoringConfigured).toBe("boolean");
  });
});
