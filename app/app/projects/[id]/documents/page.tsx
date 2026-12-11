"use client";

import * as React from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, FileText, Plus } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import type {
  DocumentKind,
  DocumentStatus,
  PaginatedResult,
  RequestDocumentItem,
} from "@/lib/types";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { LottiePlayer } from "@/components/ui/lottie-player";
import {
  HoverLift,
  PageTransition,
  StaggerItem,
  StaggerList,
} from "@/components/ui/motion";
import { StatCounter } from "@/components/ui/performative";
import {
  ArchivedProjectNotice,
  formatDate,
  PaginationBar,
  QueryErrorAlert,
  useProjectDetail,
} from "@/components/workspace/workspace-helpers";

const PAGE_LIMIT = 15;

interface WorkspaceDocument extends RequestDocumentItem {
  summary?: string | null;
}

type CreateDocumentResponse =
  | WorkspaceDocument
  | { document: WorkspaceDocument };

function buildDocumentSummary(doc: WorkspaceDocument): string {
  if (doc.summary && doc.summary.trim().length > 0) {
    return doc.summary.trim();
  }
  const items = doc.items ?? [];
  const questionsCount = doc.openQuestions?.length ?? 0;

  if (items.length === 0 && questionsCount === 0) {
    return "Empty draft — add requirements or open questions to prepare for review.";
  }

  const previewTitles = items
    .slice(0, 2)
    .map((item) => (item.code ? `${item.code}: ${item.title}` : item.title))
    .join(" · ");
  const extraCount = items.length > 2 ? ` (+${items.length - 2} more)` : "";
  const questionsPart =
    questionsCount > 0
      ? ` · ${questionsCount} open question${questionsCount === 1 ? "" : "s"}`
      : "";

  return items.length > 0
    ? `${previewTitles}${extraCount}${questionsPart}`
    : `${questionsCount} open question${questionsCount === 1 ? "" : "s"}`;
}

function parseStatusParam(raw: string | null): DocumentStatus | "ALL" {
  if (
    raw === "DRAFT" ||
    raw === "SENT" ||
    raw === "CHANGES_REQUESTED" ||
    raw === "APPROVED"
  ) {
    return raw;
  }
  return "ALL";
}

function parseKindParam(raw: string | null): DocumentKind | "ALL" {
  if (raw === "INITIAL" || raw === "CHANGE") {
    return raw;
  }
  return "ALL";
}

