"use client";

import * as React from "react";
import { Suspense } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  History,
  ListChecks,
  PackageCheck,
} from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import type {
  DeliveryStatus,
  PaginatedResult,
  RequirementItem,
} from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Label } from "@/components/ui/label";
import { LottiePlayer } from "@/components/ui/lottie-player";
import { PageTransition } from "@/components/ui/motion";
import { StatCounter } from "@/components/ui/performative";
import { Select } from "@/components/ui/select";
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
import {
  ArchivedProjectNotice,
  formatBdt,
  formatDate,
  formatDateTime,
  PaginationBar,
  QueryErrorAlert,
  useProjectDetail,
} from "@/components/workspace/workspace-helpers";

const PAGE_LIMIT = 20;

interface WorkspaceRequirement extends RequirementItem {
  versionNumber?: number;
  taskCounts?: {
    total: number;
    todo: number;
    inProgress: number;
    review: number;
    done: number;
    blocked: number;
    needsReview: number;
  };
}

interface RequirementHistoryVersion {
  id: string;
  title: string;
  details: string;
  deadline: string | null;
  costBdt: string | null;
  sourceId: string | null;
  sourceQuote: string | null;
  createdAt: string;
  action: "ADD" | "UPDATE" | "REMOVE" | null;
  document: {
    id: string;
    number: number;
    revision: number;
    kind: string;
    status: string;
    contentHash: string | null;
  } | null;
  approval: {
    id: string;
    decision: string;
    comment: string | null;
    contentHash: string;
    createdAt: string;
    user: {
      id: string;
      name: string;
    };
  } | null;
}

interface RequirementHistoryPayload {
  id: string;
  projectId: string;
  code: string;
  deliveryStatus: DeliveryStatus;
  currentVersionId: string | null;
  versions: RequirementHistoryVersion[];
}

type RequirementHistoryResponse =
  | RequirementHistoryPayload
  | { requirement: RequirementHistoryPayload };

function parseDeliveryFilter(raw: string | null): DeliveryStatus | "ALL" {
  if (
    raw === "PENDING" ||
    raw === "DELIVERED" ||
    raw === "ACCEPTED" ||
    raw === "ISSUE_REPORTED"
  ) {
    return raw;
  }
  return "ALL";
}

