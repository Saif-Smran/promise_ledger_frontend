"use client";

import * as React from "react";
import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, ScrollText } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import type { AdminAuditLogItem, PaginatedResult } from "@/lib/types";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const PAGE_LIMIT = 20;

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function AdminAuditContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawPage = Number.parseInt(searchParams.get("page") ?? "1", 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;

  const auditQuery = useQuery<PaginatedResult<AdminAuditLogItem>>({
    queryKey: ["admin", "audit-log", { page, limit: PAGE_LIMIT }],
    queryFn: () =>
      api.get<PaginatedResult<AdminAuditLogItem>>(
        `/admin/audit-log?page=${page}&limit=${PAGE_LIMIT}`
      ),
  });

  function goToPage(nextPage: number) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", String(nextPage));
    router.push(`/admin/audit?${params.toString()}`);
  }

  const items = auditQuery.data?.items ?? [];
  const total = auditQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          Audit log
        </h1>
        <p className="mt-1 text-sm text-muted">
          Immutable platform log of account approvals, role changes, document
          sign-offs, and administrative actions.
        </p>
      </div>

      {auditQuery.isPending ? (
        <Skeleton className="h-80 w-full" />
      ) : auditQuery.isError ? (
        <Alert variant="danger" title="Unable to load audit log">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {getErrorMessage(
                auditQuery.error,
                "Failed to fetch audit log entries."
              )}
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void auditQuery.refetch()}
            >
              Retry
            </Button>
          </div>
        </Alert>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<ScrollText className="h-5 w-5" aria-hidden="true" />}
          title="No audit events yet"
          description="Administrative and ledger events will appear here chronologically."
        />
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Timestamp</TableHead>
                <TableHead>Actor</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Entity</TableHead>
                <TableHead>Entity ID</TableHead>
                <TableHead>Metadata</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((log) => (
                <TableRow key={log.id}>
                  <TableCell className="text-xs text-muted whitespace-nowrap">
                    {formatTimestamp(log.createdAt)}
                  </TableCell>
                  <TableCell>
                    {log.actor ? (
                      <div>
                        <p className="font-medium text-ink">{log.actor.name}</p>
                        <p className="text-xs text-muted">{log.actor.email}</p>
                      </div>
                    ) : (
                      <span className="text-xs text-muted">
                        {log.actorId ?? "System"}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant="neutral">{log.action}</Badge>
                  </TableCell>
                  <TableCell className="text-xs font-medium text-ink">
                    {log.entity}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted">
                    {log.entityId}
                  </TableCell>
                  <TableCell className="max-w-xs">
                    {log.metadata && Object.keys(log.metadata).length > 0 ? (
                      <code className="block truncate rounded bg-surface-subtle px-2 py-1 text-[11px] text-muted">
                        {JSON.stringify(log.metadata)}
                      </code>
                    ) : (
                      <span className="text-xs text-muted">—</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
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
                  onClick={() => goToPage(page - 1)}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Previous</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => goToPage(page + 1)}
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

export default function AdminAuditPage() {
  return (
    <Suspense fallback={<Skeleton className="h-80 w-full" />}>
      <AdminAuditContent />
    </Suspense>
  );
}
