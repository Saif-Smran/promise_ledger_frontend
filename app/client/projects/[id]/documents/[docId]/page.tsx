"use client";

import * as React from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Download,
  FileWarning,
  HelpCircle,
  MessageSquareWarning,
  XCircle,
} from "lucide-react";
import { ApiError, api, getErrorMessage } from "@/lib/api";
import type {
  ApprovalDecision,
  DocumentItemAction,
  RequestDocumentItem,
} from "@/lib/types";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { SignatureBlock } from "@/components/ui/signature-block";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import {
  formatBdt,
  formatDateTime,
  formatShortDate,
  unwrapEntity,
} from "@/components/client/format";

type DocumentDetailResponse =
  | RequestDocumentItem
  | { document: RequestDocumentItem };

const ACTION_BADGE_MAP: Record<
  DocumentItemAction,
  { label: string; variant: "approved" | "signature" | "danger" }
> = {
  ADD: { label: "ADD", variant: "approved" },
  UPDATE: { label: "UPDATE", variant: "signature" },
  REMOVE: { label: "REMOVE", variant: "danger" },
};

type DecisionModalKind = "APPROVED" | "CHANGES_REQUESTED" | "DECLINED" | null;

function computeDocumentCostTotal(doc: RequestDocumentItem): number | null {
  const items = doc.items ?? [];
  let hasCost = false;
  let total = 0;

  for (const item of items) {
    if (item.action === "REMOVE") continue;
    if (item.costBdt !== null && item.costBdt !== undefined && item.costBdt !== "") {
      const parsed = Number(item.costBdt);
      if (Number.isFinite(parsed)) {
        hasCost = true;
        total += parsed;
      }
    }
  }

  return hasCost ? total : null;
}

