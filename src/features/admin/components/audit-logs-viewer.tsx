"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ClipboardList, Eye, Filter } from "lucide-react";
import { Pagination } from "@/components/common/pagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { formatAdminTimestamp } from "@/features/admin/utils/formatters";
import type { AdminAuditLogRow } from "@/repositories/admin.repository";

interface AuditLogsViewerProps {
  items: AdminAuditLogRow[];
  total: number;
  page: number;
  limit: number;
  filters: {
    action: string;
    entityType: string;
    status: string;
  };
}

export function AuditLogsViewer({
  items,
  total,
  page,
  limit,
  filters,
}: AuditLogsViewerProps) {
  const router = useRouter();
  const [action, setAction] = useState(filters.action);
  const [entityType, setEntityType] = useState(filters.entityType);
  const [status, setStatus] = useState(filters.status);
  const [inspectedLog, setInspectedLog] = useState<AdminAuditLogRow | null>(null);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  function handleFilterSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (action.trim()) {
      params.set("action", action.trim());
    }
    if (entityType.trim()) {
      params.set("entityType", entityType.trim());
    }
    if (status && status !== "ALL") {
      params.set("status", status);
    }
    const qs = params.toString();
    router.push(qs ? `/admin/audit-logs?${qs}` : "/admin/audit-logs");
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="dd-text-page-heading text-foreground">
              Administrator Audit Logs
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Append-only trail recording actor ID, operation, target record, status,
              and sanitized before/after metadata ({total} total events).
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-[#EAF5FF] px-3 py-1 text-xs font-semibold text-[#172B40]">
            <ClipboardList className="size-3.5" aria-hidden="true" />
            Immutable Log
          </span>
        </div>

        <form
          onSubmit={handleFilterSubmit}
          className="mt-5 grid gap-3 sm:grid-cols-4 sm:items-end"
        >
          <div className="space-y-1">
            <label htmlFor="audit-action" className="text-xs font-semibold">
              Action
            </label>
            <Input
              id="audit-action"
              placeholder="e.g. PRODUCT_CREATED"
              value={action}
              onChange={(e) => setAction(e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="audit-entity" className="text-xs font-semibold">
              Entity Type
            </label>
            <Input
              id="audit-entity"
              placeholder="e.g. products, categories"
              value={entityType}
              onChange={(e) => setEntityType(e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="audit-status" className="text-xs font-semibold">
              Status
            </label>
            <select
              id="audit-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="h-8 w-full rounded-lg border border-input bg-white px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="ALL">All statuses</option>
              <option value="SUCCEEDED">SUCCEEDED</option>
              <option value="REJECTED">REJECTED</option>
              <option value="FAILED">FAILED</option>
            </select>
          </div>

          <div className="flex gap-2">
            <Button
              type="submit"
              className="bg-[#8FC9F4] text-[#172B40] hover:bg-[#66B3ED]"
            >
              <Filter className="size-3.5" aria-hidden="true" />
              Filter
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setAction("");
                setEntityType("");
                setStatus("ALL");
                router.push("/admin/audit-logs");
              }}
            >
              Reset
            </Button>
          </div>
        </form>
      </div>

      <div className="rounded-2xl border border-border bg-white p-5">
        {items.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            No audit log records match your current filter.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-3 font-semibold">Timestamp</th>
                  <th className="py-2 pr-3 font-semibold">Operation</th>
                  <th className="py-2 pr-3 font-semibold">Target</th>
                  <th className="py-2 pr-3 font-semibold">Actor ID</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2 font-semibold">Metadata</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 pr-3 whitespace-nowrap text-muted-foreground">
                      {formatAdminTimestamp(log.created_at)}
                    </td>
                    <td className="py-2.5 pr-3 font-mono font-semibold text-foreground">
                      {log.action}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="font-mono text-[#2C6B9E]">
                        {log.entity_type}
                      </span>
                      {log.entity_id ? (
                        <p className="font-mono text-[11px] text-muted-foreground">
                          {log.entity_id}
                        </p>
                      ) : null}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-muted-foreground">
                      {log.actor_user_id
                        ? `${log.actor_user_id.slice(0, 8)}…`
                        : "system"}
                    </td>
                    <td className="py-2.5 pr-3">
                      <Badge
                        variant={
                          log.status === "FAILED" || log.status === "REJECTED"
                            ? "destructive"
                            : "outline"
                        }
                      >
                        {log.status}
                      </Badge>
                    </td>
                    <td className="py-2.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => setInspectedLog(log)}
                      >
                        <Eye className="size-3" aria-hidden="true" />
                        Inspect
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          currentPage={page}
          totalPages={totalPages}
          basePath="/admin/audit-logs"
          queryParams={{
            action: filters.action || undefined,
            entityType: filters.entityType || undefined,
            status: filters.status !== "ALL" ? filters.status : undefined,
          }}
        />
      </div>

      <Modal
        open={Boolean(inspectedLog)}
        onOpenChange={(open) => {
          if (!open) {
            setInspectedLog(null);
          }
        }}
        title={inspectedLog ? `${inspectedLog.action} Metadata` : "Audit Metadata"}
        description={
          inspectedLog
            ? `${inspectedLog.entity_type} • ${formatAdminTimestamp(inspectedLog.created_at)}`
            : undefined
        }
        className="max-w-2xl"
      >
        {inspectedLog ? (
          <div className="space-y-3">
            <div className="grid gap-2 text-xs sm:grid-cols-2">
              <div className="rounded-lg bg-[#F7FAFD] p-2.5">
                <p className="font-semibold text-muted-foreground">Actor User ID</p>
                <p className="mt-0.5 font-mono break-all">
                  {inspectedLog.actor_user_id ?? "system"}
                </p>
              </div>
              <div className="rounded-lg bg-[#F7FAFD] p-2.5">
                <p className="font-semibold text-muted-foreground">Target ID</p>
                <p className="mt-0.5 font-mono break-all">
                  {inspectedLog.entity_id ?? "—"}
                </p>
              </div>
            </div>

            <pre className="max-h-80 overflow-auto rounded-xl border border-border bg-[#0F1E2E] p-3 font-mono text-[11px] leading-relaxed text-[#EAF5FF]">
              {JSON.stringify(inspectedLog.payload, null, 2)}
            </pre>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
