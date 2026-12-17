// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError, UnauthorizedError, ValidationError } from "@/utils/errors";

const mockAuthSession = vi.hoisted(() => ({
  requireAdminApiContext: vi.fn(),
  requireSuperAdminApiContext: vi.fn(),
  requireAuthApiContext: vi.fn(),
  getOptionalAuthContext: vi.fn(),
  syncVerifiedAuthUserToProfile: vi.fn(),
}));

const mockSupabaseServer = vi.hoisted(() => ({
  createSupabaseServerClient: vi.fn(),
  isSupabaseAuthConfigured: vi.fn(),
}));

const mockAdminCmsService = vi.hoisted(() => ({
  saveAdminProductWithAudit: vi.fn(),
  runProductQuickActionWithAudit: vi.fn(),
  deleteAdminProductWithAudit: vi.fn(),
  saveAdminCategoryWithAudit: vi.fn(),
  deleteAdminCategoryWithAudit: vi.fn(),
  saveAdminBrandWithAudit: vi.fn(),
  saveAdminBannerWithAudit: vi.fn(),
  deleteAdminBannerWithAudit: vi.fn(),
  saveAdminHomepageSectionWithAudit: vi.fn(),
  getMaskedAdminUsersDirectory: vi.fn(),
  moderateAdminUserStatus: vi.fn(),
}));

const mockMediaUploadService = vi.hoisted(() => ({
  uploadValidatedAdminImage: vi.fn(),
}));

const mockAdminRepo = vi.hoisted(() => ({
  getAdminDashboardMetrics: vi.fn(),
  listAuditLogsAdmin: vi.fn(),
  listHomepageSections: vi.fn(),
  listAllBannersAdmin: vi.fn(),
  listRecentSyncLogs: vi.fn(),
  recordAdminAuditLog: vi.fn(),
}));

const mockProductRepo = vi.hoisted(() => ({
  listAdminProducts: vi.fn(),
  getAdminProductById: vi.fn(),
}));

const mockCategoryRepo = vi.hoisted(() => ({
  listAllCategoriesAdmin: vi.fn(),
}));

const mockBrandRepo = vi.hoisted(() => ({
  listAllBrandsAdmin: vi.fn(),
}));

