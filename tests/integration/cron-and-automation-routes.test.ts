// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError } from "@/utils/errors";

const mockAuthSession = vi.hoisted(() => ({
  requireAdminApiContext: vi.fn(),
}));

const mockSupabaseAdmin = vi.hoisted(() => ({
  createSupabaseAdminClient: vi.fn(() => ({})),
}));

const mockSupabaseServer = vi.hoisted(() => ({
  createSupabaseServerClient: vi.fn(async () => ({})),
  isSupabaseAuthConfigured: vi.fn(() => true),
}));

const mockDealAutomationService = vi.hoisted(() => ({
  scheduledSyncJobRequestSchema: {
    parse: vi.fn((raw: unknown) => raw),
  },
  runReliableScheduledSync: vi.fn(),
  runDealLifecycleSweep: vi.fn(),
  retryDeadLetterSyncJob: vi.fn(),
  getAutomationDashboardData: vi.fn(),
}));

const mockNotificationDispatchService = vi.hoisted(() => ({
  dispatchQueuedEmailNotifications: vi.fn(),
}));

const mockAutomationRepo = vi.hoisted(() => ({
  updateFailedSyncJobStatus: vi.fn(),
  resolveOperationalAlert: vi.fn(),
  applyNotificationUnsubscribeDb: vi.fn(),
}));

const mockAdminRepo = vi.hoisted(() => ({
  recordAdminAuditLog: vi.fn(),
}));

const mockUnsubscribeTokenService = vi.hoisted(() => ({
  verifyUnsubscribeToken: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => mockAuthSession);
vi.mock("@/lib/db/supabase-admin", () => mockSupabaseAdmin);
vi.mock("@/lib/db/supabase-server", () => mockSupabaseServer);
vi.mock("@/services/deal-automation.service", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/services/deal-automation.service")>();
  return {
    ...actual,
    runReliableScheduledSync: mockDealAutomationService.runReliableScheduledSync,
    runDealLifecycleSweep: mockDealAutomationService.runDealLifecycleSweep,
    retryDeadLetterSyncJob: mockDealAutomationService.retryDeadLetterSyncJob,
    getAutomationDashboardData: mockDealAutomationService.getAutomationDashboardData,
  };
});
vi.mock(
  "@/services/notification-dispatch.service",
  () => mockNotificationDispatchService,
);
vi.mock("@/services/unsubscribe-token.service", () => mockUnsubscribeTokenService);
vi.mock("@/repositories", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/repositories")>();
  return {
    ...actual,
    automationRepository: {
      ...actual.automationRepository,
      ...mockAutomationRepo,
    },
    adminRepository: {
      ...actual.adminRepository,
      ...mockAdminRepo,
    },
  };
});

import {
  GET as adminAutomationGet,
  POST as adminAutomationPost,
} from "@/app/api/admin/automation/route";
import { POST as cronLifecyclePost } from "@/app/api/cron/lifecycle/route";
import { POST as cronNotificationsPost } from "@/app/api/cron/notifications/route";
import { POST as cronSyncPost } from "@/app/api/cron/sync/route";
import {
  GET as unsubscribeGet,
  POST as unsubscribePost,
} from "@/app/api/notifications/unsubscribe/route";

const ORIGINAL_ENV = { ...process.env };
const VALID_CRON_SECRET = "cron-integration-secret-token-over-32-chars";

