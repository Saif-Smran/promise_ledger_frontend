"use client";

import * as React from "react";
import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Users } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { AdminUserItem, PaginatedResult, UserStatus } from "@/lib/types";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PageTransition } from "@/components/ui/motion";
import { StatCounter } from "@/components/ui/performative";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/components/ui/cn";

const PAGE_LIMIT = 20;
type StatusFilter = "ALL" | UserStatus;

const STATUS_FILTERS: Array<{ value: StatusFilter; label: string }> = [
  { value: "ALL", label: "All" },
  { value: "PENDING", label: "Pending" },
  { value: "ACTIVE", label: "Active" },
  { value: "SUSPENDED", label: "Suspended" },
];

function parseStatusFilter(raw: string | null): StatusFilter {
  const upper = raw?.toUpperCase();
  if (upper === "PENDING" || upper === "ACTIVE" || upper === "SUSPENDED") {
    return upper;
  }
  return "ALL";
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function AiLimitCell({
  user,
  disabled,
  onSave,
}: {
  user: AdminUserItem;
  disabled: boolean;
  onSave: (userId: string, dailyAiLimit: number) => void;
}) {
  const [draft, setDraft] = React.useState<string | null>(null);
  const displayValue = draft ?? String(user.dailyAiLimit);

  const parsed = Number.parseInt(displayValue, 10);
  const isValid = Number.isFinite(parsed) && parsed >= 0 && parsed <= 10000;
  const isChanged = isValid && parsed !== user.dailyAiLimit;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (isChanged && !disabled) {
          onSave(user.id, parsed);
          setDraft(null);
        }
      }}
      className="flex items-center gap-1.5"
    >
      <Input
        type="number"
        min={0}
        max={10000}
        aria-label={`Daily AI limit for ${user.name}`}
        value={displayValue}
        onChange={(e) => setDraft(e.target.value)}
        disabled={disabled}
        className="h-8 w-20 px-2 text-xs"
      />
      {isChanged ? (
        <Button
          type="submit"
          size="sm"
          variant="secondary"
          className="h-8 px-2.5 text-xs"
          disabled={disabled}
        >
          Save
        </Button>
      ) : null}
    </form>
  );
}

function AdminUsersContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuth();
  const { toast } = useToast();

  const statusFilter = parseStatusFilter(searchParams.get("status"));
  const rawPage = Number.parseInt(searchParams.get("page") ?? "1", 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;

  const usersQuery = useQuery<PaginatedResult<AdminUserItem>>({
    queryKey: ["admin", "users", { status: statusFilter, page, limit: PAGE_LIMIT }],
    queryFn: () => {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_LIMIT),
      });
      if (statusFilter !== "ALL") {
        params.set("status", statusFilter);
      }
      return api.get<PaginatedResult<AdminUserItem>>(
        `/admin/users?${params.toString()}`
      );
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      userId,
      body,
    }: {
      userId: string;
      body: { status?: UserStatus; dailyAiLimit?: number };
    }) => api.patch<AdminUserItem>(`/admin/users/${userId}`, body),
    onSuccess: async (_updated, variables) => {
      await queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      toast({
        title: "User updated",
        description: variables.body.status
          ? `Account status set to ${variables.body.status.toLowerCase()}.`
          : `Daily AI limit updated to ${variables.body.dailyAiLimit}.`,
        variant: "success",
      });
    },
    onError: (err) => {
      toast({
        title: "Update failed",
        description: getErrorMessage(err, "Unable to update user."),
        variant: "danger",
      });
    },
  });

  function updateQueryParams(nextStatus: StatusFilter, nextPage: number) {
    const params = new URLSearchParams(searchParams.toString());
    if (nextStatus === "ALL") {
      params.delete("status");
    } else {
      params.set("status", nextStatus);
    }
    params.set("page", String(nextPage));
    router.push(`/admin/users?${params.toString()}`);
  }

  const items = usersQuery.data?.items ?? [];
  const total = usersQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));
  const pendingCount = items.filter((u) => u.status === "PENDING").length;
  const activeCount = items.filter((u) => u.status === "ACTIVE").length;

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,33,61,0.04)] sm:p-6">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-signature/20 bg-signature-tint text-signature">
            <Users className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              Users &amp; approvals
            </h1>
            <p className="mt-0.5 text-sm text-muted">
              Approve pending team lead signups, manage account access, and set
              daily AI call limits.
            </p>
          </div>
        </div>
      </div>

      {!usersQuery.isPending && !usersQuery.isError && total > 0 ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <Card>
            <CardContent className="p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Matching accounts
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-ink tabular-nums">
                <StatCounter target={total} durationMs={450} />
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Pending approval (page)
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-attention tabular-nums">
                <StatCounter target={pendingCount} durationMs={450} />
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Active (page)
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-approved tabular-nums">
                <StatCounter target={activeCount} durationMs={450} />
              </p>
            </CardContent>
          </Card>
        </div>
      ) : null}

      <div
        role="tablist"
        aria-label="Filter users by status"
        className="flex flex-wrap gap-1.5"
      >
        {STATUS_FILTERS.map((filter) => {
          const active = statusFilter === filter.value;
          return (
            <button
              key={filter.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => updateQueryParams(filter.value, 1)}
              className={cn(
                "rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                active
                  ? "border-signature/30 bg-signature-tint text-signature"
                  : "border-border bg-surface text-muted hover:bg-surface-subtle hover:text-ink"
              )}
            >
              {filter.label}
            </button>
          );
        })}
      </div>

      {usersQuery.isPending ? (
        <Skeleton className="h-72 w-full" />
      ) : usersQuery.isError ? (
        <Alert variant="danger" title="Unable to load users">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {getErrorMessage(
                usersQuery.error,
                "Failed to load platform users."
              )}
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void usersQuery.refetch()}
            >
              Retry
            </Button>
          </div>
        </Alert>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" aria-hidden="true" />}
          title="No matching users"
          description={
            statusFilter === "ALL"
              ? "No user accounts found."
              : `There are currently no users with status ${statusFilter.toLowerCase()}.`
          }
        />
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Daily AI limit</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((u) => {
                const isSelf = currentUser?.id === u.id;
                const isUpdatingThis =
                  updateMutation.isPending &&
                  updateMutation.variables?.userId === u.id;

                return (
                  <TableRow key={u.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium text-ink">
                          {u.name}
                          {isSelf ? (
                            <span className="ml-1.5 text-xs font-normal text-muted">
                              (You)
                            </span>
                          ) : null}
                        </p>
                        <p className="text-xs text-muted">{u.email}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          u.platformRole === "ADMIN" ? "signature" : "neutral"
                        }
                      >
                        {u.platformRole}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={u.status} />
                    </TableCell>
                    <TableCell>
                      <AiLimitCell
                        user={u}
                        disabled={isUpdatingThis}
                        onSave={(userId, dailyAiLimit) =>
                          updateMutation.mutate({
                            userId,
                            body: { dailyAiLimit },
                          })
                        }
                      />
                    </TableCell>
                    <TableCell className="text-xs text-muted whitespace-nowrap">
                      {formatDate(u.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        {u.status === "PENDING" ? (
                          <Button
                            size="sm"
                            variant="approved"
                            disabled={isUpdatingThis}
                            isLoading={
                              isUpdatingThis &&
                              updateMutation.variables?.body.status === "ACTIVE"
                            }
                            onClick={() =>
                              updateMutation.mutate({
                                userId: u.id,
                                body: { status: "ACTIVE" },
                              })
                            }
                          >
                            Approve
                          </Button>
                        ) : null}

                        {u.status === "SUSPENDED" ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={isUpdatingThis}
                            isLoading={
                              isUpdatingThis &&
                              updateMutation.variables?.body.status === "ACTIVE"
                            }
                            onClick={() =>
                              updateMutation.mutate({
                                userId: u.id,
                                body: { status: "ACTIVE" },
                              })
                            }
                          >
                            Reactivate
                          </Button>
                        ) : null}

                        {u.status !== "SUSPENDED" && !isSelf ? (
                          <Button
                            size="sm"
                            variant="danger-outline"
                            disabled={isUpdatingThis}
                            isLoading={
                              isUpdatingThis &&
                              updateMutation.variables?.body.status ===
                                "SUSPENDED"
                            }
                            onClick={() =>
                              updateMutation.mutate({
                                userId: u.id,
                                body: { status: "SUSPENDED" },
                              })
                            }
                          >
                            Suspend
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          {totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-border pt-4 text-sm">
              <p className="text-xs text-muted">
                Page {page} of {totalPages} ({total} total)
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => updateQueryParams(statusFilter, page - 1)}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Previous</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => updateQueryParams(statusFilter, page + 1)}
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </PageTransition>
  );
}

export default function AdminUsersPage() {
  return (
    <Suspense fallback={<Skeleton className="h-80 w-full" />}>
      <AdminUsersContent />
    </Suspense>
  );
}