const mockMarketplaceRepo = vi.hoisted(() => ({
  listActiveMarketplaces: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => mockAuthSession);
vi.mock("@/lib/db/supabase-server", () => mockSupabaseServer);
vi.mock("@/services/admin-cms.service", () => mockAdminCmsService);
vi.mock("@/services/media-upload.service", () => mockMediaUploadService);
vi.mock("@/repositories", () => ({
  adminRepository: mockAdminRepo,
  productRepository: mockProductRepo,
  categoryRepository: mockCategoryRepo,
  brandRepository: mockBrandRepo,
  marketplaceRepository: mockMarketplaceRepo,
}));

import { GET as analyticsGet } from "@/app/api/admin/analytics/route";
import { GET as auditLogsGet } from "@/app/api/admin/audit-logs/route";
import { POST as brandsPost } from "@/app/api/admin/brands/route";
import { POST as categoriesPost } from "@/app/api/admin/categories/route";
import { PUT as homepagePut } from "@/app/api/admin/homepage/route";
import { POST as mediaUploadPost } from "@/app/api/admin/media/upload/route";
import { GET as overviewGet } from "@/app/api/admin/overview/route";
import {
  DELETE as productByIdDelete,
  GET as productByIdGet,
} from "@/app/api/admin/products/[id]/route";
import {
  GET as productsGet,
  PATCH as productsPatch,
  POST as productsPost,
} from "@/app/api/admin/products/route";
import { GET as usersGet, PATCH as usersPatch } from "@/app/api/admin/users/route";

const ADMIN_SESSION = {
  userId: "90000000-0000-4000-8000-000000000001",
  email: "admin@dapperdrop.online",
  phone: null,
  roles: ["ADMIN"] as const,
  isAdmin: true,
  isSuperAdmin: false,
  highestRole: "ADMIN" as const,
};

describe("Phase 05 RBAC Admin API Route Contracts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSupabaseServer.createSupabaseServerClient.mockResolvedValue({});
  });

  it("denies unauthenticated and standard USER requests fail-closed across all admin CMS routes", async () => {
    mockAuthSession.requireAdminApiContext.mockRejectedValue(
      new UnauthorizedError("Authentication is required."),
    );

    const anonResponses = await Promise.all([
      overviewGet(),
      productsGet(new Request("http://localhost:3000/api/admin/products")),
      categoriesPost(
        new Request("http://localhost:3000/api/admin/categories", {
          method: "POST",
          body: JSON.stringify({}),
        }),
      ),
      brandsPost(
        new Request("http://localhost:3000/api/admin/brands", {
          method: "POST",
          body: JSON.stringify({}),
        }),
      ),
      homepagePut(
        new Request("http://localhost:3000/api/admin/homepage", {
          method: "PUT",
          body: JSON.stringify({}),
        }),
      ),
      analyticsGet(),
      auditLogsGet(new Request("http://localhost:3000/api/admin/audit-logs")),
      usersGet(new Request("http://localhost:3000/api/admin/users")),
    ]);

    for (const res of anonResponses) {
      expect(res.status).toBe(401);
    }

    mockAuthSession.requireAdminApiContext.mockRejectedValue(
      new ForbiddenError("Administrator access is required."),
    );

    const userRes = await productsPost(
      new Request("http://localhost:3000/api/admin/products", {
        method: "POST",
        body: JSON.stringify({}),
      }),
    );
    expect(userRes.status).toBe(403);
  });

  it("handles product creation, duplicate rejection, quick actions, and single-item operations", async () => {
    mockAuthSession.requireAdminApiContext.mockResolvedValue(ADMIN_SESSION);

    mockAdminCmsService.saveAdminProductWithAudit.mockResolvedValueOnce({
      id: "40000000-0000-4000-8000-000000000099",
      slug: "manual-linen-overshirt",
      title: "Manual Linen Overshirt",
    });

    const createRes = await productsPost(
      new Request("http://localhost:3000/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Manual Linen Overshirt" }),
      }),
    );
    expect(createRes.status).toBe(201);

    mockAdminCmsService.saveAdminProductWithAudit.mockRejectedValueOnce(
      new ValidationError("Duplicate product identifier detected.", [
        { field: "slug", message: 'Another product already uses slug "dup-slug".' },
      ]),
    );
    const dupRes = await productsPost(
      new Request("http://localhost:3000/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: "dup-slug" }),
      }),
    );
    expect(dupRes.status).toBe(400);

    mockAdminCmsService.runProductQuickActionWithAudit.mockResolvedValueOnce({
      id: "40000000-0000-4000-8000-000000000099",
      publishing_status: "PUBLISHED",
    });
    const publishRes = await productsPatch(
      new Request("http://localhost:3000/api/admin/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: "40000000-0000-4000-8000-000000000099",
          action: "PUBLISH",
        }),
      }),
    );
    expect(publishRes.status).toBe(200);

    mockProductRepo.getAdminProductById.mockResolvedValueOnce(null);
    const missingRes = await productByIdGet(
      new Request("http://localhost:3000/api/admin/products/missing"),
      { params: Promise.resolve({ id: "40000000-0000-4000-8000-000000000099" }) },
    );
    expect(missingRes.status).toBe(404);

    mockAdminCmsService.deleteAdminProductWithAudit.mockResolvedValueOnce(undefined);
    const delRes = await productByIdDelete(
      new Request("http://localhost:3000/api/admin/products/del", { method: "DELETE" }),
      { params: Promise.resolve({ id: "40000000-0000-4000-8000-000000000099" }) },
    );
    expect(delRes.status).toBe(200);
  });

  it("uploads validated media via /api/admin/media/upload and records an audit log", async () => {
    mockAuthSession.requireAdminApiContext.mockResolvedValue(ADMIN_SESSION);
    mockMediaUploadService.uploadValidatedAdminImage.mockResolvedValueOnce({
      bucket: "product-uploads",
      path: "test-shirt/20261217-abc1234567.png",
      publicUrl:
        "http://127.0.0.1:54321/storage/v1/object/public/product-uploads/test.png",
      mimeType: "image/png",
      byteSize: 9,
    });
    mockAdminRepo.recordAdminAuditLog.mockResolvedValueOnce({ id: "audit-1" });

    const pngBytes = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
    ]);
    const formData = new FormData();
    formData.set("bucket", "product-uploads");
    formData.set("entitySlug", "test-shirt");
    formData.set("file", new File([pngBytes], "shirt.png", { type: "image/png" }));

    const uploadRes = await mediaUploadPost(
      new Request("http://localhost:3000/api/admin/media/upload", {
        method: "POST",
        body: formData,
      }),
    );

    expect(uploadRes.status).toBe(201);
    expect(mockAdminRepo.recordAdminAuditLog).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        action: "MEDIA_UPLOADED",
        entityType: "storage_objects",
        status: "SUCCEEDED",
      }),
    );
  });

  it("returns masked user records and delegates status moderation safely", async () => {
    mockAuthSession.requireAdminApiContext.mockResolvedValue(ADMIN_SESSION);
    mockAdminCmsService.getMaskedAdminUsersDirectory.mockResolvedValueOnce({
      total: 1,
      items: [
        {
          id: "u-1",
          fullName: "Aarav Sharma",
          emailHint: "aa***@example.com",
          phoneHint: "+91******3210",
          emailVerified: true,
          phoneVerified: false,
          status: "ACTIVE",
          deletionRequestedAt: null,
          lastSignInAt: null,
          createdAt: "2026-12-17T00:00:00Z",
          roles: ["USER"],
        },
      ],
    });

    const listRes = await usersGet(
      new Request("http://localhost:3000/api/admin/users?q=aarav"),
    );
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as {
      items: Array<Record<string, unknown>>;
    };
    expect(listJson.items[0]?.emailHint).toBe("aa***@example.com");
    expect(listJson.items[0]).not.toHaveProperty("email");
    expect(listJson.items[0]).not.toHaveProperty("otp");

    mockAdminCmsService.moderateAdminUserStatus.mockResolvedValueOnce({
      id: "00000000-0000-4000-8000-000000000010",
      status: "SUSPENDED",
    });

    const modRes = await usersPatch(
      new Request("http://localhost:3000/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId: "00000000-0000-4000-8000-000000000010",
          status: "SUSPENDED",
        }),
      }),
    );
    expect(modRes.status).toBe(200);
  });
});
