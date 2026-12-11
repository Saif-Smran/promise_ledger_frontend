"use client";

import * as React from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  GitBranchPlus,
  HelpCircle,
  MessageSquareQuote,
  Plus,
  Save,
  Send,
  Trash2,
} from "lucide-react";
import { ApiError, api, getErrorMessage } from "@/lib/api";
import type {
  DocumentItemAction,
  DocumentItemEntry,
  OpenQuestionItem,
  PaginatedResult,
  RequestDocumentItem,
  RequirementItem,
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
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { SignatureBlock } from "@/components/ui/signature-block";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import {
  ArchivedProjectNotice,
  formatBdt,
  formatDate,
  formatDateTime,
  QueryErrorAlert,
  toDateInputValue,
  useProjectDetail,
} from "@/components/workspace/workspace-helpers";

interface WorkspaceDocumentItem extends DocumentItemEntry {
  needsManualCheck?: boolean;
  conflictNote?: string | null;
  source?: {
    id: string;
    type: string;
    status: string;
  } | null;
}

interface WorkspaceDocumentDetail extends RequestDocumentItem {
  projectName?: string;
  summary?: string | null;
  items?: WorkspaceDocumentItem[];
  featureRequest?: {
    id: string;
    status: string;
    text: string;
    extraCostBdt: string | null;
    extraDays: number | null;
  } | null;
}

type DocumentDetailResponse =
  | WorkspaceDocumentDetail
  | { document: WorkspaceDocumentDetail };

interface EditableDocItem {
  localKey: string;
  id?: string;
  requirementVersionId?: string;
  requirementId?: string;
  action: DocumentItemAction;
  code: string | null;
  title: string;
  details: string;
  deadline: string;
  costBdt: string;
  sourceId: string | null;
  sourceQuote: string;
  sourceType: string | null;
  needsManualCheck: boolean;
  conflictNote: string | null;
}

interface EditableOpenQuestion {
  localKey: string;
  id?: string;
  text: string;
  answer: string;
  sourceQuote: string;
}

function toEditableItems(
  items: WorkspaceDocumentItem[] | undefined
): EditableDocItem[] {
  return (items ?? []).map((item, idx) => ({
    localKey: item.id || `item-${idx}-${Date.now()}`,
    id: item.id,
    requirementVersionId: item.requirementVersionId,
    requirementId: item.requirementId,
    action: item.action,
    code: item.code,
    title: item.title,
    details: item.details,
    deadline: toDateInputValue(item.deadline),
    costBdt: item.costBdt ?? "",
    sourceId: item.sourceId ?? null,
    sourceQuote: item.sourceQuote ?? "",
    sourceType: item.source?.type ?? null,
    needsManualCheck: Boolean(
      item.needsManualCheck ||
        item.source?.type === "PDF" ||
        item.source?.type === "IMAGE"
    ),
    conflictNote: item.conflictNote ?? null,
  }));
}

function toEditableQuestions(
  questions: OpenQuestionItem[] | undefined
): EditableOpenQuestion[] {
  return (questions ?? []).map((q, idx) => ({
    localKey: q.id || `q-${idx}-${Date.now()}`,
    id: q.id,
    text: q.text,
    answer: q.answer ?? "",
    sourceQuote: q.sourceQuote ?? "",
  }));
}

function DraftReviewContent() {
  const params = useParams<{ id: string; docId: string }>();
  const projectId = params?.id ?? "";
  const docId = params?.docId ?? "";
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { isLead, isTeamMember, isArchived } = useProjectDetail(projectId);

  const [draftEdits, setDraftEdits] = React.useState<{
    items: EditableDocItem[];
    openQuestions: EditableOpenQuestion[];
  } | null>(null);
  const isDirty = draftEdits !== null;
  const [conflictAlert, setConflictAlert] = React.useState<string | null>(null);
  const [validationError, setValidationError] = React.useState<string | null>(
    null
  );
  const [isDownloadingPdf, setIsDownloadingPdf] = React.useState(false);

  const docQuery = useQuery<WorkspaceDocumentDetail>({
    queryKey: ["document", docId],
    queryFn: async () => {
      const res = await api.get<DocumentDetailResponse>(
        `/documents/${encodeURIComponent(docId)}`
      );
      return "document" in res ? res.document : res;
    },
    enabled: Boolean(docId),
  });

  const approvedReqsQuery = useQuery<PaginatedResult<RequirementItem>>({
    queryKey: ["project", projectId, "requirements", { limit: 100 }],
    queryFn: () =>
      api.get<PaginatedResult<RequirementItem>>(
        `/projects/${encodeURIComponent(projectId)}/requirements?limit=100`
      ),
    enabled: Boolean(projectId),
  });

  const doc = docQuery.data;
  const isDraft = doc?.status === "DRAFT";
  const canEdit = Boolean(doc && isDraft && isTeamMember && !isArchived);

  const serverItems = React.useMemo(
    () => toEditableItems(doc?.items),
    [doc?.items]
  );
  const serverOpenQuestions = React.useMemo(
    () => toEditableQuestions(doc?.openQuestions),
    [doc?.openQuestions]
  );

  const items = draftEdits?.items ?? serverItems;
  const openQuestions = draftEdits?.openQuestions ?? serverOpenQuestions;

  async function handleConflictError(err: unknown): Promise<boolean> {
    if (
      err instanceof ApiError &&
      (err.status === 409 ||
        err.code === "STALE_DOCUMENT" ||
        err.code === "DOCUMENT_NOT_EDITABLE" ||
        err.code === "VERSION_IMMUTABLE")
    ) {
      setDraftEdits(null);
      await queryClient.invalidateQueries({ queryKey: ["document", docId] });
      await queryClient.invalidateQueries({
        queryKey: ["project", projectId, "documents"],
      });
      setConflictAlert(
        `${err.message || "This document changed or is no longer editable."} The latest version has been reloaded — please review it again before taking action.`
      );
      return true;
    }
    return false;
  }

  function validateBeforeSave(): string | null {
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i]!;
      if (!item.title.trim()) {
        return `Requirement #${i + 1} needs a title.`;
      }
      if (!item.details.trim()) {
        return `Requirement #${i + 1} needs details.`;
      }
      if (
        (item.action === "UPDATE" || item.action === "REMOVE") &&
        !item.requirementId
      ) {
        return `Requirement #${i + 1} (${item.action}) must select an existing approved requirement.`;
      }
      const trimmedCost = item.costBdt.trim();
      if (trimmedCost && !/^\d+(\.\d{1,2})?$/.test(trimmedCost)) {
        return `Requirement #${i + 1} cost must be a valid non-negative BDT amount (e.g. 15000 or 15000.50).`;
      }
    }

    for (let i = 0; i < openQuestions.length; i += 1) {
      if (!openQuestions[i]!.text.trim()) {
        return `Open question #${i + 1} cannot be empty.`;
      }
    }
    return null;
  }

  function buildPatchPayload() {
    return {
      items: items.map((item) => ({
        ...(item.id ? { id: item.id } : {}),
        ...(item.requirementVersionId
          ? { requirementVersionId: item.requirementVersionId }
          : {}),
        action: item.action,
        ...(item.requirementId ? { requirementId: item.requirementId } : {}),
        title: item.title.trim(),
        details: item.details.trim(),
        deadline: item.deadline ? item.deadline : null,
        costBdt: item.costBdt.trim() ? item.costBdt.trim() : null,
        sourceId: item.sourceId ?? null,
        sourceQuote: item.sourceQuote.trim() ? item.sourceQuote.trim() : null,
      })),
      openQuestions: openQuestions.map((q) => ({
        ...(q.id ? { id: q.id } : {}),
        text: q.text.trim(),
        answer: q.answer.trim() ? q.answer.trim() : null,
        sourceQuote: q.sourceQuote.trim() ? q.sourceQuote.trim() : null,
      })),
    };
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const validation = validateBeforeSave();
      if (validation) {
        throw new Error(validation);
      }
      const res = await api.patch<DocumentDetailResponse>(
        `/documents/${encodeURIComponent(docId)}`,
        buildPatchPayload()
      );
      return "document" in res ? res.document : res;
    },
    onSuccess: async (updated) => {
      setValidationError(null);
      setConflictAlert(null);
      setDraftEdits(null);
      queryClient.setQueryData(["document", docId], updated);
      await queryClient.invalidateQueries({
        queryKey: ["project", projectId, "documents"],
      });
      toast({
        title: "Draft saved",
        description: `Document #${updated.number} · Rev ${updated.revision} has been updated.`,
        variant: "success",
      });
    },
    onError: async (err) => {
      const handled = await handleConflictError(err);
      if (!handled) {
        setValidationError(getErrorMessage(err, "Unable to save draft."));
      }
    },
  });

  const sendMutation = useMutation({
    mutationFn: async () => {
      if (isDirty) {
        const validation = validateBeforeSave();
        if (validation) {
          throw new Error(validation);
        }
        await api.patch<DocumentDetailResponse>(
          `/documents/${encodeURIComponent(docId)}`,
          buildPatchPayload()
        );
      }
      const res = await api.post<DocumentDetailResponse>(
        `/documents/${encodeURIComponent(docId)}/send`
      );
      return "document" in res ? res.document : res;
    },
    onSuccess: async (sentDoc) => {
      setValidationError(null);
      setConflictAlert(null);
      setDraftEdits(null);
      queryClient.setQueryData(["document", docId], sentDoc);
      await queryClient.invalidateQueries({
        queryKey: ["project", projectId, "documents"],
      });
      toast({
        title: "Document sent to client",
        description: `Document #${sentDoc.number} · Rev ${sentDoc.revision} is now awaiting client decision.`,
        variant: "success",
      });
    },
    onError: async (err) => {
      const handled = await handleConflictError(err);
      if (!handled) {
        setValidationError(
          getErrorMessage(err, "Could not send document to client.")
        );
      }
    },
  });

  const reviseMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<DocumentDetailResponse>(
        `/documents/${encodeURIComponent(docId)}/revise`
      );
      return "document" in res ? res.document : res;
    },
    onSuccess: async (revisedDoc) => {
      setConflictAlert(null);
      setDraftEdits(null);
      await queryClient.invalidateQueries({
        queryKey: ["project", projectId, "documents"],
      });
      toast({
        title: `Revision ${revisedDoc.revision} created`,
        description: "Edit the new draft revision and resend when ready.",
        variant: "success",
      });
      router.push(`/app/projects/${projectId}/documents/${revisedDoc.id}`);
    },
    onError: async (err) => {
      const handled = await handleConflictError(err);
      if (!handled) {
        toast({
          title: "Revision failed",
          description: getErrorMessage(err, "Could not create new revision."),
          variant: "danger",
        });
      }
    },
  });

  async function handleDownloadPdf() {
    setIsDownloadingPdf(true);
    try {
      const { blob, filename } = await api.downloadBlob(
        `/documents/${encodeURIComponent(docId)}/pdf`
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download =
        filename ||
        `document-${doc?.number ?? "draft"}-rev-${doc?.revision ?? 1}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast({
        title: "PDF download failed",
        description: getErrorMessage(err, "Unable to generate PDF."),
        variant: "danger",
      });
    } finally {
      setIsDownloadingPdf(false);
    }
  }

  function updateDraft(
    updater: (prev: {
      items: EditableDocItem[];
      openQuestions: EditableOpenQuestion[];
    }) => {
      items: EditableDocItem[];
      openQuestions: EditableOpenQuestion[];
    }
  ) {
    setDraftEdits((prev) =>
      updater(
        prev ?? {
          items: serverItems,
          openQuestions: serverOpenQuestions,
        }
      )
    );
  }

  function addRequirementItem(action: DocumentItemAction = "ADD") {
    updateDraft((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          localKey: `new-item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          action,
          code: null,
          title: "",
          details: "",
          deadline: "",
          costBdt: "",
          sourceId: null,
          sourceQuote: "",
          sourceType: null,
          needsManualCheck: false,
          conflictNote: null,
        },
      ],
    }));
  }

  function updateItem(localKey: string, patch: Partial<EditableDocItem>) {
    updateDraft((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.localKey === localKey ? { ...item, ...patch } : item
      ),
    }));
  }

  function removeItem(localKey: string) {
    updateDraft((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.localKey !== localKey),
    }));
  }

  function addOpenQuestion() {
    updateDraft((prev) => ({
      ...prev,
      openQuestions: [
        ...prev.openQuestions,
        {
          localKey: `new-q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          text: "",
          answer: "",
          sourceQuote: "",
        },
      ],
    }));
  }

  function updateQuestion(
    localKey: string,
    patch: Partial<EditableOpenQuestion>
  ) {
    updateDraft((prev) => ({
      ...prev,
      openQuestions: prev.openQuestions.map((q) =>
        q.localKey === localKey ? { ...q, ...patch } : q
      ),
    }));
  }

  function removeQuestion(localKey: string) {
    updateDraft((prev) => ({
      ...prev,
      openQuestions: prev.openQuestions.filter((q) => q.localKey !== localKey),
    }));
  }

  if (docQuery.isPending) {
    return (
      <div
        className="space-y-6"
        aria-busy="true"
        aria-label="Loading document"
      >
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (docQuery.isError || !doc) {
    return (
      <div className="space-y-4">
        <Link
          href={`/app/projects/${projectId}/documents`}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to documents</span>
        </Link>
        <QueryErrorAlert
          title="Unable to load document"
          error={docQuery.error}
          fallback="Document not found or you do not have permission to view it."
          onRetry={() => void docQuery.refetch()}
        />
      </div>
    );
  }

  const approvedReqs = approvedReqsQuery.data?.items ?? [];
  const approvedRecord =
    doc.approvals?.find((a) => a.decision === "APPROVED") ?? null;
  const latestChangeRequest =
    [...(doc.approvals ?? [])]
      .reverse()
      .find((a) => a.decision === "CHANGES_REQUESTED" || a.decision === "DECLINED") ??
    null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/app/projects/${projectId}/documents`}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to documents</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            isLoading={isDownloadingPdf}
            onClick={() => void handleDownloadPdf()}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Download PDF</span>
          </Button>

          {doc.status === "CHANGES_REQUESTED" && isTeamMember && !isArchived ? (
            <Button
              variant="primary"
              size="sm"
              isLoading={reviseMutation.isPending}
              onClick={() => reviseMutation.mutate()}
            >
              <GitBranchPlus className="h-4 w-4" aria-hidden="true" />
              <span>Create new revision</span>
            </Button>
          ) : null}

          {canEdit ? (
            <Button
              variant="secondary"
              size="sm"
              isLoading={saveMutation.isPending}
              disabled={!isDirty || sendMutation.isPending}
              onClick={() => saveMutation.mutate()}
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>Save draft</span>
            </Button>
          ) : null}

          {isDraft && isLead && !isArchived ? (
            <Button
              variant="primary"
              size="sm"
              isLoading={sendMutation.isPending}
              disabled={saveMutation.isPending}
              onClick={() => sendMutation.mutate()}
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>Send to client</span>
            </Button>
          ) : null}
        </div>
      </div>

      {isArchived ? <ArchivedProjectNotice /> : null}

      {conflictAlert ? (
        <Alert variant="warning" title="Document updated — please review again">
          {conflictAlert}
        </Alert>
      ) : null}

      {validationError ? (
        <Alert variant="danger" title="Action failed">
          {validationError}
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant={doc.kind === "CHANGE" ? "attention" : "signature"}
                >
                  {doc.kind}
                </Badge>
                <StatusBadge status={doc.status} />
                {isDirty ? (
                  <Badge variant="attention">Unsaved changes</Badge>
                ) : null}
              </div>
              <h1 className="font-document text-2xl font-semibold tracking-tight text-ink">
                Document #{doc.number} · Revision {doc.revision}
              </h1>
              {doc.summary ? (
                <CardDescription>{doc.summary}</CardDescription>
              ) : null}
            </div>

            <div className="text-right text-xs text-muted space-y-0.5">
              <p>Created {formatDateTime(doc.createdAt)}</p>
              {doc.sentAt ? <p>Sent {formatDateTime(doc.sentAt)}</p> : null}
              {doc.contentHash ? (
                <p className="font-mono text-[11px]">
                  Hash #{doc.contentHash.slice(0, 12)}
                </p>
              ) : null}
            </div>
          </div>
        </CardHeader>

        {doc.featureRequest ? (
          <CardContent className="border-t border-border pt-4">
            <div className="rounded-md border border-border bg-page p-3.5 text-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Linked Client Feature Request
              </p>
              <p className="mt-1 text-ink">{doc.featureRequest.text}</p>
              <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted">
                {doc.featureRequest.extraCostBdt ? (
                  <span>
                    Extra cost:{" "}
                    <strong className="text-ink">
                      {formatBdt(doc.featureRequest.extraCostBdt)}
                    </strong>
                  </span>
                ) : null}
                {typeof doc.featureRequest.extraDays === "number" ? (
                  <span>
                    Extra timeline:{" "}
                    <strong className="text-ink">
                      +{doc.featureRequest.extraDays} days
                    </strong>
                  </span>
                ) : null}
              </div>
            </div>
          </CardContent>
        ) : null}
      </Card>

      {doc.status === "APPROVED" && approvedRecord ? (
        <SignatureBlock
          approverName={approvedRecord.user?.name ?? "Client"}
          approvedAt={approvedRecord.createdAt}
          revision={doc.revision}
          hash={approvedRecord.contentHash || doc.contentHash || ""}
        />
      ) : null}

      {doc.status === "CHANGES_REQUESTED" && latestChangeRequest ? (
        <Alert
          variant="warning"
          title={`Client feedback (${latestChangeRequest.decision === "DECLINED" ? "Declined" : "Changes requested"})`}
        >
          <p>{latestChangeRequest.comment || "No comment provided."}</p>
          <p className="mt-1 text-xs text-muted">
            Recorded {formatDateTime(latestChangeRequest.createdAt)} by{" "}
            {latestChangeRequest.user?.name ?? "Client"}
          </p>
        </Alert>
      ) : null}

      {/* Open Questions section on top */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <HelpCircle
                className="h-4 w-4 text-attention"
                aria-hidden="true"
              />
              <div>
                <CardTitle>Open questions</CardTitle>
                <CardDescription>
                  Clarifications needed before or alongside client approval.
                </CardDescription>
              </div>
            </div>
            {canEdit ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={addOpenQuestion}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add question</span>
              </Button>
            ) : null}
          </div>
        </CardHeader>
        <CardContent>
          {openQuestions.length === 0 ? (
            <p className="text-sm text-muted">
              No open questions on this document.
            </p>
          ) : (
            <div className="space-y-3">
              {openQuestions.map((q, index) => (
                <div
                  key={q.localKey}
                  className="rounded-md border border-border bg-page p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                      Question {index + 1}
                    </span>
                    {canEdit ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Remove open question ${index + 1}`}
                        onClick={() => removeQuestion(q.localKey)}
                        className="h-7 px-2 text-danger hover:bg-danger-tint"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    ) : null}
                  </div>

                  {canEdit ? (
                    <div className="grid gap-3 md:grid-cols-2">
                      <div className="space-y-1">
                        <Label htmlFor={`oq-text-${q.localKey}`} required>
                          Question
                        </Label>
                        <Textarea
                          id={`oq-text-${q.localKey}`}
                          rows={2}
                          value={q.text}
                          onChange={(e) =>
                            updateQuestion(q.localKey, { text: e.target.value })
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`oq-answer-${q.localKey}`}>
                          Team / client answer
                        </Label>
                        <Textarea
                          id={`oq-answer-${q.localKey}`}
                          rows={2}
                          placeholder="Record agreed answer if clarified..."
                          value={q.answer}
                          onChange={(e) =>
                            updateQuestion(q.localKey, {
                              answer: e.target.value,
                            })
                          }
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <p className="text-sm font-medium text-ink">{q.text}</p>
                      <p className="text-sm text-muted">
                        <strong className="text-ink">Answer:</strong>{" "}
                        {q.answer || "Unanswered"}
                      </p>
                    </div>
                  )}

                  {q.sourceQuote ? (
                    <p className="border-l-2 border-border-strong pl-3 text-xs italic text-muted">
                      Source: &ldquo;{q.sourceQuote}&rdquo;
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Split two-column review layout: Requirements on the left, Source quote & warnings on the right */}
      <section aria-labelledby="doc-requirements-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="doc-requirements-heading"
              className="text-lg font-semibold tracking-tight text-ink"
            >
              Requirements ({items.length})
            </h2>
            <p className="text-xs text-muted">
              Requirements on the left, source traceability and verification
              warnings on the right.
            </p>
          </div>

          {canEdit ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => addRequirementItem("ADD")}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add new requirement</span>
              </Button>
              {doc.kind === "CHANGE" && approvedReqs.length > 0 ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => addRequirementItem("UPDATE")}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add requirement update</span>
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>

        {items.length === 0 ? (
          <EmptyState
            title="No requirements in this document yet"
            description={
              canEdit
                ? "Add a requirement item to define the scope for client review."
                : "This document has no requirement entries."
            }
            action={
              canEdit ? (
                <Button onClick={() => addRequirementItem("ADD")}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Add new requirement</span>
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="space-y-4">
            {items.map((item, idx) => (
              <Card key={item.localKey}>
                <CardContent className="p-5 sm:p-6">
                  <div className="grid gap-6 lg:grid-cols-12">
                    {/* Left column: Requirement */}
                    <div className="space-y-4 lg:col-span-7">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="neutral">
                            {item.code || `New #${idx + 1}`}
                          </Badge>
                          <Badge
                            variant={
                              item.action === "REMOVE"
                                ? "danger"
                                : item.action === "UPDATE"
                                  ? "attention"
                                  : "signature"
                            }
                          >
                            {item.action}
                          </Badge>
                        </div>

                        {canEdit ? (
                          <Button
                            variant="danger-outline"
                            size="sm"
                            onClick={() => removeItem(item.localKey)}
                            aria-label={`Remove requirement ${item.code || idx + 1}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Remove item</span>
                          </Button>
                        ) : null}
                      </div>

                      {canEdit ? (
                        <div className="space-y-3">
                          {item.action !== "ADD" ? (
                            <div className="space-y-1">
                              <Label
                                htmlFor={`req-target-${item.localKey}`}
                                required
                              >
                                Target approved requirement
                              </Label>
                              <Select
                                id={`req-target-${item.localKey}`}
                                value={item.requirementId ?? ""}
                                onChange={(e) => {
                                  const selected = approvedReqs.find(
                                    (r) => r.id === e.target.value
                                  );
                                  updateItem(item.localKey, {
                                    requirementId: e.target.value || undefined,
                                    code: selected?.code ?? item.code,
                                    title:
                                      item.title ||
                                      selected?.currentVersion?.title ||
                                      "",
                                    details:
                                      item.details ||
                                      selected?.currentVersion?.details ||
                                      "",
                                  });
                                }}
                              >
                                <option value="">
                                  Select approved requirement…
                                </option>
                                {approvedReqs.map((r) => (
                                  <option key={r.id} value={r.id}>
                                    {r.code} — {r.currentVersion?.title ?? "Untitled"}
                                  </option>
                                ))}
                              </Select>
                            </div>
                          ) : null}

                          <div className="space-y-1">
                            <Label
                              htmlFor={`req-title-${item.localKey}`}
                              required
                            >
                              Title
                            </Label>
                            <Input
                              id={`req-title-${item.localKey}`}
                              value={item.title}
                              onChange={(e) =>
                                updateItem(item.localKey, {
                                  title: e.target.value,
                                })
                              }
                            />
                          </div>

                          <div className="space-y-1">
                            <Label
                              htmlFor={`req-details-${item.localKey}`}
                              required
                            >
                              Details
                            </Label>
                            <Textarea
                              id={`req-details-${item.localKey}`}
                              rows={3}
                              value={item.details}
                              onChange={(e) =>
                                updateItem(item.localKey, {
                                  details: e.target.value,
                                })
                              }
                            />
                          </div>

                          <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1">
                              <Label htmlFor={`req-cost-${item.localKey}`}>
                                Cost (BDT)
                              </Label>
                              <Input
                                id={`req-cost-${item.localKey}`}
                                type="number"
                                min={0}
                                step="0.01"
                                placeholder="Optional"
                                value={item.costBdt}
                                onChange={(e) =>
                                  updateItem(item.localKey, {
                                    costBdt: e.target.value,
                                  })
                                }
                              />
                            </div>
                            <div className="space-y-1">
                              <Label htmlFor={`req-deadline-${item.localKey}`}>
                                Deadline
                              </Label>
                              <Input
                                id={`req-deadline-${item.localKey}`}
                                type="date"
                                value={item.deadline}
                                onChange={(e) =>
                                  updateItem(item.localKey, {
                                    deadline: e.target.value,
                                  })
                                }
                              />
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <h3 className="font-document text-lg font-semibold text-ink">
                            {item.title}
                          </h3>
                          <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink/90">
                            {item.details}
                          </p>
                          <div className="flex flex-wrap gap-5 pt-1 text-xs text-muted">
                            <span>
                              <strong className="text-ink">Cost:</strong>{" "}
                              {formatBdt(item.costBdt)}
                            </span>
                            <span>
                              <strong className="text-ink">Deadline:</strong>{" "}
                              {formatDate(item.deadline)}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Right column: Source quote & manual check / conflict warnings */}
                    <div className="space-y-3 rounded-lg border border-border bg-page p-4 lg:col-span-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
                          <MessageSquareQuote
                            className="h-3.5 w-3.5 text-signature"
                            aria-hidden="true"
                          />
                          <span>Source traceability</span>
                        </span>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {item.sourceType ? (
                            <Badge variant="neutral">{item.sourceType}</Badge>
                          ) : null}
                          {item.needsManualCheck ? (
                            <Badge variant="attention">
                              <AlertTriangle
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                              <span>Needs manual check</span>
                            </Badge>
                          ) : null}
                        </div>
                      </div>

                      {item.conflictNote ? (
                        <Alert variant="warning" title="Conflict detected in source">
                          {item.conflictNote}
                        </Alert>
                      ) : null}

                      {canEdit ? (
                        <div className="space-y-1">
                          <Label htmlFor={`req-quote-${item.localKey}`}>
                            Source quote / location
                          </Label>
                          <Textarea
                            id={`req-quote-${item.localKey}`}
                            rows={3}
                            placeholder="Exact quote from transcript or PDF/image location..."
                            value={item.sourceQuote}
                            onChange={(e) =>
                              updateItem(item.localKey, {
                                sourceQuote: e.target.value,
                              })
                            }
                            className="bg-surface text-xs"
                          />
                        </div>
                      ) : item.sourceQuote ? (
                        <blockquote className="border-l-2 border-signature/40 pl-3 text-xs leading-relaxed italic text-ink/90">
                          &ldquo;{item.sourceQuote}&rdquo;
                        </blockquote>
                      ) : (
                        <p className="text-xs italic text-muted">
                          No source quote attached (manual entry).
                        </p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function ProjectDocumentDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <DraftReviewContent />
    </Suspense>
  );
}
