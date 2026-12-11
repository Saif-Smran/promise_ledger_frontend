"use client";

import * as React from "react";
import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Activity, ChevronLeft, ChevronRight } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import type { AdminAiUsageResponse } from "@/lib/types";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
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
import { StatCounter } from "@/components/ui/performative";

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

function AdminUsageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawPage = Number.parseInt(searchParams.get("page") ?? "1", 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;

  const usageQuery = useQuery<AdminAiUsageResponse>({
    queryKey: ["admin", "ai-usage", { page, limit: PAGE_LIMIT }],
    queryFn: () =>
      api.get<AdminAiUsageResponse>(
        `/admin/ai-usage?page=${page}&limit=${PAGE_LIMIT}`
      ),
  });

  function goToPage(nextPage: number) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", String(nextPage));
    router.push(`/admin/usage?${params.toString()}`);
  }

  const items = usageQuery.data?.items ?? [];
  const total = usageQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));

  const pageTokens = items.reduce((acc, item) => acc + (item.tokens || 0), 0);
  const pageSuccesses = items.filter((item) => item.success).length;

  const totalCalls = usageQuery.data?.summary?.totalCalls ?? total;
  const totalTokens = usageQuery.data?.summary?.totalTokens ?? pageTokens;
  const successfulCalls =
    usageQuery.data?.summary?.successfulCalls ?? pageSuccesses;
  const hasServerSummary = Boolean(usageQuery.data?.summary);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          AI usage
        </h1>
        <p className="mt-1 text-sm text-muted">
          Track AI feature calls, token consumption, and outcomes billed against
          project lead daily quotas.
        </p>
      </div>

      {usageQuery.isPending ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
          <Skeleton className="h-72 w-full" />
        </div>
      ) : usageQuery.isError ? (
        <Alert variant="danger" title="Unable to load AI usage">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {getErrorMessage(
                usageQuery.error,
                "Failed to fetch AI usage logs."
              )}
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void usageQuery.refetch()}
            >
              Retry
            </Button>
          </div>
        </Alert>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Total calls
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-semibold text-ink">
                  <StatCounter target={totalCalls} durationMs={700} />
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted">
                  {hasServerSummary ? "Total tokens" : "Tokens (this page)"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-semibold text-ink">
                  <StatCounter target={totalTokens} durationMs={850} />
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted">
                  {hasServerSummary
                    ? "Successful calls"
                    : "Succeeded (this page)"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-semibold text-approved">
                  <StatCounter target={successfulCalls} durationMs={700} />
                </p>
              </CardContent>
            </Card>
          </div>

          {items.length === 0 ? (
            <EmptyState
              icon={<Activity className="h-5 w-5" aria-hidden="true" />}
              title="No AI usage recorded"
              description="AI builder, scope check, and assistant calls will appear here."
            />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Timestamp</TableHead>
                    <TableHead>Lead / User</TableHead>
                    <TableHead>Feature</TableHead>
                    <TableHead>Tokens</TableHead>
                    <TableHead>Outcome</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell className="text-xs text-muted whitespace-nowrap">
                        {formatTimestamp(entry.createdAt)}
                      </TableCell>
                      <TableCell>
                        {entry.user ? (
                          <div>
                            <p className="font-medium text-ink">
                              {entry.user.name}
                            </p>
                            <p className="text-xs text-muted">
                              {entry.user.email}
                            </p>
                          </div>
                        ) : (
                          <span className="font-mono text-xs text-muted">
                            {entry.userId}
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="neutral">{entry.feature}</Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-ink">
                        {entry.tokens.toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          status={entry.success ? "READY" : "FAILED"}
                          label={entry.success ? "Success" : "Failed"}
                        />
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
        </>
      )}
    </div>
  );
}

export default function AdminUsagePage() {
  return (
    <Suspense fallback={<Skeleton className="h-80 w-full" />}>
      <AdminUsageContent />
    </Suspense>
  );
}
