// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError } from "@/utils/errors";

const mockAuthSession = vi.hoisted(() => ({
  requireAdminApiContext: vi.fn(),
}));

const mockSupabaseServer = vi.hoisted(() => ({
  createSupabaseServerClient: vi.fn(async () => ({})),
}));

const mockEditorialService = vi.hoisted(() => ({
  getAdminEditorialWorkspaceData: vi.fn(),
  saveAdminArticleWithAudit: vi.fn(),
  saveAdminEditorialCategoryWithAudit: vi.fn(),
  quickUpdateAdminArticleStatusWithAudit: vi.fn(),
  deleteAdminArticleWithAudit: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => mockAuthSession);
vi.mock("@/lib/db/supabase-server", () => mockSupabaseServer);
vi.mock("@/services/editorial-cms.service", () => mockEditorialService);

import {
  DELETE as editorialDelete,
  PATCH as editorialPatch,
} from "@/app/api/admin/editorial/[id]/route";
import {
  GET as editorialGet,
  POST as editorialPost,
  PUT as editorialPut,
} from "@/app/api/admin/editorial/route";

describe("Phase 09 Admin Editorial CMS API Routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks non-admin access fail-closed across editorial CMS endpoints", async () => {
    mockAuthSession.requireAdminApiContext.mockRejectedValue(
      new ForbiddenError("Admin role required."),
    );

    const getRes = await editorialGet();
    expect(getRes.status).toBe(403);

    const postRes = await editorialPost(
      new Request("http://localhost:3000/api/admin/editorial", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: "Attempt" }),
      }),
    );
    expect(postRes.status).toBe(403);
  });

  it("allows admin workspace read, article creation/scheduling, category upsert, status update, and delete", async () => {
    mockAuthSession.requireAdminApiContext.mockResolvedValue({
      userId: "90000000-0000-4000-8000-000000000001",
      highestRole: "ADMIN",
    });

    mockEditorialService.getAdminEditorialWorkspaceData.mockResolvedValue({
      articles: [],
      categories: [],
      availableProducts: [],
    });
    const listRes = await editorialGet();
    expect(listRes.status).toBe(200);

    mockEditorialService.saveAdminArticleWithAudit.mockResolvedValue({
      id: "71000000-0000-4000-8000-000000000010",
      slug: "budget-oxford-shirts",
      title: "Budget Oxford Shirts",
    });
    const createRes = await editorialPost(
      new Request("http://localhost:3000/api/admin/editorial", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          slug: "budget-oxford-shirts",
          title: "Budget Oxford Shirts",
          bodyMarkdown: "Detailed fabric weight breakdown...",
        }),
      }),
    );
    expect(createRes.status).toBe(201);

    mockEditorialService.saveAdminEditorialCategoryWithAudit.mockResolvedValue({
      id: "70000000-0000-4000-8000-000000000099",
      slug: "fabric-care",
      name: "Fabric Care",
    });
    const catRes = await editorialPut(
      new Request("http://localhost:3000/api/admin/editorial", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug: "fabric-care", name: "Fabric Care" }),
      }),
    );
    expect(catRes.status).toBe(200);

    mockEditorialService.quickUpdateAdminArticleStatusWithAudit.mockResolvedValue({
      id: "71000000-0000-4000-8000-000000000010",
      publishing_status: "PUBLISHED",
    });
    const patchRes = await editorialPatch(
      new Request(
        "http://localhost:3000/api/admin/editorial/71000000-0000-4000-8000-000000000010",
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ publishingStatus: "PUBLISHED" }),
        },
      ),
      { params: Promise.resolve({ id: "71000000-0000-4000-8000-000000000010" }) },
    );
    expect(patchRes.status).toBe(200);

    mockEditorialService.deleteAdminArticleWithAudit.mockResolvedValue(undefined);
    const delRes = await editorialDelete(
      new Request(
        "http://localhost:3000/api/admin/editorial/71000000-0000-4000-8000-000000000010",
        { method: "DELETE" },
      ),
      { params: Promise.resolve({ id: "71000000-0000-4000-8000-000000000010" }) },
    );
    expect(delRes.status).toBe(200);
  });
});
