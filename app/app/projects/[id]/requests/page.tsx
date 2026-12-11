"use client";

import * as React from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  GitPullRequest,
  Sparkles,
} from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import type {
  FeatureRequestItem,
  FeatureRequestStatus,
  PaginatedResult,
  RequirementItem,
  ScopeCheckItem,
} from "@/lib/types";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import {
  ArchivedProjectNotice,
  formatBdt,
  formatDateTime,
  PaginationBar,
  QueryErrorAlert,
  useProjectDetail,
} from "@/components/workspace/workspace-helpers";

const PAGE_LIMIT = 15;

type LeadDecisionType =
  | "COVERED"
  | "ACCEPT"
  | "ASK_INFO"
  | "DEFER"
  | "REJECT";

interface WorkspaceFeatureRequest extends FeatureRequestItem {
  createdBy?: {
    id: string;
    name: string;
    email?: string;
  } | null;
  document?: {
    id: string;
    number: number;
    revision: number;
    status: string;
  } | null;
  scopeCheck?: ScopeCheckItem | null;
  latestScopeCheck?: ScopeCheckItem | null;
  scopeChecks?: ScopeCheckItem[];
}

type FeatureRequestsResponse =
  | PaginatedResult<WorkspaceFeatureRequest>
  | WorkspaceFeatureRequest[]
  | { featureRequests: WorkspaceFeatureRequest[]; total?: number };

interface DecisionResponse {
  featureRequest?: WorkspaceFeatureRequest;
  document?: { id: string; number?: number; revision?: number } | null;
  documentId?: string | null;
}

function unwrapRequests(data: FeatureRequestsResponse | undefined): {
  items: WorkspaceFeatureRequest[];
  total: number;
} {
  if (!data) return { items: [], total: 0 };
  if (Array.isArray(data)) return { items: data, total: data.length };
  if ("items" in data && Array.isArray(data.items)) {
    return { items: data.items, total: data.total ?? data.items.length };
  }
  if ("featureRequests" in data && Array.isArray(data.featureRequests)) {
    return {
      items: data.featureRequests,
      total: data.total ?? data.featureRequests.length,
    };
  }
  return { items: [], total: 0 };
}

function getLatestScopeCheck(
  req: WorkspaceFeatureRequest
): ScopeCheckItem | null {
  return (
    req.scopeCheck ??
    req.latestScopeCheck ??
    (req.scopeChecks && req.scopeChecks.length > 0 ? req.scopeChecks[0] : null) ??
    null
  );
}

function parseRequestStatusFilter(
  raw: string | null
): "ALL" | FeatureRequestStatus {
  const valid: FeatureRequestStatus[] = [
    "DRAFT",
    "UNDER_REVIEW",
    "NEEDS_INFO",
    "AWAITING_CLIENT_APPROVAL",
    "APPROVED",
    "DECLINED",
    "DEFERRED",
    "REJECTED",
    "COVERED",
  ];
  if (raw && valid.includes(raw as FeatureRequestStatus)) {
    return raw as FeatureRequestStatus;
  }
  return "ALL";
}

