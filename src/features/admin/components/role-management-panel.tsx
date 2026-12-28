"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Trash2 } from "lucide-react";
import { useToast } from "@/components/common/toast-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { APP_ROLES, type PrimaryAppRole } from "@/lib/auth/roles";

export interface RoleAssignmentRecord {
  id: string;
  user_id: string;
  role: string;
  granted_by: string | null;
  created_at: string;
}

interface RoleManagementPanelProps {
  isSuperAdmin: boolean;
  initialAssignments: readonly RoleAssignmentRecord[];
}

export function RoleManagementPanel({
  isSuperAdmin,
  initialAssignments,
}: RoleManagementPanelProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [targetUserId, setTargetUserId] = useState("");
  const [role, setRole] = useState<PrimaryAppRole>("ADMIN");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleAssign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/admin/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId: targetUserId.trim(), role }),
      });

      const data = (await response.json()) as { ok?: boolean; message?: string };
      if (!response.ok || !data.ok) {
        setErrorMessage(data.message ?? "Unable to assign role.");
        return;
      }

      showToast({
        title: "Role updated",
        description: `Granted ${role} to ${targetUserId.trim()}.`,
        tone: "success",
      });
      setTargetUserId("");
      router.refresh();
    } catch {
      setErrorMessage("Network error while assigning role.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRevoke(userId: string, roleToRevoke: string) {
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const response = await fetch("/api/admin/roles", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId: userId, role: roleToRevoke }),
      });
      const data = (await response.json()) as { ok?: boolean; message?: string };
      if (!response.ok || !data.ok) {
        setErrorMessage(data.message ?? "Unable to revoke role.");
        return;
      }

      showToast({
        title: "Role revoked",
        description: `Removed ${roleToRevoke} from ${userId}.`,
        tone: "info",
      });
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4 rounded-2xl border border-border bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-foreground">
            Role Access Control (USER / ADMIN / SUPER_ADMIN)
          </h2>
          <p className="text-xs text-muted-foreground">
            Role mutations execute strictly server-side under <code>SUPER_ADMIN</code>{" "}
            authorization and emit immutable <code>admin_audit_logs</code> entries.
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF5FF] px-2.5 py-0.5 text-[11px] font-bold text-[#172B40]">
          <ShieldCheck className="size-3.5" aria-hidden="true" />
          {isSuperAdmin ? "SUPER_ADMIN Write Enabled" : "ADMIN Read-Only"}
        </span>
      </div>

      {isSuperAdmin ? (
        <form
          onSubmit={handleAssign}
          className="grid gap-3 rounded-xl border border-border bg-[#F7FAFD] p-4 sm:grid-cols-[1fr_160px_auto] sm:items-end"
          noValidate
        >
          <div className="space-y-1">
            <label
              htmlFor="role-user-id"
              className="text-xs font-semibold text-foreground"
            >
              Target Supabase User UUID
            </label>
            <Input
              id="role-user-id"
              value={targetUserId}
              onChange={(event) => setTargetUserId(event.target.value)}
              placeholder="00000000-0000-4000-8000-000000000000"
              className="h-9 rounded-lg bg-white font-mono text-xs"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="role-select"
              className="text-xs font-semibold text-foreground"
            >
              Role
            </label>
            <select
              id="role-select"
              value={role}
              onChange={(event) => {
                const matched = APP_ROLES.find(
                  (candidate) => candidate === event.target.value,
                );
                setRole(matched ?? "USER");
              }}
              className="block h-9 w-full rounded-lg border border-border bg-white px-2.5 text-xs font-semibold text-foreground"
            >
              {APP_ROLES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <Button
            type="submit"
            size="sm"
            disabled={submitting || !targetUserId.trim()}
            className="bg-[#8FC9F4] font-semibold text-[#172B40] hover:bg-[#66B3ED]"
          >
            {submitting ? "Updating..." : "Grant Role"}
          </Button>
        </form>
      ) : null}

      {errorMessage ? (
        <p role="alert" className="text-xs font-medium text-[#B92D2D]">
          {errorMessage}
        </p>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-border text-muted-foreground">
              <th className="py-2 pr-4 font-semibold">User ID</th>
              <th className="py-2 pr-4 font-semibold">Role</th>
              <th className="py-2 pr-4 font-semibold">Assigned At</th>
              {isSuperAdmin ? <th className="py-2 font-semibold">Action</th> : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {initialAssignments.map((entry) => (
              <tr key={entry.id}>
                <td className="py-2.5 pr-4 font-mono">{entry.user_id}</td>
                <td className="py-2.5 pr-4 font-bold text-[#172B40]">{entry.role}</td>
                <td className="py-2.5 pr-4 text-muted-foreground">
                  {new Date(entry.created_at).toLocaleDateString("en-IN")}
                </td>
                {isSuperAdmin ? (
                  <td className="py-2.5">
                    {entry.role !== "USER" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={submitting}
                        onClick={() => void handleRevoke(entry.user_id, entry.role)}
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                        <span>Revoke</span>
                      </Button>
                    ) : (
                      <span className="text-muted-foreground">Baseline</span>
                    )}
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