function DocumentsPageContent() {
  const params = useParams<{ id: string }>();
  const projectId = params?.id ?? "";
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { isTeamMember, isArchived } = useProjectDetail(projectId);

  const statusFilter = parseStatusParam(searchParams.get("status"));
  const kindFilter = parseKindParam(searchParams.get("kind"));
  const rawPage = Number.parseInt(searchParams.get("page") ?? "1", 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;

  const [createOpen, setCreateOpen] = React.useState(false);
  const [draftKind, setDraftKind] = React.useState<DocumentKind>("INITIAL");
  const [firstTitle, setFirstTitle] = React.useState("");
  const [firstDetails, setFirstDetails] = React.useState("");
  const [firstDeadline, setFirstDeadline] = React.useState("");
  const [firstCostBdt, setFirstCostBdt] = React.useState("");
  const [createError, setCreateError] = React.useState<string | null>(null);

  const documentsQuery = useQuery<PaginatedResult<WorkspaceDocument>>({
    queryKey: [
      "project",
      projectId,
      "documents",
      { status: statusFilter, kind: kindFilter, page, limit: PAGE_LIMIT },
    ],
    queryFn: () => {
      const qs = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_LIMIT),
      });
      if (statusFilter !== "ALL") qs.set("status", statusFilter);
      if (kindFilter !== "ALL") qs.set("kind", kindFilter);
      return api.get<PaginatedResult<WorkspaceDocument>>(
        `/projects/${encodeURIComponent(projectId)}/documents?${qs.toString()}`
      );
    },
    enabled: Boolean(projectId),
  });

  const createDraftMutation = useMutation({
    mutationFn: async () => {
      const trimmedTitle = firstTitle.trim();
      const trimmedDetails = firstDetails.trim();
      if ((trimmedTitle && !trimmedDetails) || (!trimmedTitle && trimmedDetails)) {
        throw new Error(
          "Provide both a requirement title and details, or leave both blank to start an empty draft."
        );
      }

      if (firstCostBdt.trim()) {
        const parsedCost = Number(firstCostBdt.trim());
        if (!Number.isFinite(parsedCost) || parsedCost < 0) {
          throw new Error("Estimated cost must be a non-negative number.");
        }
      }

      const items =
        trimmedTitle && trimmedDetails
          ? [
              {
                action: "ADD" as const,
                title: trimmedTitle,
                details: trimmedDetails,
                deadline: firstDeadline.trim() || null,
                costBdt: firstCostBdt.trim() || null,
              },
            ]
          : [];

      const res = await api.post<CreateDocumentResponse>(
        `/projects/${encodeURIComponent(projectId)}/documents`,
        {
          kind: draftKind,
          items,
          openQuestions: [],
        }
      );

      return "document" in res ? res.document : res;
    },
    onSuccess: async (doc) => {
      setCreateOpen(false);
      setFirstTitle("");
      setFirstDetails("");
      setFirstDeadline("");
      setFirstCostBdt("");
      setCreateError(null);
      await queryClient.invalidateQueries({
        queryKey: ["project", projectId, "documents"],
      });
      await queryClient.invalidateQueries({ queryKey: ["project", projectId] });
      toast({
        title: `Draft #${doc.number} created`,
        description: "Review and edit requirements before sending to the client.",
        variant: "success",
      });
      router.push(`/app/projects/${projectId}/documents/${doc.id}`);
    },
    onError: (err) => {
      setCreateError(
        getErrorMessage(err, "Unable to create draft document.")
      );
    },
  });

  function updateFilters(updates: {
    status?: DocumentStatus | "ALL";
    kind?: DocumentKind | "ALL";
    page?: number;
  }) {
    const next = new URLSearchParams(searchParams.toString());
    if (updates.status !== undefined) {
      if (updates.status === "ALL") next.delete("status");
      else next.set("status", updates.status);
      next.set("page", "1");
    }
    if (updates.kind !== undefined) {
      if (updates.kind === "ALL") next.delete("kind");
      else next.set("kind", updates.kind);
      next.set("page", "1");
    }
    if (updates.page !== undefined) {
      next.set("page", String(updates.page));
    }
    const qs = next.toString();
    router.push(
      qs
        ? `/app/projects/${projectId}/documents?${qs}`
        : `/app/projects/${projectId}/documents`
    );
  }

  const docs = documentsQuery.data?.items ?? [];
  const total = documentsQuery.data?.total ?? 0;
  const sentCount = docs.filter((d) => d.status === "SENT").length;
  const approvedCount = docs.filter((d) => d.status === "APPROVED").length;

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,33,61,0.04)] sm:p-6">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-signature/20 bg-signature-tint text-signature">
            <FileText className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              Request documents
            </h1>
            <p className="mt-0.5 text-sm text-muted">
              Draft, revise, and send formal requirement and change documents for
              client approval.
            </p>
          </div>
        </div>

        {isTeamMember ? (
          <Button
            onClick={() => {
              setCreateError(null);
              setCreateOpen(true);
            }}
            disabled={isArchived}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Create manual draft</span>
          </Button>
        ) : null}
      </div>

      {!documentsQuery.isPending && !documentsQuery.isError && total > 0 ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <Card>
            <CardContent className="p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Total documents
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-ink tabular-nums">
                <StatCounter target={total} durationMs={450} />
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Awaiting client (page)
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-signature tabular-nums">
                <StatCounter target={sentCount} durationMs={450} />
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Approved (page)
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-approved tabular-nums">
                <StatCounter target={approvedCount} durationMs={450} />
              </p>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {isArchived ? <ArchivedProjectNotice /> : null}

      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-surface p-4 shadow-[0_1px_2px_rgba(20,33,61,0.03)]">
        <div className="w-full space-y-1 sm:w-48">
          <Label htmlFor="docs-filter-status">Status</Label>
          <Select
            id="docs-filter-status"
            value={statusFilter}
            onChange={(e) =>
              updateFilters({
                status: e.target.value as DocumentStatus | "ALL",
              })
            }
          >
            <option value="ALL">All statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="SENT">Sent to client</option>
            <option value="CHANGES_REQUESTED">Changes requested</option>
            <option value="APPROVED">Approved</option>
          </Select>
        </div>

        <div className="w-full space-y-1 sm:w-44">
          <Label htmlFor="docs-filter-kind">Document kind</Label>
          <Select
            id="docs-filter-kind"
            value={kindFilter}
            onChange={(e) =>
              updateFilters({ kind: e.target.value as DocumentKind | "ALL" })
            }
          >
            <option value="ALL">All kinds</option>
            <option value="INITIAL">Initial scope</option>
            <option value="CHANGE">Change request</option>
          </Select>
        </div>

        {statusFilter !== "ALL" || kindFilter !== "ALL" ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => updateFilters({ status: "ALL", kind: "ALL" })}
          >
            Clear filters
          </Button>
        ) : null}
      </div>

      {documentsQuery.isPending ? (
        <div
          className="space-y-3"
          aria-busy="true"
          aria-label="Loading documents"
        >
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : documentsQuery.isError ? (
        <QueryErrorAlert
          title="Unable to load documents"
          error={documentsQuery.error}
          fallback="Failed to fetch request documents."
          onRetry={() => void documentsQuery.refetch()}
        />
      ) : docs.length === 0 ? (
        <EmptyState
          illustration={<LottiePlayer name="seal-approve" size={52} />}
          title={
            statusFilter !== "ALL" || kindFilter !== "ALL"
              ? "No documents match these filters"
              : "No request documents yet"
          }
          description={
            statusFilter !== "ALL" || kindFilter !== "ALL"
              ? "Try clearing the active filters to view all documents."
              : "Upload a source transcript or create a manual draft to start building your first agreement."
          }
          action={
            isTeamMember && !isArchived ? (
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create manual draft</span>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          <StaggerList className="grid gap-3">
            {docs.map((doc) => (
              <StaggerItem key={doc.id}>
                <HoverLift>
                  <Card className="transition-colors hover:border-signature/40 hover:shadow-sm">
                    <CardHeader className="pb-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge
                              variant={
                                doc.kind === "CHANGE" ? "attention" : "signature"
                              }
                            >
                              {doc.kind}
                            </Badge>
                            <CardTitle className="font-document text-lg">
                              Document #{doc.number} · Rev {doc.revision}
                            </CardTitle>
                            <StatusBadge status={doc.status} />
                          </div>
                          <CardDescription>
                            {buildDocumentSummary(doc)}
                          </CardDescription>
                        </div>

                        <Link
                          href={`/app/projects/${projectId}/documents/${doc.id}`}
                          className={buttonVariants({
                            variant: doc.status === "DRAFT" ? "primary" : "secondary",
                            size: "sm",
                          })}
                        >
                          <span>
                            {doc.status === "DRAFT"
                              ? "Review draft"
                              : "Open document"}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </CardHeader>

                    <CardContent className="flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-border/80 pt-3 text-xs text-muted tabular-nums">
                      <span>
                        <strong className="text-ink">Created:</strong>{" "}
                        {formatDate(doc.createdAt)}
                      </span>
                      {doc.sentAt ? (
                        <span>
                          <strong className="text-ink">Sent:</strong>{" "}
                          {formatDate(doc.sentAt)}
                        </span>
                      ) : null}
                      <span>
                        <strong className="text-ink">Items:</strong>{" "}
                        {doc.items?.length ?? 0}
                      </span>
                      <span>
                        <strong className="text-ink">Open questions:</strong>{" "}
                        {doc.openQuestions?.length ?? 0}
                      </span>
                    </CardContent>
                  </Card>
                </HoverLift>
              </StaggerItem>
            ))}
          </StaggerList>

          <PaginationBar
            page={page}
            limit={PAGE_LIMIT}
            total={total}
            onPageChange={(nextPage) => updateFilters({ page: nextPage })}
          />
        </div>
      )}

      <Dialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="Create manual draft"
        description="Start a new draft document. You can add or refine requirement items on the draft review screen."
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setCreateOpen(false)}
              disabled={createDraftMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="create-manual-draft-form"
              isLoading={createDraftMutation.isPending}
            >
              Create draft
            </Button>
          </>
        }
      >
        <form
          id="create-manual-draft-form"
          onSubmit={(e) => {
            e.preventDefault();
            setCreateError(null);
            createDraftMutation.mutate();
          }}
          className="space-y-4"
          noValidate
        >
          {createError ? (
            <Alert variant="danger" title="Validation error">
              {createError}
            </Alert>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="draft-kind" required>
              Document kind
            </Label>
            <Select
              id="draft-kind"
              value={draftKind}
              onChange={(e) => setDraftKind(e.target.value as DocumentKind)}
              disabled={createDraftMutation.isPending}
            >
              <option value="INITIAL">INITIAL — Initial project scope</option>
              <option value="CHANGE">CHANGE — Scope change document</option>
            </Select>
          </div>

          <div className="rounded-md border border-border bg-page p-3.5 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Optional first requirement
            </p>

            <div className="space-y-1.5">
              <Label htmlFor="first-req-title">Title</Label>
              <Input
                id="first-req-title"
                placeholder="e.g. Email and password authentication"
                value={firstTitle}
                onChange={(e) => setFirstTitle(e.target.value)}
                disabled={createDraftMutation.isPending}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="first-req-details">Details</Label>
              <Textarea
                id="first-req-details"
                rows={3}
                placeholder="Describe what must be delivered and any agreed constraints..."
                value={firstDetails}
                onChange={(e) => setFirstDetails(e.target.value)}
                disabled={createDraftMutation.isPending}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="first-req-cost">Agreed cost (BDT)</Label>
                <Input
                  id="first-req-cost"
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="e.g. 15000"
                  value={firstCostBdt}
                  onChange={(e) => setFirstCostBdt(e.target.value)}
                  disabled={createDraftMutation.isPending}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="first-req-deadline">Deadline</Label>
                <Input
                  id="first-req-deadline"
                  type="date"
                  value={firstDeadline}
                  onChange={(e) => setFirstDeadline(e.target.value)}
                  disabled={createDraftMutation.isPending}
                />
              </div>
            </div>
          </div>
        </form>
      </Dialog>
    </PageTransition>
  );
}

export default function ProjectDocumentsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      }
    >
      <DocumentsPageContent />
    </Suspense>
  );
}
