"use client";

import * as React from "react";
import { Suspense } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  History,
  ListChecks,
} from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import type {
  DeliveryStatus,
  PaginatedResult,
  RequirementItem,
  RequirementVersionItem,
} from "@/lib/types";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { LottiePlayer } from "@/components/ui/lottie-player";
import {
  PageTransition,
  StaggerItem,
  StaggerList,
} from "@/components/ui/motion";
import { StatCounter } from "@/components/ui/performative";
import {
  formatBdt,
  formatDateTime,
  formatShortDate,
  unwrapEntity,
} from "@/components/client/format";

const PAGE_LIMIT = 20;

const DELIVERY_FILTERS: Array<{ value: string; label: string }> = [
  { value: "", label: "All delivery statuses" },
  { value: "DELIVERED", label: "Delivered (needs sign-off)" },
  { value: "PENDING", label: "Pending" },
  { value: "ACCEPTED", label: "Accepted" },
  { value: "ISSUE_REPORTED", label: "Issue reported" },
];

interface HistoryVersionEntry extends RequirementVersionItem {
  action?: string | null;
  document?: {
    id: string;
    number: number;
    revision: number;
    kind: string;
    status: string;
    contentHash?: string | null;
  } | null;
  approval?: {
    id: string;
    decision: string;
    comment?: string | null;
    createdAt: string;
    user?: {
      id: string;
      name: string;
    } | null;
  } | null;
}

interface RequirementHistoryPayload {
  id: string;
  projectId: string;
  code: string;
  deliveryStatus: DeliveryStatus;
  currentVersionId: string | null;
  versions: HistoryVersionEntry[];
}

type RequirementHistoryResponse =
  | RequirementHistoryPayload
  | { requirement: RequirementHistoryPayload };