function ClientDocumentDetailContent() {
  const params = useParams<{ id: string; docId: string }>();
  const projectId = params?.id ?? "";
  const docId = params?.docId ?? "";
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [modalKind, setModalKind] = React.useState<DecisionModalKind>(null);
  const [comment, setComment] = React.useState("");
  const [modalError, setModalError] = React.useState<string | null>(null);
  const [staleBanner, setStaleBanner] = React.useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = React.useState(false);

  const docQuery = useQuery<RequestDocumentItem>({
    queryKey: ["document", "client", docId],
    queryFn: async () => {
      const res = await api.get<DocumentDetailResponse>(
        `/documents/${encodeURIComponent(docId)}`
      );
      const resolved = unwrapEntity(res, "document");
      if (!resolved || resolved.status === "DRAFT") {
        throw new ApiError(404, "NOT_FOUND", "Document not found");
      }
      return resolved;
    },
    enabled: Boolean(docId),
  });

  const decisionMutation = useMutation({
    mutationFn: async (input: {
      decision: ApprovalDecision;
      contentHash: string;
      comment?: string;
    }) => {
      const res = await api.post<DocumentDetailResponse>(
        `/documents/${encodeURIComponent(docId)}/decision`,
        input
      );
      return unwrapEntity(res, "document");
    },
    onSuccess: async (updatedDoc, variables) => {
      if (updatedDoc) {
        queryClient.setQueryData(["document", "client", docId], updatedDoc);
      }
      await queryClient.invalidateQueries({
        queryKey: ["documents", "client", projectId],
      });
      await queryClient.invalidateQueries({
        queryKey: ["requirements", "client", projectId],
      });
      await queryClient.invalidateQueries({
        queryKey: ["feature-requests", projectId],
      });

      setStaleBanner(false);
      setModalKind(null);
      setComment("");
      setModalError(null);

      if (variables.decision === "APPROVED") {
        toast({
          title: "Document approved",
          description:
            "Your approval has been recorded in the project ledger.",
          variant: "success",
        });
      } else if (variables.decision === "CHANGES_REQUESTED") {
        toast({
          title: "Changes requested",
          description:
            "Your feedback was sent to the team to prepare a new revision.",
          variant: "info",
        });
      } else {
        toast({
          title: "Change declined",
          description: "The proposed change document has been declined.",
          variant: "info",
        });
      }
    },
    onError: async (err) => {
      if (
        err instanceof ApiError &&
        err.status === 409 &&
        err.code === "STALE_DOCUMENT"
      ) {
        setModalKind(null);
        setModalError(null);
        setStaleBanner(true);
        await docQuery.refetch();
        return;
      }

      setModalError(
        getErrorMessage(err, "Unable to submit your decision. Please try again.")
      );
    },
  });

  async function handleDownloadPdf() {
    if (!docQuery.data) return;
    setIsDownloadingPdf(true);
    try {
      const { blob, filename } = await api.downloadBlob(
        `/documents/${encodeURIComponent(docId)}/pdf`
      );
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download =
        filename ||
        `document-${docQuery.data.number}-rev-${docQuery.data.revision}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      toast({
        title: "PDF download failed",
        description: getErrorMessage(
          err,
          "Unable to download the document PDF right now."
        ),
        variant: "danger",
      });
    } finally {
      setIsDownloadingPdf(false);
    }
  }

  function openDecisionModal(kind: Exclude<DecisionModalKind, null>) {
    setModalKind(kind);
    setComment("");
    setModalError(null);
  }

  function handleConfirmDecision(event: React.FormEvent) {
    event.preventDefault();
    const doc = docQuery.data;
    if (!doc || !modalKind) return;

    if (!doc.contentHash) {
      setModalError(
        "Document digest is missing. Please refresh the page and try again."
      );
      return;
    }

    const trimmedComment = comment.trim();
    if (modalKind === "CHANGES_REQUESTED" && !trimmedComment) {
      setModalError("Please explain what changes are needed before submitting.");
      return;
    }

    setModalError(null);
    decisionMutation.mutate({
      decision: modalKind,
      contentHash: doc.contentHash,
      ...(trimmedComment ? { comment: trimmedComment } : {}),
    });
  }

  if (docQuery.isPending) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (docQuery.isError || !docQuery.data) {
    return (
      <div className="space-y-4">
        <Alert variant="danger" title="Document unavailable">
          {getErrorMessage(
            docQuery.error,
            "This document could not be found or is not yet shared."
          )}
        </Alert>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={`/client/projects/${projectId}/documents`}
            className={buttonVariants({
              variant: "secondary",
              size: "md",
              className: "min-h-[44px]",
            })}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to documents</span>
          </Link>
          <Button
            variant="ghost"
            className="min-h-[44px]"
            onClick={() => void docQuery.refetch()}
          >
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const doc = docQuery.data;
  const items = doc.items ?? [];
  const openQuestions = doc.openQuestions ?? [];
  const approvals = doc.approvals ?? [];
  const latestApproval =
    [...approvals].reverse().find((a) => a.decision === "APPROVED") ??
    approvals[approvals.length - 1];
  const totalCost = computeDocumentCostTotal(doc);
  const totalCostLabel = totalCost !== null ? formatBdt(totalCost) : null;
  const shortHash = doc.contentHash ? `#${doc.contentHash.slice(0, 12)}` : "—";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Link
          href={`/client/projects/${projectId}/documents`}
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to documents</span>
        </Link>

        <Button
          variant="secondary"
          size="md"
          isLoading={isDownloadingPdf}
          onClick={() => void handleDownloadPdf()}
          className="min-h-[44px] w-full sm:w-auto"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Download PDF</span>
        </Button>
      </div>

      {staleBanner ? (
        <Alert variant="warning" title="Document updated">
          This document was updated while you were viewing it. Please review the
          latest version before deciding.
        </Alert>
      ) : null}

      {doc.status === "APPROVED" ? (
        <SignatureBlock
          approverName={latestApproval?.user?.name || "Client"}
          approvedAt={latestApproval?.createdAt || doc.updatedAt}
          revision={doc.revision}
          hash={latestApproval?.contentHash || doc.contentHash || "unhashed"}
        />
      ) : null}

      <article
        aria-label={`Document #${doc.number} Revision ${doc.revision}`}
        className="font-document rounded-lg border border-border bg-surface shadow-2xs"
      >
        <header className="border-b border-border px-5 py-6 sm:px-8">
          <div className="flex flex-wrap items-center gap-2 font-sans">
            <Badge variant={doc.kind === "CHANGE" ? "attention" : "neutral"}>
              {doc.kind === "CHANGE" ? "CHANGE" : "INITIAL"}
            </Badge>
            <StatusBadge status={doc.status} />
            <code className="rounded border border-border bg-page px-2 py-0.5 font-mono text-xs text-muted">
              {shortHash}
            </code>
          </div>

          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Document #{doc.number} &middot; Rev {doc.revision}
          </h2>

          <p className="mt-2 text-sm leading-relaxed text-muted">
            {doc.kind === "CHANGE"
              ? "Proposed scope change agreement modifying the approved project ledger."
              : "Formal requirement agreement documenting agreed scope, timelines, and costs."}
          </p>

          <dl className="mt-5 grid grid-cols-2 gap-3 rounded-md border border-border bg-page px-4 py-3 font-sans text-xs sm:grid-cols-4">
            <div>
              <dt className="text-muted">Items</dt>
              <dd className="mt-0.5 font-semibold text-ink">{items.length}</dd>
            </div>
            <div>
              <dt className="text-muted">Open questions</dt>
              <dd className="mt-0.5 font-semibold text-ink">
                {openQuestions.length}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Estimated total</dt>
              <dd className="mt-0.5 font-semibold text-ink">
                {totalCostLabel ?? "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted">
                {doc.sentAt ? "Sent on" : "Created on"}
              </dt>
              <dd className="mt-0.5 font-semibold text-ink">
                {formatShortDate(doc.sentAt ?? doc.createdAt)}
              </dd>
            </div>
          </dl>
        </header>

        <div className="space-y-8 px-5 py-6 sm:px-8">
          <section aria-labelledby="doc-items-heading" className="space-y-4">
            <h3
              id="doc-items-heading"
              className="font-sans text-xs font-semibold uppercase tracking-wider text-muted"
            >
              Requirements ({items.length})
            </h3>

            {items.length === 0 ? (
              <p className="text-sm italic text-muted">
                No requirement items included in this document.
              </p>
            ) : (
              <ol className="space-y-4">
                {items.map((item, idx) => {
                  const actionMeta = ACTION_BADGE_MAP[item.action] ?? {
                    label: item.action,
                    variant: "neutral" as const,
                  };
                  const costLabel = formatBdt(item.costBdt);

                  return (
                    <li
                      key={item.id}
                      className="rounded-lg border border-border bg-surface p-4 sm:p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 font-sans">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={actionMeta.variant}>
                            {actionMeta.label}
                          </Badge>
                          {item.code ? (
                            <code className="rounded border border-border bg-page px-2 py-0.5 font-mono text-xs font-semibold text-ink">
                              {item.code}
                            </code>
                          ) : (
                            <span className="text-xs text-muted">
                              Item {idx + 1}
                            </span>
                          )}
                        </div>

                        {item.deadline || costLabel ? (
                          <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                            {item.deadline ? (
                              <span className="inline-flex items-center gap-1">
                                <Calendar
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                <span>{formatShortDate(item.deadline)}</span>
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

                      <h4 className="mt-3 text-lg font-semibold leading-snug text-ink">
                        {item.title}
                      </h4>

                      <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink/90 sm:text-[15px]">
                        {item.details}
                      </p>

                      {item.sourceQuote ? (
                        <blockquote className="mt-3 border-l-2 border-border-strong pl-3 text-xs italic leading-relaxed text-muted">
                          &ldquo;{item.sourceQuote}&rdquo;
                        </blockquote>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          {openQuestions.length > 0 ? (
            <section aria-labelledby="doc-questions-heading" className="space-y-4">
              <h3
                id="doc-questions-heading"
                className="flex items-center gap-2 font-sans text-xs font-semibold uppercase tracking-wider text-muted"
              >
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Open Questions &amp; Clarifications ({openQuestions.length})</span>
              </h3>

              <div className="space-y-3">
                {openQuestions.map((question) => (
                  <div
                    key={question.id}
                    className="rounded-lg border border-border bg-page/60 p-4"
                  >
                    <p className="text-sm font-semibold text-ink">
                      {question.text}
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink/85">
                      {question.answer ? (
                        question.answer
                      ) : (
                        <span className="italic text-muted">
                          No answer recorded yet.
                        </span>
                      )}
                    </p>
                    {question.sourceQuote ? (
                      <blockquote className="mt-2 border-l-2 border-border-strong pl-2.5 text-xs italic text-muted">
                        &ldquo;{question.sourceQuote}&rdquo;
                      </blockquote>
                    ) : null}
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {approvals.length > 0 ? (
            <section aria-labelledby="doc-decisions-heading" className="space-y-3">
              <h3
                id="doc-decisions-heading"
                className="font-sans text-xs font-semibold uppercase tracking-wider text-muted"
              >
                Decision History
              </h3>
              <ul className="space-y-2 font-sans">
                {approvals.map((record) => (
                  <li
                    key={record.id}
                    className="rounded-md border border-border bg-page px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <StatusBadge status={record.decision} />
                        <span className="font-medium text-ink">
                          {record.user?.name || "Client"}
                        </span>
                      </div>
                      <span className="text-muted">
                        {formatDateTime(record.createdAt)}
                      </span>
                    </div>
                    {record.comment ? (
                      <p className="mt-1.5 whitespace-pre-line text-ink/85">
                        {record.comment}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </article>

      {doc.status === "SENT" ? (
        <Card className="border-signature/35">
          <CardHeader className="pb-3">
            <h3 className="text-base font-semibold text-ink">
              Your decision on Document #{doc.number} &middot; Rev{" "}
              {doc.revision}
            </h3>
            <p className="text-sm text-muted leading-relaxed">
              Approving locks these items into the project ledger. Requesting
              changes notifies the team to revise and resend.
            </p>
          </CardHeader>
          <CardContent className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
            <Button
              variant="approved"
              size="lg"
              onClick={() => openDecisionModal("APPROVED")}
              className="min-h-[44px] w-full sm:w-auto"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Approve</span>
            </Button>

            <Button
              variant="secondary"
              size="lg"
              onClick={() => openDecisionModal("CHANGES_REQUESTED")}
              className="min-h-[44px] w-full sm:w-auto"
            >
              <MessageSquareWarning className="h-4 w-4" aria-hidden="true" />
              <span>Request changes</span>
            </Button>

            {doc.kind === "CHANGE" ? (
              <Button
                variant="danger-outline"
                size="lg"
                onClick={() => openDecisionModal("DECLINED")}
                className="min-h-[44px] w-full sm:w-auto"
              >
                <XCircle className="h-4 w-4" aria-hidden="true" />
                <span>Decline change</span>
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <Dialog
        open={modalKind !== null}
        onOpenChange={(open) => {
          if (!open && !decisionMutation.isPending) {
            setModalKind(null);
            setModalError(null);
          }
        }}
        title={
          modalKind === "APPROVED"
            ? `Confirm approval of Document #${doc.number}`
            : modalKind === "CHANGES_REQUESTED"
              ? `Request changes on Document #${doc.number}`
              : `Decline change Document #${doc.number}`
        }
        description={
          modalKind === "APPROVED"
            ? "Please verify the agreement summary below before signing."
            : modalKind === "CHANGES_REQUESTED"
              ? "Tell the team what needs to be updated before you can approve."
              : "Confirm that you want to decline this proposed change."
        }
        footer={
          <>
            <Button
              variant="secondary"
              className="min-h-[44px]"
              disabled={decisionMutation.isPending}
              onClick={() => setModalKind(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="document-decision-form"
              variant={
                modalKind === "APPROVED"
                  ? "approved"
                  : modalKind === "DECLINED"
                    ? "danger"
                    : "primary"
              }
              className="min-h-[44px]"
              isLoading={decisionMutation.isPending}
            >
              {modalKind === "APPROVED"
                ? "Confirm approval"
                : modalKind === "CHANGES_REQUESTED"
                  ? "Send change request"
                  : "Confirm decline"}
            </Button>
          </>
        }
      >
        <form
          id="document-decision-form"
          onSubmit={handleConfirmDecision}
          className="space-y-4"
        >
          {modalError ? (
            <Alert variant="danger" title="Decision not recorded">
              {modalError}
            </Alert>
          ) : null}

          <div className="space-y-2 rounded-md border border-border bg-page p-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-ink">
                Document #{doc.number} &middot; Rev {doc.revision}
              </span>
              <code className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[11px] text-muted">
                {shortHash}
              </code>
            </div>
            <p className="text-muted">
              {items.length}{" "}
              {items.length === 1 ? "requirement item" : "requirement items"}
              {totalCostLabel ? ` · Estimated total ${totalCostLabel}` : ""}
            </p>
            {items.length > 0 ? (
              <ul className="max-h-36 space-y-1 overflow-y-auto border-t border-border pt-2">
                {items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 text-ink/90"
                  >
                    <span className="truncate">
                      <span className="font-mono font-semibold">
                        [{item.action}]
                      </span>{" "}
                      {item.code ? `${item.code}: ` : ""}
                      {item.title}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          {modalKind === "APPROVED" ? (
            <Alert variant="info" title="Immutable approval record">
              Once approved, this revision cannot be edited. Any future scope
              changes will require a new change document.
            </Alert>
          ) : (
            <div className="space-y-1.5">
              <Label
                htmlFor="decision-comment"
                required={modalKind === "CHANGES_REQUESTED"}
              >
                {modalKind === "CHANGES_REQUESTED"
                  ? "Requested changes"
                  : "Reason for declining (optional)"}
              </Label>
              <Textarea
                id="decision-comment"
                rows={4}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={
                  modalKind === "CHANGES_REQUESTED"
                    ? "Specify which requirements, dates, or costs need adjustment..."
                    : "Share why this change is declined..."
                }
                disabled={decisionMutation.isPending}
                error={Boolean(modalError)}
              />
            </div>
          )}

          {!doc.contentHash ? (
            <Alert variant="warning" title="Missing document digest">
              <span className="inline-flex items-center gap-1">
                <FileWarning className="h-4 w-4" aria-hidden="true" />
                Refresh the document before submitting a decision.
              </span>
            </Alert>
          ) : null}
        </form>
      </Dialog>
    </div>
  );
}

export default function ClientDocumentDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <Skeleton className="h-9 w-40" />
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <ClientDocumentDetailContent />
    </Suspense>
  );
}
