"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Ban, CheckCircle2, LockKeyhole, Search, Users } from "lucide-react";
import { Pagination } from "@/components/common/pagination";
import { useToast } from "@/components/common/toast-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  extractErrorMessage,
  formatAdminTimestamp,
} from "@/features/admin/utils/formatters";
import type { MaskedAdminUserRow } from "@/services/admin-cms.service";

interface UsersManagerProps {
  items: MaskedAdminUserRow[];
  total: number;
  page: number;
  limit: number;
  q: string;
}

export function UsersManager({ items, total, page, limit, q }: UsersManagerProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [searchTerm, setSearchTerm] = useState(q);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const totalPages = Math.max(1, Math.ceil(total / limit));

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = searchTerm.trim();
    router.push(
      trimmed ? `/admin/users?q=${encodeURIComponent(trimmed)}` : "/admin/users",
    );
  }

  async function handleStatusToggle(user: MaskedAdminUserRow) {
    const nextStatus = user.status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED";
    setBusyUserId(user.id);
    try {
      const response = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId: user.id, status: nextStatus }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        showToast({
          title: "Moderation update rejected",
          description: extractErrorMessage(payload, "Unable to change user status."),
        });
        return;
      }

      showToast({
        tone: "success",
        title: nextStatus === "SUSPENDED" ? "Account suspended" : "Account reactivated",
        description: user.emailHint ?? user.phoneHint ?? user.id,
      });
      router.refresh();
    } catch {
      showToast({ title: "Network error while updating account status." });
    } finally {
      setBusyUserId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="dd-text-page-heading text-foreground">
              User Governance &amp; Privacy-Safe Directory
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Shows masked contact identifiers, verification status, roles, and account
              standing ({total} total users). Passwords, OTPs, tokens, and unmasked
              contact secrets are never exposed.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-[#E8F6EF] px-3 py-1 text-xs font-semibold text-[#16865B]">
            <LockKeyhole className="size-3.5" aria-hidden="true" />
            PII Minimized View
          </span>
        </div>

        <form onSubmit={handleSearchSubmit} className="mt-4 flex max-w-md gap-2">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter by name or verified handle"
              className="pl-8"
              aria-label="Filter users"
            />
          </div>
          <Button
            type="submit"
            className="bg-[#8FC9F4] text-[#172B40] hover:bg-[#66B3ED]"
          >
            Search
          </Button>
          {q ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setSearchTerm("");
                router.push("/admin/users");
              }}
            >
              Reset
            </Button>
          ) : null}
        </form>
      </div>

      <div className="rounded-2xl border border-border bg-white p-5">
        <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-muted-foreground">
          <Users className="size-4 text-[#2C6B9E]" aria-hidden="true" />
          <span>Masked Directory</span>
        </div>

        {items.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            No user records found for the current query.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-3 font-semibold">User</th>
                  <th className="py-2 pr-3 font-semibold">Masked Contact</th>
                  <th className="py-2 pr-3 font-semibold">Roles</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2 pr-3 font-semibold">Last Sign-In</th>
                  <th className="py-2 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((user) => {
                  const isBusy = busyUserId === user.id;
                  const isSuspended = user.status === "SUSPENDED";
                  return (
                    <tr key={user.id}>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-foreground">
                          {user.fullName ?? "Unnamed Member"}
                        </p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          {user.id}
                        </p>
                      </td>
                      <td className="space-y-0.5 py-3 pr-3">
                        {user.emailHint ? (
                          <p className="font-mono text-foreground">
                            {user.emailHint}{" "}
                            <span className="text-[10px] text-muted-foreground">
                              {user.emailVerified ? "(verified)" : "(unverified)"}
                            </span>
                          </p>
                        ) : null}
                        {user.phoneHint ? (
                          <p className="font-mono text-foreground">
                            {user.phoneHint}{" "}
                            <span className="text-[10px] text-muted-foreground">
                              {user.phoneVerified ? "(verified)" : "(unverified)"}
                            </span>
                          </p>
                        ) : null}
                        {!user.emailHint && !user.phoneHint ? (
                          <span className="text-muted-foreground">
                            No contact recorded
                          </span>
                        ) : null}
                      </td>
                      <td className="py-3 pr-3">
                        <div className="flex flex-wrap gap-1">
                          {user.roles.map((r) => (
                            <Badge key={r} variant="outline">
                              {r}
                            </Badge>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 pr-3">
                        <Badge variant={isSuspended ? "destructive" : "outline"}>
                          {user.status}
                        </Badge>
                        {user.deletionRequestedAt ? (
                          <p className="mt-0.5 text-[10px] text-[#9A6700]">
                            Deletion requested
                          </p>
                        ) : null}
                      </td>
                      <td className="py-3 pr-3 text-muted-foreground">
                        {formatAdminTimestamp(user.lastSignInAt ?? user.createdAt)}
                      </td>
                      <td className="py-3">
                        <Button
                          type="button"
                          size="xs"
                          variant={isSuspended ? "outline" : "destructive"}
                          disabled={isBusy}
                          onClick={() => handleStatusToggle(user)}
                        >
                          {isSuspended ? (
                            <>
                              <CheckCircle2
                                className="size-3 text-[#16865B]"
                                aria-hidden="true"
                              />
                              Reactivate
                            </>
                          ) : (
                            <>
                              <Ban className="size-3" aria-hidden="true" />
                              Suspend
                            </>
                          )}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          currentPage={page}
          totalPages={totalPages}
          basePath="/admin/users"
          queryParams={{ q: q || undefined }}
        />
      </div>
    </div>
  );
}