function RequirementHistoryPanel({
  requirementId,
  currentVersionId,
}: {
  requirementId: string;
  currentVersionId: string | null;
}) {
  const historyQuery = useQuery<RequirementHistoryPayload>({
    queryKey: ["requirement-history", requirementId],
    queryFn: async () => {
      const res = await api.get<RequirementHistoryResponse>(
        `/requirements/${encodeURIComponent(requirementId)}/history`
      );
      const resolved = unwrapEntity(res, "requirement");
      if (!resolved) {
        throw new Error("Requirement history payload missing");
      }
      return resolved;
    },
  });

  if (historyQuery.isPending) {
    return (
      <div className="space-y-2 border-t border-border bg-page/60 p-4">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  if (historyQuery.isError || !historyQuery.data) {
    return (
      <div className="border-t border-border bg-page/60 p-4">
        <Alert variant="danger" title="Could not load version history">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {getErrorMessage(
                historyQuery.error,
                "Failed to fetch approved version history."
              )}
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void historyQuery.refetch()}
            >
              Retry
            </Button>
          </div>
        </Alert>
      </div>
    );
  }

  const versions = historyQuery.data.versions ?? [];

  if (versions.length === 0) {
    return (
      <div className="border-t border-border bg-page/60 px-4 py-4 text-xs text-muted">
        No historical versions recorded yet.
      </div>
    );
  }

  return (
    <div className="border-t border-border bg-page/60 px-4 py-4 sm:px-5">
      <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
        <History className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Approved version history ({versions.length})</span>
      </div>

      <ol className="space-y-3">
        {versions.map((version, idx) => {
          const isCurrent = version.id === currentVersionId;
          const versionNumber = versions.length - idx;
          const costLabel = formatBdt(version.costBdt);
          const approvedAt = version.approval?.createdAt ?? version.createdAt;
          const approverName = version.approval?.user?.name;

          return (
            <li
              key={version.id}
              className="rounded-md border border-border bg-surface p-3.5 text-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={isCurrent ? "approved" : "neutral"}>
                    {isCurrent ? `v${versionNumber} · Current` : `v${versionNumber}`}
                  </Badge>
                  {version.action ? (
                    <Badge variant="signature">{version.action}</Badge>
                  ) : null}
                  {version.document ? (
                    <span className="text-xs text-muted">
                      Doc #{version.document.number} &middot; Rev{" "}
                      {version.document.revision}
                    </span>
                  ) : null}
                </div>
                <span className="text-xs text-muted">
                  {formatDateTime(approvedAt)}
                </span>
              </div>

              <p className="mt-2 font-semibold text-ink">{version.title}</p>
              <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-ink/85">
                {version.details}
              </p>

              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                <span>
                  <strong className="font-medium text-ink">Deadline:</strong>{" "}
                  {formatShortDate(version.deadline)}
                </span>
                {costLabel ? (
                  <span>
                    <strong className="font-medium text-ink">Cost:</strong>{" "}
                    {costLabel}
                  </span>
                ) : null}
                <span>
                  <strong className="font-medium text-ink">Recorded:</strong>{" "}
                  {approverName
                    ? `Approved by ${approverName}`
                    : "Approved scope record"}
                </span>
              </div>

              {version.sourceQuote ? (
                <blockquote className="mt-2.5 border-l-2 border-border-strong pl-2.5 text-xs italic text-muted">
                  &ldquo;{version.sourceQuote}&rdquo;
                </blockquote>
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function ClientProgressContent() {
  const params = useParams<{ id: string }>();
  const projectId = params?.id ?? "";
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const deliveryFilter = searchParams.get("deliveryStatus") ?? "";
  const rawPage = Number.parseInt(searchParams.get("page") ?? "1", 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;

  const [expandedIds, setExpandedIds] = React.useState<Record<string, boolean>>(
    {}
  );
  const [issueTarget, setIssueTarget] = React.useState<RequirementItem | null>(
    null
  );
  const [issueComment, setIssueComment] = React.useState("");
  const [issueError, setIssueError] = React.useState<string | null>(null);
  const [acceptingId, setAcceptingId] = React.useState<string | null>(null);

  const requirementsQuery = useQuery<PaginatedResult<RequirementItem>>({
    queryKey: [
      "requirements",
      "client",
      projectId,
      { deliveryStatus: deliveryFilter, page, limit: PAGE_LIMIT },
    ],
    queryFn: () => {
      const qs = new URLSearchParams();
      qs.set("page", String(page));
      qs.set("limit", String(PAGE_LIMIT));
      if (deliveryFilter) {
        qs.set("deliveryStatus", deliveryFilter);
      }
      return api.get<PaginatedResult<RequirementItem>>(
        `/projects/${encodeURIComponent(projectId)}/requirements?${qs.toString()}`
      );
    },
    enabled: Boolean(projectId),
  });

  const acceptanceMutation = useMutation({
    mutationFn: async (input: {
      requirementId: string;
      decision: "ACCEPTED" | "ISSUE_REPORTED";
      comment?: string;
    }) => {
      return api.post(
        `/requirements/${encodeURIComponent(input.requirementId)}/acceptance`,
        {
          decision: input.decision,
          ...(input.comment ? { comment: input.comment } : {}),
        }
      );
    },
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({
        queryKey: ["requirements", "client", projectId],
      });
      await queryClient.invalidateQueries({
        queryKey: ["requirement-history", variables.requirementId],
      });
      if (variables.decision === "ACCEPTED") {
        toast({
          title: "Delivery accepted",
          description: "This requirement has been marked as accepted.",
          variant: "success",
        });
      } else {
        setIssueTarget(null);
        setIssueComment("");
        setIssueError(null);
        toast({
          title: "Issue reported",
          description: "Your feedback has been sent to the team lead.",
          variant: "info",
        });
      }
    },
    onError: (err, variables) => {
      const message = getErrorMessage(
        err,
        "Unable to record your delivery response."
      );
      if (variables.decision === "ISSUE_REPORTED") {
        setIssueError(message);
      } else {
        toast({
          title: "Action failed",
          description: message,
          variant: "danger",
        });
      }
    },
    onSettled: () => {
      setAcceptingId(null);
    },
  });

  function updateUrlParams(nextFilter: string, nextPage: number) {
    const next = new URLSearchParams(searchParams.toString());
    if (nextFilter) {
      next.set("deliveryStatus", nextFilter);
    } else {
      next.delete("deliveryStatus");
    }
    next.set("page", String(nextPage));
    router.push(`/client/projects/${projectId}/progress?${next.toString()}`);
  }

  function toggleHistory(reqId: string) {
    setExpandedIds((prev) => ({ ...prev, [reqId]: !prev[reqId] }));
  }

  function handleAcceptDelivery(req: RequirementItem) {
    setAcceptingId(req.id);
    acceptanceMutation.mutate({
      requirementId: req.id,
      decision: "ACCEPTED",
    });
  }

  function handleOpenIssueDialog(req: RequirementItem) {
    setIssueTarget(req);
    setIssueComment("");
    setIssueError(null);
  }

  function handleSubmitIssue(event: React.FormEvent) {
    event.preventDefault();
    if (!issueTarget) return;
    const trimmed = issueComment.trim();
    if (!trimmed) {
      setIssueError("Please describe the issue before submitting.");
      return;
    }
    setIssueError(null);
    acceptanceMutation.mutate({
      requirementId: issueTarget.id,
      decision: "ISSUE_REPORTED",
      comment: trimmed,
    });
  }

  const items = requirementsQuery.data?.items ?? [];
  const total = requirementsQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));
  const deliveredCount = items.filter(
    (item) => item.deliveryStatus === "DELIVERED"
  ).length;
  const acceptedCount = items.filter(
    (item) => item.deliveryStatus === "ACCEPTED"
  ).length;

  return (
    <PageTransition className="space-y-5">
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,33,61,0.04)] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-signature/20 bg-signature-tint text-signature">
            <ListChecks className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-ink">
              Approved Requirement Ledger
            </h2>
            <p className="mt-0.5 text-sm text-muted">
              Every approved promise, its agreed timeline and cost, and delivery
              acceptance status.
            </p>
          </div>
        </div>

        <div className="w-full sm:w-64">
          <Label htmlFor="delivery-filter" className="sr-only">
            Filter by delivery status
          </Label>
          <Select
            id="delivery-filter"
            value={deliveryFilter}
            onChange={(e) => updateUrlParams(e.target.value, 1)}
            className="min-h-[44px]"
          >
            {DELIVERY_FILTERS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {!requirementsQuery.isPending && !requirementsQuery.isError && total > 0 ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <Card>
            <CardContent className="p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Approved promises
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-ink tabular-nums">
                <StatCounter target={total} durationMs={450} />
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Awaiting sign-off (page)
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

      {deliveredCount > 0 ? (
        <Alert variant="info" title="Delivery awaiting your sign-off">
          {deliveredCount === 1
            ? "1 delivered requirement is ready for your acceptance or issue report."
            : `${deliveredCount} delivered requirements are ready for your acceptance or issue report.`}
        </Alert>
      ) : null}

      {requirementsQuery.isPending ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <Skeleton key={idx} className="h-44 w-full" />
          ))}
        </div>
      ) : requirementsQuery.isError ? (
        <Alert variant="danger" title="Unable to load requirements">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {getErrorMessage(
                requirementsQuery.error,
                "Failed to fetch approved requirements."
              )}
            </span>
            <Button
              variant="secondary"
              size="sm"
              className="min-h-[40px]"
              onClick={() => void requirementsQuery.refetch()}
            >
              Retry
            </Button>
          </div>
        </Alert>
      ) : items.length === 0 ? (
        <EmptyState
          illustration={<LottiePlayer name="seal-approve" size={52} />}
          title={
            deliveryFilter
              ? "No matching requirements"
              : "No approved requirements yet"
          }
          description={
            deliveryFilter
              ? "Try clearing the delivery status filter to see all approved requirements."
              : "Approved requirements appear here once you approve a request document."
          }
          action={
            deliveryFilter ? (
              <Button
                variant="secondary"
                className="min-h-[44px]"
                onClick={() => updateUrlParams("", 1)}
              >
                Show all requirements
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <StaggerList className="space-y-4">
            {items.map((req) => {
              const version = req.currentVersion;
              const isExpanded = Boolean(expandedIds[req.id]);
              const costLabel = formatBdt(version?.costBdt);
              const isDelivered = req.deliveryStatus === "DELIVERED";
              const isAcceptingThis =
                acceptingId === req.id && acceptanceMutation.isPending;

              return (
                <StaggerItem key={req.id}>
                  <Card className="overflow-hidden">
                    <CardHeader className="pb-3">
                      <div className="flex flex-wrap items-start justify-between gap-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <code className="rounded border border-border bg-page px-2 py-0.5 font-mono text-xs font-semibold text-ink">
                            {req.code}
                          </code>
                          <StatusBadge status={req.deliveryStatus} />
                        </div>

                        {version?.deadline || costLabel ? (
                          <div className="flex flex-wrap items-center gap-3 text-xs text-muted tabular-nums">
                            {version?.deadline ? (
                              <span className="inline-flex items-center gap-1">
                                <Calendar
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                <span>Due {formatShortDate(version.deadline)}</span>
                              </span>
                            ) : null}
                            {costLabel ? (
                              <span className="font-semibold text-ink">
                                {costLabel}
                              </span>
                            ) : null}
                          </div>
                        ) : null}
                      </div>

                      <CardTitle className="pt-1 text-base">
                        {version?.title ?? "Approved requirement"}
                      </CardTitle>
                    </CardHeader>

                    <CardContent className="space-y-4">
                      {version?.details ? (
                        <p className="whitespace-pre-line text-sm leading-relaxed text-ink/90">
                          {version.details}
                        </p>
                      ) : null}

                      {version?.sourceQuote ? (
                        <blockquote className="rounded-md border border-border bg-page px-3 py-2 text-xs italic text-muted">
                          Source quote: &ldquo;{version.sourceQuote}&rdquo;
                        </blockquote>
                      ) : null}

                      <div className="flex flex-col gap-2.5 border-t border-border pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                        <Button
                          variant="ghost"
                          size="md"
                          aria-expanded={isExpanded}
                          onClick={() => toggleHistory(req.id)}
                          className="min-h-[44px] w-full justify-between px-3 text-muted hover:text-ink sm:w-auto sm:justify-center"
                        >
                          <span className="inline-flex items-center gap-2">
                            <History className="h-4 w-4" aria-hidden="true" />
                            <span>
                              {isExpanded ? "Hide history" : "Version history"}
                            </span>
                          </span>
                          {isExpanded ? (
                            <ChevronUp className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="h-4 w-4" aria-hidden="true" />
                          )}
                        </Button>

                        {isDelivered ? (
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                            <Button
                              variant="approved"
                              size="md"
                              isLoading={isAcceptingThis}
                              disabled={acceptanceMutation.isPending}
                              onClick={() => handleAcceptDelivery(req)}
                              className="min-h-[44px] w-full sm:w-auto"
                            >
                              <CheckCircle2
                                className="h-4 w-4"
                                aria-hidden="true"
                              />
                              <span>Accept delivery</span>
                            </Button>
                            <Button
                              variant="danger-outline"
                              size="md"
                              disabled={acceptanceMutation.isPending}
                              onClick={() => handleOpenIssueDialog(req)}
                              className="min-h-[44px] w-full sm:w-auto"
                            >
                              <AlertTriangle
                                className="h-4 w-4"
                                aria-hidden="true"
                              />
                              <span>Report issue</span>
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    </CardContent>

                    {isExpanded ? (
                      <RequirementHistoryPanel
                        requirementId={req.id}
                        currentVersionId={req.currentVersionId}
                      />
                    ) : null}
                  </Card>
                </StaggerItem>
              );
            })}
          </StaggerList>

          {totalPages > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-sm">
              <p className="text-xs text-muted">
                Page {page} of {totalPages} ({total} total)
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="md"
                  className="min-h-[44px]"
                  disabled={page <= 1}
                  onClick={() => updateUrlParams(deliveryFilter, page - 1)}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Previous</span>
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  className="min-h-[44px]"
                  disabled={page >= totalPages}
                  onClick={() => updateUrlParams(deliveryFilter, page + 1)}
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}

      <Dialog
        open={Boolean(issueTarget)}
        onOpenChange={(open) => {
          if (!open && !acceptanceMutation.isPending) {
            setIssueTarget(null);
            setIssueError(null);
          }
        }}
        title={
          issueTarget
            ? `Report issue on ${issueTarget.code}`
            : "Report delivery issue"
        }
        description="Describe what does not match the approved requirement so the team can resolve it."
        footer={
          <>
            <Button
              variant="secondary"
              className="min-h-[44px]"
              disabled={acceptanceMutation.isPending}
              onClick={() => setIssueTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="report-issue-form"
              variant="danger"
              className="min-h-[44px]"
              isLoading={
                acceptanceMutation.isPending && acceptingId === null
              }
            >
              Submit issue report
            </Button>
          </>
        }
      >
        <form
          id="report-issue-form"
          onSubmit={handleSubmitIssue}
          className="space-y-4"
        >
          {issueError ? (
            <Alert variant="danger" title="Could not report issue">
              {issueError}
            </Alert>
          ) : null}

          {issueTarget?.currentVersion?.title ? (
            <div className="rounded-md border border-border bg-page px-3 py-2 text-xs text-muted">
              <strong className="font-medium text-ink">Requirement:</strong>{" "}
              {issueTarget.currentVersion.title}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="issue-comment" required>
              Issue details
            </Label>
            <Textarea
              id="issue-comment"
              rows={4}
              value={issueComment}
              onChange={(e) => setIssueComment(e.target.value)}
              placeholder="Explain what is missing, broken, or different from the agreed scope..."
              disabled={acceptanceMutation.isPending}
              error={Boolean(issueError)}
            />
          </div>
        </form>
      </Dialog>
    </PageTransition>
  );
}

export default function ClientProgressPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-56" />
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
      }
    >
      <ClientProgressContent />
    </Suspense>
  );
}