function LeadDecisionForm({
  projectId,
  request,
  approvedReqs,
  isArchived,
  onSuccess,
}: {
  projectId: string;
  request: WorkspaceFeatureRequest;
  approvedReqs: RequirementItem[];
  isArchived: boolean;
  onSuccess: (createdDocumentId: string | null) => void;
}) {
  const { toast } = useToast();
  const [decision, setDecision] = React.useState<LeadDecisionType>("ACCEPT");
  const [reason, setReason] = React.useState("");
  const [extraCostBdt, setExtraCostBdt] = React.useState("");
  const [extraDays, setExtraDays] = React.useState("");
  const [action, setAction] = React.useState<"ADD" | "UPDATE">("ADD");
  const [targetRequirementId, setTargetRequirementId] = React.useState("");
  const [reqTitle, setReqTitle] = React.useState("");
  const [reqDetails, setReqDetails] = React.useState(request.text);
  const [formError, setFormError] = React.useState<string | null>(null);

  const decisionMutation = useMutation({
    mutationFn: async () => {
      const trimmedReason = reason.trim();

      if ((decision === "REJECT" || decision === "ASK_INFO") && !trimmedReason) {
        throw new Error(
          decision === "REJECT"
            ? "A reason is required when rejecting a feature request."
            : "A question or reason is required when asking for info."
        );
      }

      if (decision === "ACCEPT") {
        if (!reqTitle.trim()) {
          throw new Error(
            "Requirement title is required to create the change document."
          );
        }
        if (!reqDetails.trim()) {
          throw new Error(
            "Requirement details are required to create the change document."
          );
        }
        if (action === "UPDATE" && !targetRequirementId) {
          throw new Error(
            "Select the existing approved requirement to update."
          );
        }
        if (extraCostBdt.trim()) {
          const parsed = Number(extraCostBdt.trim());
          if (!Number.isFinite(parsed) || parsed < 0) {
            throw new Error("Extra cost (BDT) must be a non-negative number.");
          }
        }
        if (extraDays.trim()) {
          const parsedDays = Number.parseInt(extraDays.trim(), 10);
          if (!Number.isFinite(parsedDays) || parsedDays < 0) {
            throw new Error("Extra days must be a non-negative integer.");
          }
        }
      }

      const payload: Record<string, unknown> = {
        decision,
        ...(trimmedReason ? { decisionReason: trimmedReason } : {}),
      };

      if (decision === "ACCEPT") {
        payload.action = action;
        if (action === "UPDATE") {
          payload.targetRequirementId = targetRequirementId;
        }
        payload.title = reqTitle.trim();
        payload.details = reqDetails.trim();
        payload.extraCostBdt = extraCostBdt.trim()
          ? Number(extraCostBdt.trim())
          : 0;
        payload.extraDays = extraDays.trim()
          ? Number.parseInt(extraDays.trim(), 10)
          : 0;
      }

      return api.post<DecisionResponse>(
        `/feature-requests/${encodeURIComponent(request.id)}/decision`,
        payload
      );
    },
    onSuccess: (res) => {
      setFormError(null);
      const docId =
        res.document?.id ??
        res.featureRequest?.documentId ??
        res.documentId ??
        null;
      toast({
        title:
          decision === "ACCEPT"
            ? "Request accepted — Change Document created"
            : `Decision recorded (${decision.replace(/_/g, " ")})`,
        description: docId
          ? "Review and send the generated Change Document to the client."
          : "The client request status has been updated.",
        variant: "success",
      });
      onSuccess(docId);
    },
    onError: (err) => {
      setFormError(getErrorMessage(err, "Unable to submit decision."));
    },
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setFormError(null);
        decisionMutation.mutate();
      }}
      className="space-y-4 rounded-lg border border-border bg-surface p-4"
      noValidate
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-ink">Lead decision</h4>
        <span className="text-xs text-muted">
          {decision === "ACCEPT"
            ? "Creates a Change Document (no tasks exist until client approves)"
            : "Updates request status for the client"}
        </span>
      </div>

      {formError ? (
        <Alert variant="danger" title="Decision validation error">
          {formError}
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`decision-type-${request.id}`} required>
            Decision
          </Label>
          <Select
            id={`decision-type-${request.id}`}
            value={decision}
            disabled={decisionMutation.isPending || isArchived}
            onChange={(e) => {
              setFormError(null);
              setDecision(e.target.value as LeadDecisionType);
            }}
          >
            <option value="COVERED">
              COVERED — Already in approved scope
            </option>
            <option value="ACCEPT">
              ACCEPT — Create Change Document
            </option>
            <option value="ASK_INFO">
              ASK_INFO — Ask client for clarification
            </option>
            <option value="DEFER">DEFER — Defer to later</option>
            <option value="REJECT">REJECT — Reject with reason</option>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label
            htmlFor={`decision-reason-${request.id}`}
            required={decision === "REJECT"}
          >
            Reason / explanation
          </Label>
          <Input
            id={`decision-reason-${request.id}`}
            placeholder={
              decision === "REJECT"
                ? "Required: explain why this request is rejected..."
                : "Explain the decision for the client..."
            }
            value={reason}
            disabled={decisionMutation.isPending || isArchived}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
      </div>

      {decision === "ACCEPT" ? (
        <div className="space-y-3 rounded-md border border-border bg-page p-3.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">
            Change Document details
          </p>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor={`accept-action-${request.id}`} required>
                Scope action
              </Label>
              <Select
                id={`accept-action-${request.id}`}
                value={action}
                disabled={decisionMutation.isPending || isArchived}
                onChange={(e) =>
                  setAction(e.target.value as "ADD" | "UPDATE")
                }
              >
                <option value="ADD">ADD — New requirement</option>
                <option value="UPDATE">UPDATE — Modify existing</option>
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor={`accept-cost-${request.id}`}>
                Extra cost (BDT)
              </Label>
              <Input
                id={`accept-cost-${request.id}`}
                type="number"
                min={0}
                step="0.01"
                placeholder="e.g. 8000"
                value={extraCostBdt}
                disabled={decisionMutation.isPending || isArchived}
                onChange={(e) => setExtraCostBdt(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor={`accept-days-${request.id}`}>Extra days</Label>
              <Input
                id={`accept-days-${request.id}`}
                type="number"
                min={0}
                step={1}
                placeholder="e.g. 5"
                value={extraDays}
                disabled={decisionMutation.isPending || isArchived}
                onChange={(e) => setExtraDays(e.target.value)}
              />
            </div>
          </div>

          {action === "UPDATE" ? (
            <div className="space-y-1">
              <Label htmlFor={`accept-target-${request.id}`} required>
                Target approved requirement
              </Label>
              <Select
                id={`accept-target-${request.id}`}
                value={targetRequirementId}
                disabled={decisionMutation.isPending || isArchived}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setTargetRequirementId(nextId);
                  const found = approvedReqs.find((r) => r.id === nextId);
                  if (found?.currentVersion && !reqTitle) {
                    setReqTitle(found.currentVersion.title);
                  }
                }}
              >
                <option value="">Select requirement to update…</option>
                {approvedReqs.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code} — {r.currentVersion?.title ?? "Untitled"}
                  </option>
                ))}
              </Select>
            </div>
          ) : null}

          <div className="space-y-1">
            <Label htmlFor={`accept-title-${request.id}`} required>
              Requirement title
            </Label>
            <Input
              id={`accept-title-${request.id}`}
              placeholder="Concise English title for the Change Document"
              value={reqTitle}
              disabled={decisionMutation.isPending || isArchived}
              onChange={(e) => setReqTitle(e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor={`accept-details-${request.id}`} required>
              Requirement details
            </Label>
            <Textarea
              id={`accept-details-${request.id}`}
              rows={3}
              placeholder="Updated scope specification for client approval..."
              value={reqDetails}
              disabled={decisionMutation.isPending || isArchived}
              onChange={(e) => setReqDetails(e.target.value)}
            />
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        {request.documentId ? (
          <Link
            href={`/app/projects/${projectId}/documents/${request.documentId}`}
            className="text-xs font-medium text-signature hover:underline"
          >
            View existing linked document
          </Link>
        ) : (
          <span />
        )}

        <Button
          type="submit"
          isLoading={decisionMutation.isPending}
          disabled={isArchived}
        >
          {decision === "ACCEPT"
            ? "Accept & create Change Document"
            : "Submit decision"}
        </Button>
      </div>
    </form>
  );
}

function RequestsPageContent() {
  const params = useParams<{ id: string }>();
  const projectId = params?.id ?? "";
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { isLead, isArchived } = useProjectDetail(projectId);

  const statusFilter = parseRequestStatusFilter(searchParams.get("status"));
  const rawPage = Number.parseInt(searchParams.get("page") ?? "1", 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;

  const [expandedId, setExpandedId] = React.useState<string | null | undefined>(
    undefined
  );
  const [recentChangeDocId, setRecentChangeDocId] = React.useState<
    string | null
  >(null);

  const requestsQuery = useQuery<{
    items: WorkspaceFeatureRequest[];
    total: number;
  }>({
    queryKey: [
      "project",
      projectId,
      "feature-requests",
      { status: statusFilter, page, limit: PAGE_LIMIT },
    ],
    queryFn: async () => {
      const qs = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_LIMIT),
      });
      if (statusFilter !== "ALL") qs.set("status", statusFilter);
      const res = await api.get<FeatureRequestsResponse>(
        `/projects/${encodeURIComponent(projectId)}/feature-requests?${qs.toString()}`
      );
      return unwrapRequests(res);
    },
    enabled: Boolean(projectId),
  });

  const requirementsQuery = useQuery<PaginatedResult<RequirementItem>>({
    queryKey: ["project", projectId, "requirements", { limit: 100 }],
    queryFn: () =>
      api.get<PaginatedResult<RequirementItem>>(
        `/projects/${encodeURIComponent(projectId)}/requirements?limit=100`
      ),
    enabled: Boolean(projectId),
  });

  const runScopeCheckMutation = useMutation({
    mutationFn: (req: WorkspaceFeatureRequest) =>
      api.post(`/projects/${encodeURIComponent(projectId)}/scope-check`, {
        inputText: req.text,
        featureRequestId: req.id,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["project", projectId, "feature-requests"],
      });
      toast({
        title: "AI scope check completed",
        description: "Review the suggestion alongside the client request.",
        variant: "success",
      });
    },
    onError: (err) => {
      toast({
        title: "Scope check failed",
        description: getErrorMessage(err, "Unable to run AI scope check."),
        variant: "danger",
      });
    },
  });

  function updateFilters(updates: {
    status?: "ALL" | FeatureRequestStatus;
    page?: number;
  }) {
    const next = new URLSearchParams(searchParams.toString());
    if (updates.status !== undefined) {
      if (updates.status === "ALL") next.delete("status");
      else next.set("status", updates.status);
      next.set("page", "1");
    }
    if (updates.page !== undefined) {
      next.set("page", String(updates.page));
    }
    const qs = next.toString();
    router.push(
      qs
        ? `/app/projects/${projectId}/requests?${qs}`
        : `/app/projects/${projectId}/requests`
    );
  }

  const requests = React.useMemo(
    () => requestsQuery.data?.items ?? [],
    [requestsQuery.data]
  );
  const total = requestsQuery.data?.total ?? 0;
  const approvedReqs = React.useMemo(
    () => requirementsQuery.data?.items ?? [],
    [requirementsQuery.data]
  );
  const reqMap = React.useMemo(() => {
    const map = new Map<string, RequirementItem>();
    for (const r of approvedReqs) {
      map.set(r.id, r);
      map.set(r.code, r);
    }
    return map;
  }, [approvedReqs]);

  const effectiveExpandedId = React.useMemo(() => {
    if (expandedId !== undefined) return expandedId;
    if (requests.length === 0) return null;
    const firstActionable = requests.find(
      (r) => r.status === "UNDER_REVIEW" || r.status === "DEFERRED"
    );
    return (firstActionable ?? requests[0])!.id;
  }, [expandedId, requests]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          Feature requests
        </h1>
        <p className="mt-1 text-sm text-muted">
          Compare client wording against AI scope-check suggestions before
          recording a Lead decision.
        </p>
      </div>

      {isArchived ? <ArchivedProjectNotice /> : null}

      {recentChangeDocId ? (
        <Alert variant="success" title="Change Document created">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>
              A new Change Document draft has been generated for this request.
            </span>
            <Link
              href={`/app/projects/${projectId}/documents/${recentChangeDocId}`}
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              <span>Review & send Change Document</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </Alert>
      ) : null}

      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-surface p-4">
        <div className="w-full space-y-1 sm:w-60">
          <Label htmlFor="requests-filter-status">Request status</Label>
          <Select
            id="requests-filter-status"
            value={statusFilter}
            onChange={(e) =>
              updateFilters({
                status: e.target.value as "ALL" | FeatureRequestStatus,
              })
            }
          >
            <option value="ALL">All statuses</option>
            <option value="UNDER_REVIEW">Under review</option>
            <option value="DEFERRED">Deferred</option>
            <option value="NEEDS_INFO">Needs info</option>
            <option value="AWAITING_CLIENT_APPROVAL">
              Awaiting client approval
            </option>
            <option value="COVERED">Covered</option>
            <option value="APPROVED">Approved</option>
            <option value="DECLINED">Declined</option>
            <option value="REJECTED">Rejected</option>
          </Select>
        </div>

        {statusFilter !== "ALL" ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => updateFilters({ status: "ALL" })}
          >
            Clear filter
          </Button>
        ) : null}
      </div>

      {requestsQuery.isPending ? (
        <div
          className="space-y-3"
          aria-busy="true"
          aria-label="Loading feature requests"
        >
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
      ) : requestsQuery.isError ? (
        <QueryErrorAlert
          title="Unable to load feature requests"
          error={requestsQuery.error}
          fallback="Failed to fetch client feature requests."
          onRetry={() => void requestsQuery.refetch()}
        />
      ) : requests.length === 0 ? (
        <EmptyState
          icon={<GitPullRequest className="h-5 w-5" aria-hidden="true" />}
          title={
            statusFilter !== "ALL"
              ? "No requests match this status"
              : "No feature requests yet"
          }
          description="Submitted client feature requests will appear here with AI scope analysis for Lead review."
        />
      ) : (
        <div className="space-y-4">
          {requests.map((req) => {
            const isExpanded = effectiveExpandedId === req.id;
            const scopeCheck = getLatestScopeCheck(req);
            const canDecide =
              isLead &&
              (req.status === "UNDER_REVIEW" || req.status === "DEFERRED");

            return (
              <Card key={req.id}>
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() =>
                        setExpandedId(isExpanded ? null : req.id)
                      }
                      className="flex items-start gap-2.5 text-left cursor-pointer"
                    >
                      <span className="mt-0.5 text-muted">
                        {isExpanded ? (
                          <ChevronDown className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <ChevronRight className="h-4 w-4" aria-hidden="true" />
                        )}
                      </span>
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={req.status} />
                          {scopeCheck ? (
                            <StatusBadge status={scopeCheck.verdict} />
                          ) : null}
                          <span className="text-xs text-muted">
                            Submitted {formatDateTime(req.createdAt)}
                            {req.createdBy?.name
                              ? ` by ${req.createdBy.name}`
                              : ""}
                          </span>
                        </div>
                        <CardTitle className="text-base font-medium leading-snug">
                          {req.text.length > 140 && !isExpanded
                            ? `${req.text.slice(0, 140)}…`
                            : req.text}
                        </CardTitle>
                      </div>
                    </button>

                    {req.documentId ? (
                      <Link
                        href={`/app/projects/${projectId}/documents/${req.documentId}`}
                        className={buttonVariants({
                          variant: "secondary",
                          size: "sm",
                        })}
                      >
                        <span>Open Change Document</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    ) : null}
                  </div>
                </CardHeader>

                {isExpanded ? (
                  <CardContent className="space-y-5 border-t border-border pt-4">
                    <div className="grid gap-4 lg:grid-cols-12">
                      {/* Left: Client's exact wording */}
                      <div className="space-y-3 rounded-lg border border-border bg-page p-4 lg:col-span-6">
                        <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                          Client&apos;s exact wording
                        </p>
                        <blockquote className="whitespace-pre-wrap text-sm leading-relaxed text-ink">
                          {req.text}
                        </blockquote>

                        {req.decisionReason ||
                        req.extraCostBdt ||
                        req.extraDays !== null ? (
                          <div className="space-y-1 border-t border-border pt-3 text-xs text-muted">
                            {req.decisionReason ? (
                              <p>
                                <strong className="text-ink">
                                  Decision note:
                                </strong>{" "}
                                {req.decisionReason}
                              </p>
                            ) : null}
                            {req.extraCostBdt ? (
                              <p>
                                <strong className="text-ink">
                                  Extra cost:
                                </strong>{" "}
                                {formatBdt(req.extraCostBdt)}
                              </p>
                            ) : null}
                            {typeof req.extraDays === "number" ? (
                              <p>
                                <strong className="text-ink">
                                  Extra days:
                                </strong>{" "}
                                +{req.extraDays} days
                              </p>
                            ) : null}
                          </div>
                        ) : null}
                      </div>

                      {/* Right: AI scope-check verdict, matched codes, reason */}
                      <div className="space-y-3 rounded-lg border border-signature/25 bg-signature-tint/40 p-4 lg:col-span-6">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-signature">
                            <Sparkles
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            <span>AI suggestion — human decision required</span>
                          </span>
                          {scopeCheck ? (
                            <StatusBadge status={scopeCheck.verdict} />
                          ) : null}
                        </div>

                        {scopeCheck ? (
                          <div className="space-y-3">
                            <p className="text-sm leading-relaxed text-ink">
                              {scopeCheck.reason}
                            </p>

                            <div className="space-y-1.5">
                              <p className="text-xs font-medium text-muted">
                                Matched requirements
                              </p>
                              {scopeCheck.matchedIds.length === 0 ? (
                                <p className="text-xs text-muted">
                                  No matching approved requirements cited.
                                </p>
                              ) : (
                                <div className="flex flex-wrap gap-1.5">
                                  {scopeCheck.matchedIds.map((matchedId) => {
                                    const matched = reqMap.get(matchedId);
                                    return (
                                      <Badge key={matchedId} variant="neutral">
                                        {matched
                                          ? `${matched.code}: ${matched.currentVersion?.title ?? ""}`
                                          : matchedId}
                                      </Badge>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <p className="text-xs text-muted">
                              No AI scope check has been recorded for this
                              request yet.
                            </p>
                            {isLead && !isArchived ? (
                              <Button
                                variant="secondary"
                                size="sm"
                                isLoading={runScopeCheckMutation.isPending}
                                onClick={() =>
                                  runScopeCheckMutation.mutate(req)
                                }
                              >
                                <Sparkles
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                <span>Run AI scope check</span>
                              </Button>
                            ) : null}
                          </div>
                        )}
                      </div>
                    </div>

                    {canDecide ? (
                      <LeadDecisionForm
                        projectId={projectId}
                        request={req}
                        approvedReqs={approvedReqs}
                        isArchived={isArchived}
                        onSuccess={async (createdDocId) => {
                          if (createdDocId) {
                            setRecentChangeDocId(createdDocId);
                          }
                          await queryClient.invalidateQueries({
                            queryKey: [
                              "project",
                              projectId,
                              "feature-requests",
                            ],
                          });
                          await queryClient.invalidateQueries({
                            queryKey: ["project", projectId, "documents"],
                          });
                        }}
                      />
                    ) : null}
                  </CardContent>
                ) : null}
              </Card>
            );
          })}

          <PaginationBar
            page={page}
            limit={PAGE_LIMIT}
            total={total}
            onPageChange={(nextPage) => updateFilters({ page: nextPage })}
          />
        </div>
      )}
    </div>
  );
}

export default function ProjectRequestsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-56" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      }
    >
      <RequestsPageContent />
    </Suspense>
  );
}
