"use client";

import * as React from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileCheck2,
  FileText,
} from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import type { PaginatedResult, RequestDocumentItem } from "@/lib/types";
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
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatShortDate } from "@/components/client/format";

const PAGE_LIMIT = 20;

const DOCUMENT_STATUS_FILTERS = [
  { value: "", label: "All visible documents" },
  { value: "SENT", label: "Awaiting your decision" },
  { value: "CHANGES_REQUESTED", label: "Changes requested" },
  { value: "APPROVED", label: "Approved" },
];

function ClientDocumentsContent() {
  const params = useParams<{ id: string }>();
  const projectId = params?.id ?? "";
  const router = useRouter();
  const searchParams = useSearchParams();

  const rawStatus = searchParams.get("status") ?? "";
  const statusFilter = rawStatus === "DRAFT" ? "" : rawStatus;
  const rawPage = Number.parseInt(searchParams.get("page") ?? "1", 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;

  const docsQuery = useQuery<PaginatedResult<RequestDocumentItem>>({
    queryKey: [
      "documents",
      "client",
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
      return api.get<PaginatedResult<RequestDocumentItem>>(
        `/projects/${encodeURIComponent(projectId)}/documents?${qs.toString()}`
      );
    },
    enabled: Boolean(projectId),
  });

  function updateUrlParams(nextStatus: string, nextPage: number) {
    const next = new URLSearchParams(searchParams.toString());
    if (nextStatus) {
      next.set("status", nextStatus);
    } else {
      next.delete("status");
    }
    next.set("page", String(nextPage));
    router.push(`/client/projects/${projectId}/documents?${next.toString()}`);
  }

  // Never render DRAFT documents in the client portal.
  const visibleDocs = (docsQuery.data?.items ?? []).filter(
    (doc) => doc.status !== "DRAFT"
  );
  const awaitingDocs = visibleDocs.filter((doc) => doc.status === "SENT");
  const total = docsQuery.data?.total ?? visibleDocs.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-ink">
            Request Documents
          </h2>
          <p className="mt-0.5 text-sm text-muted">
            Review scope documents sent for your approval and download signed
            agreements.
          </p>
        </div>

        <div className="w-full sm:w-60">
          <Label htmlFor="doc-status-filter" className="sr-only">
            Filter by document status
          </Label>
          <Select
            id="doc-status-filter"
            value={statusFilter}
            onChange={(e) => updateUrlParams(e.target.value, 1)}
            className="min-h-[44px]"
          >
            {DOCUMENT_STATUS_FILTERS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {awaitingDocs.length > 0 ? (
        <Alert variant="info" title="Documents awaiting your approval">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>
              {awaitingDocs.length === 1
                ? `Document #${awaitingDocs[0].number} (Rev ${awaitingDocs[0].revision}) is waiting for your review and decision.`
                : `${awaitingDocs.length} documents are waiting for your review and decision.`}
            </span>
            {awaitingDocs.length === 1 ? (
              <Link
                href={`/client/projects/${projectId}/documents/${awaitingDocs[0].id}`}
                className={buttonVariants({
                  variant: "primary",
                  size: "sm",
                  className: "min-h-[40px] w-full sm:w-auto",
                })}
              >
                <span>Review &amp; decide</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : null}
          </div>
        </Alert>
      ) : null}

      {docsQuery.isPending ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <Skeleton key={idx} className="h-32 w-full" />
          ))}
        </div>
      ) : docsQuery.isError ? (
        <Alert variant="danger" title="Unable to load documents">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {getErrorMessage(
                docsQuery.error,
                "Failed to fetch project documents."
              )}
            </span>
            <Button
              variant="secondary"
              size="sm"
              className="min-h-[40px]"
              onClick={() => void docsQuery.refetch()}
            >
              Retry
            </Button>
          </div>
        </Alert>
      ) : visibleDocs.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" aria-hidden="true" />}
          title={
            statusFilter
              ? "No documents match this filter"
              : "No documents shared yet"
          }
          description={
            statusFilter
              ? "Clear the status filter to see all shared request documents."
              : "Documents appear here as soon as the team lead sends a requirement or change document for your review."
          }
          action={
            statusFilter ? (
              <Button
                variant="secondary"
                className="min-h-[44px]"
                onClick={() => updateUrlParams("", 1)}
              >
                Show all documents
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="space-y-3">
            {visibleDocs.map((doc) => {
              const isAwaiting = doc.status === "SENT";
              const itemCount = doc.items?.length ?? 0;

              return (
                <Link
                  key={doc.id}
                  href={`/client/projects/${projectId}/documents/${doc.id}`}
                  className="group block"
                >
                  <Card
                    className={
                      isAwaiting
                        ? "border-signature/45 bg-surface transition-colors group-hover:border-signature"
                        : "transition-colors group-hover:border-signature/45"
                    }
                  >
                    <CardHeader className="pb-3">
                      <div className="flex flex-wrap items-start justify-between gap-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <CardTitle className="font-document text-base group-hover:text-signature transition-colors">
                            Document #{doc.number} &middot; Rev {doc.revision}
                          </CardTitle>
                          <Badge
                            variant={
                              doc.kind === "CHANGE" ? "attention" : "neutral"
                            }
                          >
                            {doc.kind === "CHANGE"
                              ? "Change document"
                              : "Initial scope"}
                          </Badge>
                          <StatusBadge status={doc.status} />
                        </div>

                        {isAwaiting ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-signature-tint px-2.5 py-1 text-xs font-semibold text-signature">
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Action needed</span>
                          </span>
                        ) : doc.status === "APPROVED" ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-approved">
                            <FileCheck2
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            <span>Signed record</span>
                          </span>
                        ) : null}
                      </div>

                      <CardDescription>
                        {itemCount === 1
                          ? "1 requirement item"
                          : `${itemCount} requirement items`}
                        {doc.sentAt
                          ? ` · Sent ${formatShortDate(doc.sentAt)}`
                          : ` · Updated ${formatShortDate(doc.updatedAt)}`}
                      </CardDescription>
                    </CardHeader>

                    <CardContent className="flex min-h-[44px] items-center justify-between border-t border-border pt-3 text-xs">
                      <span className="font-mono text-muted">
                        {doc.contentHash
                          ? `#${doc.contentHash.slice(0, 12)}`
                          : "Immutable hash"}
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-semibold text-signature">
                        <span>
                          {isAwaiting ? "Review & decide" : "Open document"}
                        </span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </CardContent>
                  </Card>
                </Link>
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

export default function ClientDocumentsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-52" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      }
    >
      <ClientDocumentsContent />
    </Suspense>
  );
}