function RequirementHistoryPanel({ requirementId }: { requirementId: string }) {
  const historyQuery = useQuery<RequirementHistoryPayload>({
    queryKey: ["requirement", requirementId, "history"],
    queryFn: async () => {
      const res = await api.get<RequirementHistoryResponse>(
        `/requirements/${encodeURIComponent(requirementId)}/history`
      );
      return "requirement" in res ? res.requirement : res;
    },
    enabled: Boolean(requirementId),
  });

  if (historyQuery.isPending) {
    return (
      <div className="space-y-2 p-4" aria-busy="true" aria-label="Loading version history">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  if (historyQuery.isError || !historyQuery.data) {
    return (
      <div className="p-4">
        <QueryErrorAlert
          title="Could not load requirement history"
          error={historyQuery.error}
          fallback="Failed to load approved version history."
          onRetry={() => void historyQuery.refetch()}
        />
      </div>
    );
  }

  const versions = historyQuery.data.versions ?? [];
  const totalVersions = versions.length;

  if (totalVersions === 0) {
    return (
      <div className="p-4 text-sm text-muted">
        No approved version history recorded yet.
      </div>
    );
  }

  return (
    <div className="space-y-3 bg-page/70 p-4 sm:p-5">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
        <History className="h-3.5 w-3.5 text-signature" aria-hidden="true" />
        <span>Approved version ledger ({totalVersions})</span>
      </div>

      <div className="space-y-2.5">
        {versions.map((ver, index) => {
          // Backend returns versions ordered createdAt desc, so newest is vN and oldest is v1.
          const versionNum = totalVersions - index;
          const isCurrent = ver.id === historyQuery.data.currentVersionId;
          const hash =
            ver.approval?.contentHash || ver.document?.contentHash || "";

          return (
            <div
              key={ver.id}
              className="rounded-lg border border-border bg-surface p-4 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={isCurrent ? "approved" : "neutral"}>
                    v{versionNum}
                    {isCurrent ? " · Current" : ""}
                  </Badge>
                  {ver.action ? (
                    <Badge
                      variant={
                        ver.action === "REMOVE"
                          ? "danger"
                          : ver.action === "UPDATE"
                            ? "attention"
                            : "signature"
                      }
                    >
                      {ver.action}
                    </Badge>
                  ) : null}
                  {ver.document ? (
                    <span className="text-xs text-muted">
                      Doc #{ver.document.number} · Rev {ver.document.revision}
                    </span>
                  ) : null}
                </div>

                {hash ? (
                  <code
                    title={hash}
                    className="rounded border border-border bg-page px-2 py-0.5 font-mono text-[11px] text-ink"
                  >
                    #{hash.slice(0, 12)}
                  </code>
                ) : null}
              </div>

              <div>
                <p className="font-document text-sm font-semibold text-ink">
                  {ver.title}
                </p>
                <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-ink/90">
                  {ver.details}
                </p>
              </div>

              {ver.sourceQuote ? (
                <p className="border-l-2 border-border-strong pl-2.5 text-xs italic text-muted">
                  Source: &ldquo;{ver.sourceQuote}&rdquo;
                </p>
              ) : null}

              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-border pt-2 text-xs text-muted">
                <span>
                  <strong className="text-ink">Cost:</strong>{" "}
                  {formatBdt(ver.costBdt)}
                </span>
                <span>
                  <strong className="text-ink">Deadline:</strong>{" "}
                  {formatDate(ver.deadline)}
                </span>
                <span>
                  <strong className="text-ink">Approved by:</strong>{" "}
                  {ver.approval?.user?.name ?? "—"}
                </span>
                <span>
                  <strong className="text-ink">Approved at:</strong>{" "}
                  {formatDateTime(ver.approval?.createdAt ?? ver.createdAt)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function RequirementsPageContent() {
  const params = useParams<{ id: string }>();
  const projectId = params?.id ?? "";
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { isLead, isArchived } = useProjectDetail(projectId);

  const deliveryFilter = parseDeliveryFilter(
    searchParams.get("deliveryStatus")
  );
  const rawPage = Number.parseInt(searchParams.get("page") ?? "1", 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;

  const [expandedIds, setExpandedIds] = React.useState<Record<string, boolean>>(
    {}
  );
  const [deliveringId, setDeliveringId] = React.useState<string | null>(null);

  const requirementsQuery = useQuery<PaginatedResult<WorkspaceRequirement>>({
    queryKey: [
      "project",
      projectId,
      "requirements",
      { deliveryStatus: deliveryFilter, page, limit: PAGE_LIMIT },
    ],
    queryFn: () => {
      const qs = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_LIMIT),
      });
      if (deliveryFilter !== "ALL") {
        qs.set("deliveryStatus", deliveryFilter);
      }
      return api.get<PaginatedResult<WorkspaceRequirement>>(
        `/projects/${encodeURIComponent(projectId)}/requirements?${qs.toString()}`
      );
    },
    enabled: Boolean(projectId),
  });

  const deliverMutation = useMutation({
    mutationFn: (requirementId: string) =>
      api.post(`/requirements/${encodeURIComponent(requirementId)}/deliver`),
    onMutate: (requirementId) => {
      setDeliveringId(requirementId);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["project", projectId, "requirements"],
      });
      toast({
        title: "Requirement marked delivered",
        description: "The client can now accept delivery or report an issue.",
        variant: "success",
      });
    },
    onError: (err) => {
      toast({
        title: "Cannot mark delivered",
        description: getErrorMessage(
          err,
          "Ensure all linked tasks are marked DONE before delivery."
        ),
        variant: "danger",
      });
    },
    onSettled: () => {
      setDeliveringId(null);
    },
  });

  function updateFilters(updates: {
    deliveryStatus?: DeliveryStatus | "ALL";
    page?: number;
  }) {
    const next = new URLSearchParams(searchParams.toString());
    if (updates.deliveryStatus !== undefined) {
      if (updates.deliveryStatus === "ALL") next.delete("deliveryStatus");
      else next.set("deliveryStatus", updates.deliveryStatus);
      next.set("page", "1");
    }
    if (updates.page !== undefined) {
      next.set("page", String(updates.page));
    }
    const qs = next.toString();
    router.push(
      qs
        ? `/app/projects/${projectId}/requirements?${qs}`
        : `/app/projects/${projectId}/requirements`
    );
  }

  function toggleRow(reqId: string) {
    setExpandedIds((prev) => ({ ...prev, [reqId]: !prev[reqId] }));
  }

  const requirements = requirementsQuery.data?.items ?? [];
  const total = requirementsQuery.data?.total ?? 0;
  const deliveredCount = requirements.filter(
    (r) => r.deliveryStatus === "DELIVERED"
  ).length;
  const acceptedCount = requirements.filter(
    (r) => r.deliveryStatus === "ACCEPTED"
  ).length;

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,33,61,0.04)] sm:p-6">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-signature/20 bg-signature-tint text-signature">
            <ListChecks className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              Requirement ledger
            </h1>
            <p className="mt-0.5 text-sm text-muted">
              Client-approved scope items, immutable version history, and delivery
              tracking.
            </p>
          </div>
        </div>
      </div>

      {!requirementsQuery.isPending && !requirementsQuery.isError && total > 0 ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <Card>
            <CardContent className="p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Approved scope items
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-ink tabular-nums">
                <StatCounter target={total} durationMs={450} />
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Delivered (page)
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-signature tabular-nums">
                <StatCounter target={deliveredCount} durationMs={450} />
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Accepted (page)
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-approved tabular-nums">
                <StatCounter target={acceptedCount} durationMs={450} />
              </p>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {isArchived ? <ArchivedProjectNotice /> : null}

      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-surface p-4 shadow-[0_1px_2px_rgba(20,33,61,0.03)]">
        <div className="w-full space-y-1 sm:w-56">
          <Label htmlFor="req-filter-delivery">Delivery status</Label>
          <Select
            id="req-filter-delivery"
            value={deliveryFilter}
            onChange={(e) =>
              updateFilters({
                deliveryStatus: e.target.value as DeliveryStatus | "ALL",
              })
            }
          >
            <option value="ALL">All delivery statuses</option>
            <option value="PENDING">Pending</option>
            <option value="DELIVERED">Delivered</option>
            <option value="ACCEPTED">Accepted</option>
            <option value="ISSUE_REPORTED">Issue reported</option>
          </Select>
        </div>

        {deliveryFilter !== "ALL" ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => updateFilters({ deliveryStatus: "ALL" })}
          >
            Clear filter
          </Button>
        ) : null}
      </div>

      {requirementsQuery.isPending ? (
        <div
          className="space-y-3"
          aria-busy="true"
          aria-label="Loading requirements"
        >
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-56 w-full" />
        </div>
      ) : requirementsQuery.isError ? (
        <QueryErrorAlert
          title="Unable to load requirement ledger"
          error={requirementsQuery.error}
          fallback="Failed to fetch approved requirements."
          onRetry={() => void requirementsQuery.refetch()}
        />
      ) : requirements.length === 0 ? (
        <EmptyState
          illustration={<LottiePlayer name="seal-approve" size={52} />}
          title={
            deliveryFilter !== "ALL"
              ? "No requirements match this delivery status"
              : "No approved requirements yet"
          }
          description="Requirements enter the ledger once a draft or change document is approved by the client."
        />
      ) : (
        <div className="space-y-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <span className="sr-only">Expand history</span>
                </TableHead>
                <TableHead>Code</TableHead>
                <TableHead>Requirement</TableHead>
                <TableHead>Version</TableHead>
                <TableHead>Cost (BDT)</TableHead>
                <TableHead>Deadline</TableHead>
                <TableHead>Delivery</TableHead>
                {isLead ? (
                  <TableHead className="text-right">Action</TableHead>
                ) : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {requirements.map((req) => {
                const isExpanded = Boolean(expandedIds[req.id]);
                const counts = req.taskCounts;
                const canDeliverStatus =
                  req.deliveryStatus === "PENDING" ||
                  req.deliveryStatus === "ISSUE_REPORTED";
                const allTasksDone =
                  Boolean(counts) &&
                  counts!.total > 0 &&
                  counts!.done === counts!.total;
                const isDelivering =
                  deliverMutation.isPending && deliveringId === req.id;

                let deliverHint: string | null = null;
                if (canDeliverStatus && counts) {
                  if (counts.total === 0) {
                    deliverHint = "Add & complete at least 1 task";
                  } else if (counts.done < counts.total) {
                    deliverHint = `${counts.done}/${counts.total} tasks done`;
                  }
                }

                return (
                  <React.Fragment key={req.id}>
                    <TableRow>
                      <TableCell className="pr-0">
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          aria-label={`Toggle version history for ${req.code}`}
                          onClick={() => toggleRow(req.id)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted hover:bg-surface-subtle hover:text-ink cursor-pointer"
                        >
                          {isExpanded ? (
                            <ChevronDown
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                          ) : (
                            <ChevronRight
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      </TableCell>
                      <TableCell className="font-mono text-xs font-semibold text-ink whitespace-nowrap">
                        {req.code}
                      </TableCell>
                      <TableCell className="max-w-sm">
                        <button
                          type="button"
                          onClick={() => toggleRow(req.id)}
                          className="text-left font-medium text-ink hover:text-signature cursor-pointer"
                        >
                          {req.currentVersion?.title ?? "Untitled requirement"}
                        </button>
                        {counts ? (
                          <p className="mt-0.5 text-xs text-muted">
                            {counts.done}/{counts.total} tasks done
                            {counts.needsReview > 0
                              ? ` · ${counts.needsReview} needs review`
                              : ""}
                          </p>
                        ) : null}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Badge variant="neutral">
                          {req.versionNumber ? `v${req.versionNumber}` : "v1+"}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs">
                        {formatBdt(req.currentVersion?.costBdt)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-muted">
                        {formatDate(req.currentVersion?.deadline)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <StatusBadge status={req.deliveryStatus} />
                      </TableCell>
                      {isLead ? (
                        <TableCell className="text-right whitespace-nowrap">
                          {canDeliverStatus ? (
                            <div className="inline-flex flex-col items-end gap-1">
                              <Button
                                variant="approved"
                                size="sm"
                                disabled={
                                  isArchived || !allTasksDone || isDelivering
                                }
                                isLoading={isDelivering}
                                title={deliverHint ?? "Mark requirement delivered"}
                                onClick={() => deliverMutation.mutate(req.id)}
                              >
                                <PackageCheck
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                <span>Mark delivered</span>
                              </Button>
                              {!allTasksDone && deliverHint ? (
                                <span className="text-[11px] text-muted">
                                  {deliverHint}
                                </span>
                              ) : null}
                            </div>
                          ) : req.deliveryStatus === "ACCEPTED" ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-approved">
                              <CheckCircle2
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              <span>Accepted</span>
                            </span>
                          ) : (
                            <span className="text-xs text-muted">
                              Awaiting client
                            </span>
                          )}
                        </TableCell>
                      ) : null}
                    </TableRow>

                    {isExpanded ? (
                      <TableRow className="hover:bg-transparent">
                        <TableCell
                          colSpan={isLead ? 8 : 7}
                          className="p-0 border-t border-border"
                        >
                          <RequirementHistoryPanel requirementId={req.id} />
                        </TableCell>
                      </TableRow>
                    ) : null}
                  </React.Fragment>
                );
              })}
            </TableBody>
          </Table>

          <PaginationBar
            page={page}
            limit={PAGE_LIMIT}
            total={total}
            onPageChange={(nextPage) => updateFilters({ page: nextPage })}
          />
        </div>
      )}
    </PageTransition>
  );
}

export default function ProjectRequirementsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-56" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <RequirementsPageContent />
    </Suspense>
  );
}
