"use client";

import * as React from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Edit3,
  GitPullRequest,
  Plus,
  Save,
  Send,
  X,
} from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import type { FeatureRequestItem, PaginatedResult } from "@/lib/types";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import {
  formatBdt,
  formatDateTime,
  unwrapEntity,
} from "@/components/client/format";

const PAGE_LIMIT = 20;

const REQUEST_STATUS_FILTERS = [
  { value: "", label: "All requests" },
  { value: "DRAFT", label: "Draft" },
  { value: "UNDER_REVIEW", label: "Under review" },
  { value: "NEEDS_INFO", label: "Needs info" },
  { value: "AWAITING_CLIENT_APPROVAL", label: "Awaiting your approval" },
  { value: "APPROVED", label: "Approved" },
  { value: "COVERED", label: "Already covered" },
  { value: "DEFERRED", label: "Deferred" },
  { value: "DECLINED", label: "Declined" },
  { value: "REJECTED", label: "Rejected" },
];

type FeatureRequestResponse =
  | FeatureRequestItem
  | { featureRequest: FeatureRequestItem };

function ClientRequestsContent() {
  const params = useParams<{ id: string }>();
  const projectId = params?.id ?? "";
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const statusFilter = searchParams.get("status") ?? "";
  const rawPage = Number.parseInt(searchParams.get("page") ?? "1", 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;

  const [draftText, setDraftText] = React.useState("");
  const [draftError, setDraftError] = React.useState<string | null>(null);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editText, setEditText] = React.useState("");
  const [editError, setEditError] = React.useState<string | null>(null);
  const [submittingId, setSubmittingId] = React.useState<string | null>(null);

  const requestsQuery = useQuery<PaginatedResult<FeatureRequestItem>>({
    queryKey: [
      "feature-requests",
      projectId,
      { status: statusFilter, page, limit: PAGE_LIMIT },
    ],
    queryFn: () => {
      const qs = new URLSearchParams();
      qs.set("page", String(page));
      qs.set("limit", String(PAGE_LIMIT));
      if (statusFilter) {
        qs.set("status", statusFilter);
      }
      return api.get<PaginatedResult<FeatureRequestItem>>(
        `/projects/${encodeURIComponent(projectId)}/feature-requests?${qs.toString()}`
      );
    },
    enabled: Boolean(projectId),
  });

  const createDraftMutation = useMutation({
    mutationFn: async (text: string) => {
      const res = await api.post<FeatureRequestResponse>(
        `/projects/${encodeURIComponent(projectId)}/feature-requests`,
        { text }
      );
      return unwrapEntity(res, "featureRequest");
    },
    onSuccess: async () => {
      setDraftText("");
      setDraftError(null);
      await queryClient.invalidateQueries({
        queryKey: ["feature-requests", projectId],
      });
      toast({
        title: "Draft saved",
        description:
          "Review your wording below and click Submit request when ready.",
        variant: "success",
      });
    },
    onError: (err) => {
      setDraftError(
        getErrorMessage(err, "Unable to save feature request draft.")
      );
    },
  });

  const updateDraftMutation = useMutation({
    mutationFn: async (input: { id: string; text: string }) => {
      const res = await api.patch<FeatureRequestResponse>(
        `/feature-requests/${encodeURIComponent(input.id)}`,
        { text: input.text }
      );
      return unwrapEntity(res, "featureRequest");
    },
    onSuccess: async () => {
      setEditingId(null);
      setEditText("");
      setEditError(null);
      await queryClient.invalidateQueries({
        queryKey: ["feature-requests", projectId],
      });
      toast({
        title: "Wording updated",
        description: "Your feature request wording has been saved.",
        variant: "success",
      });
    },
    onError: (err) => {
      setEditError(
        getErrorMessage(err, "Unable to update feature request wording.")
      );
    },
  });

  const submitRequestMutation = useMutation({
    mutationFn: async (requestId: string) => {
      const res = await api.post<FeatureRequestResponse>(
        `/feature-requests/${encodeURIComponent(requestId)}/submit`
      );
      return unwrapEntity(res, "featureRequest");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["feature-requests", projectId],
      });
      toast({
        title: "Request submitted",
        description: "Your request is now with the team lead for review.",
        variant: "success",
      });
    },
    onError: (err) => {
      toast({
        title: "Submit failed",
        description: getErrorMessage(
          err,
          "Unable to submit feature request."
        ),
        variant: "danger",
      });
    },
    onSettled: () => {
      setSubmittingId(null);
    },
  });

  function updateUrlParams(nextStatus: string, nextPage: number) {
    const next = new URLSearchParams(searchParams.toString());
    if (nextStatus) {
      next.set("status", nextStatus);
    } else {
      next.delete("status");
    }
    next.set("page", String(nextPage));
    router.push(`/client/projects/${projectId}/requests?${next.toString()}`);
  }

  function handleCreateDraft(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = draftText.trim();
    if (trimmed.length < 5) {
      setDraftError("Please enter at least 5 characters describing the change.");
      return;
    }
    setDraftError(null);
    createDraftMutation.mutate(trimmed);
  }

  function startEditing(item: FeatureRequestItem) {
    setEditingId(item.id);
    setEditText(item.text);
    setEditError(null);
  }

  function handleSaveEdit(event: React.FormEvent, requestId: string) {
    event.preventDefault();
    const trimmed = editText.trim();
    if (trimmed.length < 5) {
      setEditError("Feature request must be at least 5 characters.");
      return;
    }
    setEditError(null);
    updateDraftMutation.mutate({ id: requestId, text: trimmed });
  }

  function handleSubmitRequest(requestId: string) {
    setSubmittingId(requestId);
    submitRequestMutation.mutate(requestId);
  }

  const items = requestsQuery.data?.items ?? [];
  const total = requestsQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle>New Feature Request</CardTitle>
          <CardDescription>
            Describe a new feature or scope change. Save as a draft first, edit
            your wording if needed, and submit when ready for the team lead.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateDraft} className="space-y-3" noValidate>
            {draftError ? (
              <Alert variant="danger" title="Could not save draft">
                {draftError}
              </Alert>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="new-feature-request-text" required>
                What would you like to add or change?
              </Label>
              <Textarea
                id="new-feature-request-text"
                rows={3}
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                placeholder="Example: Add Google login alongside email and password login."
                disabled={createDraftMutation.isPending}
                error={Boolean(draftError)}
              />
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-muted">
                No implementation work or extra cost is committed until you
                approve a formal change document.
              </p>
              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={createDraftMutation.isPending}
                className="min-h-[44px] w-full shrink-0 sm:w-auto"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Save draft</span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-ink">
            Your Requests
          </h2>
          <p className="mt-0.5 text-sm text-muted">
            Track review decisions, extra cost or timeline quotes, and change
            documents ready for approval.
          </p>
        </div>

        <div className="w-full sm:w-60">
          <Label htmlFor="request-status-filter" className="sr-only">
            Filter by request status
          </Label>
          <Select
            id="request-status-filter"
            value={statusFilter}
            onChange={(e) => updateUrlParams(e.target.value, 1)}
            className="min-h-[44px]"
          >
            {REQUEST_STATUS_FILTERS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {requestsQuery.isPending ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <Skeleton key={idx} className="h-36 w-full" />
          ))}
        </div>
      ) : requestsQuery.isError ? (
        <Alert variant="danger" title="Unable to load feature requests">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {getErrorMessage(
                requestsQuery.error,
                "Failed to fetch your feature requests."
              )}
            </span>
            <Button
              variant="secondary"
              size="sm"
              className="min-h-[40px]"
              onClick={() => void requestsQuery.refetch()}
            >
              Retry
            </Button>
          </div>
        </Alert>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<GitPullRequest className="h-5 w-5" aria-hidden="true" />}
          title={
            statusFilter
              ? "No requests match this status"
              : "No feature requests yet"
          }
          description={
            statusFilter
              ? "Clear the filter to see all of your feature requests."
              : "Use the form above to draft a new feature request whenever your needs evolve."
          }
          action={
            statusFilter ? (
              <Button
                variant="secondary"
                className="min-h-[44px]"
                onClick={() => updateUrlParams("", 1)}
              >
                Show all requests
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="space-y-4">
            {items.map((req) => {
              const canEditOrSubmit =
                req.status === "DRAFT" || req.status === "NEEDS_INFO";
              const isEditing = editingId === req.id;
              const extraCostLabel = formatBdt(req.extraCostBdt);
              const hasLeadQuote =
                Boolean(req.decisionReason) ||
                Boolean(extraCostLabel) ||
                req.extraDays !== null;

              return (
                <Card
                  key={req.id}
                  className={
                    req.status === "AWAITING_CLIENT_APPROVAL"
                      ? "border-signature/45"
                      : undefined
                  }
                >
                  <CardHeader className="pb-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <StatusBadge status={req.status} />
                      <span className="text-xs text-muted">
                        Updated {formatDateTime(req.updatedAt)}
                      </span>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    {isEditing ? (
                      <form
                        onSubmit={(e) => handleSaveEdit(e, req.id)}
                        className="space-y-3"
                      >
                        {editError ? (
                          <Alert variant="danger" title="Could not save">
                            {editError}
                          </Alert>
                        ) : null}

                        <div className="space-y-1.5">
                          <Label htmlFor={`edit-request-${req.id}`} required>
                            Edit request wording
                          </Label>
                          <Textarea
                            id={`edit-request-${req.id}`}
                            rows={3}
                            value={editText}
                            onChange={(e) => setEditText(e.target.value)}
                            disabled={updateDraftMutation.isPending}
                            error={Boolean(editError)}
                          />
                        </div>

                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                          <Button
                            type="submit"
                            variant="primary"
                            size="md"
                            isLoading={updateDraftMutation.isPending}
                            className="min-h-[44px]"
                          >
                            <Save className="h-4 w-4" aria-hidden="true" />
                            <span>Save changes</span>
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="md"
                            disabled={updateDraftMutation.isPending}
                            onClick={() => {
                              setEditingId(null);
                              setEditError(null);
                            }}
                            className="min-h-[44px]"
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                            <span>Cancel</span>
                          </Button>
                        </div>
                      </form>
                    ) : (
                      <p className="whitespace-pre-line text-sm leading-relaxed text-ink">
                        {req.text}
                      </p>
                    )}

                    {hasLeadQuote ? (
                      <div className="rounded-md border border-border bg-page p-3.5 text-sm">
                        <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                          Team Lead Decision
                        </p>

                        {extraCostLabel || req.extraDays !== null ? (
                          <div className="mt-2 flex flex-wrap gap-4 text-xs">
                            {extraCostLabel ? (
                              <span>
                                <strong className="font-semibold text-ink">
                                  Additional cost:
                                </strong>{" "}
                                {extraCostLabel}
                              </span>
                            ) : null}
                            {req.extraDays !== null ? (
                              <span>
                                <strong className="font-semibold text-ink">
                                  Additional timeline:
                                </strong>{" "}
                                +{req.extraDays}{" "}
                                {req.extraDays === 1 ? "day" : "days"}
                              </span>
                            ) : null}
                          </div>
                        ) : null}

                        {req.decisionReason ? (
                          <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-ink/90">
                            {req.decisionReason}
                          </p>
                        ) : null}
                      </div>
                    ) : null}

                    {req.status === "AWAITING_CLIENT_APPROVAL" &&
                    req.documentId ? (
                      <div className="rounded-md border border-signature/30 bg-signature-tint/50 p-3.5">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="space-y-0.5">
                            <p className="text-sm font-semibold text-ink">
                              Change document ready for review
                            </p>
                            <p className="text-xs text-muted">
                              Review the formal scope, cost, and timeline change
                              before approving.
                            </p>
                          </div>
                          <Link
                            href={`/client/projects/${projectId}/documents/${req.documentId}`}
                            className={buttonVariants({
                              variant: "primary",
                              size: "md",
                              className: "min-h-[44px] w-full shrink-0 sm:w-auto",
                            })}
                          >
                            <span>Review &amp; approve change document</span>
                            <ArrowRight
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                          </Link>
                        </div>
                      </div>
                    ) : req.documentId ? (
                      <div className="flex items-center justify-end border-t border-border pt-3">
                        <Link
                          href={`/client/projects/${projectId}/documents/${req.documentId}`}
                          className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-signature hover:underline"
                        >
                          <span>View linked change document</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    ) : null}

                    {canEditOrSubmit && !isEditing ? (
                      <div className="flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
                        <Button
                          variant="secondary"
                          size="md"
                          onClick={() => startEditing(req)}
                          disabled={submitRequestMutation.isPending}
                          className="min-h-[44px] w-full sm:w-auto"
                        >
                          <Edit3 className="h-4 w-4" aria-hidden="true" />
                          <span>Edit wording</span>
                        </Button>

                        <Button
                          variant="primary"
                          size="md"
                          isLoading={
                            submittingId === req.id &&
                            submitRequestMutation.isPending
                          }
                          disabled={submitRequestMutation.isPending}
                          onClick={() => handleSubmitRequest(req.id)}
                          className="min-h-[44px] w-full sm:w-auto"
                        >
                          <Send className="h-4 w-4" aria-hidden="true" />
                          <span>Submit request</span>
                        </Button>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {totalPages > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-sm">
              <p className="text-xs text-muted">
                Page {page} of {totalPages}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="md"
                  className="min-h-[44px]"
                  disabled={page <= 1}
                  onClick={() => updateUrlParams(statusFilter, page - 1)}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Previous</span>
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  className="min-h-[44px]"
                  disabled={page >= totalPages}
                  onClick={() => updateUrlParams(statusFilter, page + 1)}
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

export default function ClientRequestsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-36 w-full" />
        </div>
      }
    >
      <ClientRequestsContent />
    </Suspense>
  );
}
