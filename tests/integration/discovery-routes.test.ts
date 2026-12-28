// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { UnauthorizedError } from "@/utils/errors";

const mockAuthSession = vi.hoisted(() => ({
  getOptionalAuthContext: vi.fn(),
  requireAuthApiContext: vi.fn(),
}));

const mockDiscoveryService = vi.hoisted(() => ({
  searchStorefrontCatalog: vi.fn(),
  getCatalogSearchSuggestions: vi.fn(),
  recordStorefrontProductView: vi.fn(),
  getComparisonCatalogData: vi.fn(),
  listDapperDropProductFeedback: vi.fn(),
  submitDapperDropProductFeedback: vi.fn(),
  resolveCatalogItemsByIds: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => mockAuthSession);
vi.mock("@/services/discovery.service", () => mockDiscoveryService);

import { GET as compareGet } from "@/app/api/catalog/compare/route";
import {
  GET as feedbackGet,
  POST as feedbackPost,
} from "@/app/api/catalog/feedback/route";
import { GET as itemsGet } from "@/app/api/catalog/items/route";
import { GET as searchGet } from "@/app/api/catalog/search/route";
import { POST as viewsPost } from "@/app/api/catalog/views/route";

describe("Phase 07 Catalog Discovery & Feedback API Routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthSession.getOptionalAuthContext.mockResolvedValue(null);
  });

  it("executes composable server-side search and logs user search history when signed in", async () => {
    mockAuthSession.getOptionalAuthContext.mockResolvedValue({
      userId: "90000000-0000-4000-8000-000000000001",
    });
    mockDiscoveryService.searchStorefrontCatalog.mockResolvedValue({
      dataMode: "database",
      items: [],
      totalItems: 0,
      currentPage: 1,
      totalPages: 1,
      pageSize: 20,
      facets: {
        categories: [],
        brands: [],
        marketplaces: [],
        sizes: [],
        colors: [],
        hasRatedProducts: false,
      },
    });

    const response = await searchGet(
      new Request(
        "http://localhost:3000/api/catalog/search?q=oxford&minPrice=1000&maxPrice=2500&availability=IN_STOCK&sort=discount_desc&limit=20",
      ),
    );

    expect(response.status).toBe(200);
    expect(mockDiscoveryService.searchStorefrontCatalog).toHaveBeenCalledWith(
      expect.objectContaining({
        q: "oxford",
        minPrice: 1000,
        maxPrice: 2500,
        availability: "IN_STOCK",
        sort: "discount_desc",
        limit: 20,
      }),
      { recordHistoryUserId: "90000000-0000-4000-8000-000000000001" },
    );
  });

  it("handles autocomplete suggestions mode (?suggest=1) and rejects invalid query params", async () => {
    mockDiscoveryService.getCatalogSearchSuggestions.mockResolvedValue({
      suggestions: [
        { type: "product", label: "Oxford Shirt", href: "/product/oxford" },
      ],
      popularSearches: [],
      recentSearches: [],
    });

    const suggestRes = await searchGet(
      new Request("http://localhost:3000/api/catalog/search?suggest=1&q=ox"),
    );
    expect(suggestRes.status).toBe(200);
    const body = (await suggestRes.json()) as { suggestions: unknown[] };
    expect(body.suggestions).toHaveLength(1);

    const badRes = await searchGet(
      new Request("http://localhost:3000/api/catalog/search?limit=500"),
    );
    expect(badRes.status).toBe(400);

    // Unknown and prototype-pollution query keys are ignored safely
    mockDiscoveryService.searchStorefrontCatalog.mockResolvedValueOnce({
      dataMode: "database",
      items: [],
      totalItems: 0,
      currentPage: 1,
      totalPages: 1,
      pageSize: 12,
      facets: {
        categories: [],
        brands: [],
        marketplaces: [],
        sizes: [],
        colors: [],
        hasRatedProducts: false,
      },
    });
    const protoRes = await searchGet(
      new Request(
        "http://localhost:3000/api/catalog/search?q=shirt&__proto__=polluted&constructor=bad&prototype=evil",
      ),
    );
    expect(protoRes.status).toBe(200);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("tracks browsing views cleanly and rejects invalid view payloads", async () => {
    mockDiscoveryService.recordStorefrontProductView.mockResolvedValue({
      recorded: true,
    });

    const okRes = await viewsPost(
      new Request("http://localhost:3000/api/catalog/views", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: "40000000-0000-4000-8000-000000000001",
          referrerPath: "/deals",
        }),
      }),
    );
    expect(okRes.status).toBe(200);

    const badRes = await viewsPost(
      new Request("http://localhost:3000/api/catalog/views", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: "" }),
      }),
    );
    expect(badRes.status).toBe(400);
  });

  it("validates comparison identifiers and enforces fail-closed batch lookups", async () => {
    mockDiscoveryService.getComparisonCatalogData.mockResolvedValue({
      dataMode: "database",
      selectedItems: [],
      availableOptions: [],
      compatibility: { compatible: true, departments: [], warning: null },
    });

    const okCompare = await compareGet(
      new Request("http://localhost:3000/api/catalog/compare?ids=shirt-a,shirt-b"),
    );
    expect(okCompare.status).toBe(200);
    expect(mockDiscoveryService.getComparisonCatalogData).toHaveBeenCalledWith([
      "shirt-a",
      "shirt-b",
    ]);

    const badCompare = await compareGet(
      new Request("http://localhost:3000/api/catalog/compare?ids=../secret"),
    );
    expect(badCompare.status).toBe(400);

    mockDiscoveryService.resolveCatalogItemsByIds.mockResolvedValue({
      dataMode: "fixture",
      items: [],
    });
    const itemsRes = await itemsGet(
      new Request("http://localhost:3000/api/catalog/items?ids=dd-fix-001"),
    );
    expect(itemsRes.status).toBe(200);
  });

  it("requires authentication before posting Dapper Drop feedback and validates UUIDs on GET", async () => {
    mockAuthSession.requireAuthApiContext.mockRejectedValue(
      new UnauthorizedError("Authentication required."),
    );

    const unauthPost = await feedbackPost(
      new Request("http://localhost:3000/api/catalog/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: "40000000-0000-4000-8000-000000000001",
          fitFeedback: "TRUE_TO_SIZE",
          comment: "Solid collar roll.",
        }),
      }),
    );
    expect(unauthPost.status).toBe(401);

    mockAuthSession.requireAuthApiContext.mockResolvedValue({
      userId: "90000000-0000-4000-8000-000000000002",
    });
    mockDiscoveryService.submitDapperDropProductFeedback.mockResolvedValue({
      id: "70000000-0000-4000-8000-000000000001",
      productId: "40000000-0000-4000-8000-000000000001",
      fitFeedback: "TRUE_TO_SIZE",
      comment: "Solid collar roll.",
      createdAt: new Date().toISOString(),
    });

    const authPost = await feedbackPost(
      new Request("http://localhost:3000/api/catalog/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: "40000000-0000-4000-8000-000000000001",
          fitFeedback: "TRUE_TO_SIZE",
          comment: "Solid collar roll.",
        }),
      }),
    );
    expect(authPost.status).toBe(201);

    const badGet = await feedbackGet(
      new Request("http://localhost:3000/api/catalog/feedback?productId=not-a-uuid"),
    );
    expect(badGet.status).toBe(400);
  });
});