describe("Phase 08 Cron, Admin Automation & Notification Unsubscribe Routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.CRON_SECRET = VALID_CRON_SECRET;
    mockSupabaseServer.isSupabaseAuthConfigured.mockReturnValue(true);
    mockAdminRepo.recordAdminAuditLog.mockResolvedValue({});
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it("rejects unauthorized cron requests fail-closed and runs authenticated cron jobs", async () => {
    const unauthSync = await cronSyncPost(
      new Request("http://localhost:3000/api/cron/sync", { method: "POST" }),
    );
    expect(unauthSync.status).toBe(401);

    const badLifecycle = await cronLifecyclePost(
      new Request("http://localhost:3000/api/cron/lifecycle", {
        method: "POST",
        headers: { authorization: "Bearer invalid-cron-token" },
      }),
    );
    expect(badLifecycle.status).toBe(401);

    mockDealAutomationService.runReliableScheduledSync.mockResolvedValue({
      duplicate: false,
      runId: "run-sync-1",
      syncResult: {
        processedCount: 4,
        createdCount: 2,
        updatedCount: 2,
        rejectedCount: 0,
      },
      notificationDispatch: {
        attempted: 1,
        sent: 1,
        failed: 0,
        deferredUnconfigured: 0,
      },
      deadLetterJobId: null,
      operationalAlertTriggered: false,
    });

    const validSync = await cronSyncPost(
      new Request("http://localhost:3000/api/cron/sync", {
        method: "POST",
        headers: {
          authorization: `Bearer ${VALID_CRON_SECRET}`,
          "x-trigger-source": "EDGE_FUNCTION",
          "x-idempotency-key": "cron-sync-2026-12-18-01",
          "content-type": "application/json",
        },
        body: JSON.stringify({ syncType: "SCHEDULED_DELTA" }),
      }),
    );
    expect(validSync.status).toBe(200);
    expect(mockDealAutomationService.runReliableScheduledSync).toHaveBeenCalledWith(
      expect.objectContaining({
        triggerSource: "EDGE_FUNCTION",
        rawInput: expect.objectContaining({
          syncType: "SCHEDULED_DELTA",
          idempotencyKey: "cron-sync-2026-12-18-01",
        }),
      }),
    );

    mockDealAutomationService.runDealLifecycleSweep.mockResolvedValue({
      duplicate: false,
      runId: "run-life-1",
      expiredCount: 1,
      staleMarkedCount: 2,
      expiryRemindersQueued: 1,
    });
    const validLifecycle = await cronLifecyclePost(
      new Request("http://localhost:3000/api/cron/lifecycle", {
        method: "POST",
        headers: {
          authorization: `Bearer ${VALID_CRON_SECRET}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ freshnessHours: 24 }),
      }),
    );
    expect(validLifecycle.status).toBe(200);

    mockNotificationDispatchService.dispatchQueuedEmailNotifications.mockResolvedValue({
      attempted: 3,
      sent: 3,
      failed: 0,
      deferredUnconfigured: 0,
    });
    const validNotify = await cronNotificationsPost(
      new Request("http://localhost:3000/api/cron/notifications", {
        method: "POST",
        headers: { authorization: `Bearer ${VALID_CRON_SECRET}` },
      }),
    );
    expect(validNotify.status).toBe(200);
  });

  it("enforces admin RBAC on /api/admin/automation and handles management actions cleanly", async () => {
    mockAuthSession.requireAdminApiContext.mockRejectedValueOnce(
      new ForbiddenError("Admin role required."),
    );
    const forbiddenRes = await adminAutomationGet();
    expect(forbiddenRes.status).toBe(403);

    mockAuthSession.requireAdminApiContext.mockResolvedValue({
      userId: "90000000-0000-4000-8000-000000000001",
      highestRole: "ADMIN",
    });
    mockDealAutomationService.getAutomationDashboardData.mockResolvedValue({
      summary: {
        lastSuccessfulSyncAt: "2026-12-18T06:00:00.000Z",
        totalProcessedProducts: 24,
        totalChangedOffers: 8,
        stockChanges24h: 3,
        failedSyncJobsPending: 1,
        staleOffersCount: 2,
        expiredDealsCount: 1,
        openOperationalAlerts: 0,
        pendingEmailNotifications: 0,
        failedEmailNotifications: 0,
        sentEmailNotifications7d: 5,
      },
      schedules: [],
      recentJobRuns: [],
      failedJobs: [],
      operationalAlerts: [],
      recentNotifications: [],
    });

    const getRes = await adminAutomationGet();
    expect(getRes.status).toBe(200);

    mockDealAutomationService.runDealLifecycleSweep.mockResolvedValue({
      duplicate: false,
      runId: "80000000-0000-4000-8000-000000000099",
      expiredCount: 1,
      staleMarkedCount: 2,
      expiryRemindersQueued: 0,
    });
    const sweepRes = await adminAutomationPost(
      new Request("http://localhost:3000/api/admin/automation", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "LIFECYCLE_SWEEP",
          freshnessHours: 24,
        }),
      }),
    );
    expect(sweepRes.status).toBe(200);
    expect(mockAdminRepo.recordAdminAuditLog).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        action: "ADMIN_TRIGGERED_LIFECYCLE_SWEEP",
      }),
    );

    mockDealAutomationService.retryDeadLetterSyncJob.mockResolvedValue({
      resolved: true,
    });
    const retryRes = await adminAutomationPost(
      new Request("http://localhost:3000/api/admin/automation", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "RETRY_FAILED_JOB",
          jobId: "70000000-0000-4000-8000-000000000001",
        }),
      }),
    );
    expect(retryRes.status).toBe(200);
    expect(mockDealAutomationService.retryDeadLetterSyncJob).toHaveBeenCalledWith(
      expect.objectContaining({
        jobId: "70000000-0000-4000-8000-000000000001",
        actorUserId: "90000000-0000-4000-8000-000000000001",
      }),
    );
  });

  it("handles signed one-click email unsubscribe tokens fail-closed", async () => {
    const missingTokenRes = await unsubscribeGet(
      new Request("http://localhost:3000/api/notifications/unsubscribe"),
    );
    expect(missingTokenRes.status).toBe(400);

    mockUnsubscribeTokenService.verifyUnsubscribeToken.mockReturnValue({
      userId: "90000000-0000-4000-8000-000000000077",
      type: "PRICE_DROP_ALERT",
    });
    mockAutomationRepo.applyNotificationUnsubscribeDb.mockResolvedValue(undefined);

    const okRes = await unsubscribePost(
      new Request("http://localhost:3000/api/notifications/unsubscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: "valid-signed-unsubscribe-token-value" }),
      }),
    );
    expect(okRes.status).toBe(200);
    const body = (await okRes.json()) as { ok: boolean; unsubscribedType: string };
    expect(body).toEqual({ ok: true, unsubscribedType: "PRICE_DROP_ALERT" });
    expect(mockAutomationRepo.applyNotificationUnsubscribeDb).toHaveBeenCalledWith(
      expect.anything(),
      {
        userId: "90000000-0000-4000-8000-000000000077",
        notificationType: "PRICE_DROP_ALERT",
      },
    );
  });
});
