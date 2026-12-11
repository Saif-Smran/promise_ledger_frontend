"use client";

import * as React from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
} from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import type { PaginatedResult, ProjectSummary } from "@/lib/types";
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
import {
  HoverLift,
  PageTransition,
  StaggerItem,
  StaggerList,
} from "@/components/ui/motion";
import { StatCounter } from "@/components/ui/performative";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatShortDate } from "@/components/client/format";

const PAGE_LIMIT = 10;

function ClientProjectsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawPage = Number.parseInt(searchParams.get("page") ?? "1", 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;

  const projectsQuery = useQuery<PaginatedResult<ProjectSummary>>({
    queryKey: ["projects", "client", { page, limit: PAGE_LIMIT }],
    queryFn: () =>
      api.get<PaginatedResult<ProjectSummary>>(
        `/projects?page=${page}&limit=${PAGE_LIMIT}`
      ),
  });

  function goToPage(nextPage: number) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", String(nextPage));
    router.push(`/client/projects?${params.toString()}`);
  }

  const allItems = projectsQuery.data?.items ?? [];
  const clientProjects = allItems.filter(
    (project) => (project.myRole ?? project.role) === "CLIENT"
  );
  const total = projectsQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,33,61,0.04)] sm:p-6">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-signature/20 bg-signature-tint text-signature">
            <FolderKanban className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">
              Your Projects
            </h1>
            <p className="mt-0.5 text-sm text-muted leading-relaxed">
              Review approved requirements, sign documents, submit new feature
              requests, and check delivery status.
            </p>
          </div>
        </div>

        {!projectsQuery.isPending && !projectsQuery.isError && clientProjects.length > 0 ? (
          <div className="rounded-lg border border-border bg-page px-3.5 py-2 text-right">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              Active portals
            </p>
            <p className="text-lg font-semibold text-ink tabular-nums">
              <StatCounter target={clientProjects.length} durationMs={450} />
            </p>
          </div>
        ) : null}
      </div>

      {projectsQuery.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-36 w-full" />
          ))}
        </div>
      ) : projectsQuery.isError ? (
        <Alert variant="danger" title="Unable to load projects">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {getErrorMessage(
                projectsQuery.error,
                "Failed to load your client projects."
              )}
            </span>
            <Button
              variant="secondary"
              size="sm"
              className="min-h-[40px]"
              onClick={() => void projectsQuery.refetch()}
            >
              Retry
            </Button>
          </div>
        </Alert>
      ) : clientProjects.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-5 w-5" aria-hidden="true" />}
          title="No client projects yet"
          description={
            allItems.length > 0
              ? "Your current projects belong to the team workspace rather than the client portal."
              : "You have not been invited to any projects as a client yet. Ask your project lead for an invite link."
          }
          action={
            allItems.length > 0 ? (
              <Link
                href="/app/projects"
                className={buttonVariants({
                  variant: "secondary",
                  size: "md",
                })}
              >
                Open team workspace
              </Link>
            ) : undefined
          }
        />
      ) : (
        <>
          <StaggerList className="grid gap-4 sm:grid-cols-2">
            {clientProjects.map((project) => (
              <StaggerItem key={project.id}>
                <HoverLift className="h-full">
                  <Link
                    href={`/client/projects/${project.id}/progress`}
                    className="group block h-full"
                  >
                    <Card className="h-full transition-colors group-hover:border-signature/50 group-hover:shadow-sm">
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between gap-3">
                          <CardTitle className="text-base group-hover:text-signature transition-colors">
                            {project.name}
                          </CardTitle>
                          <StatusBadge status={project.status} />
                        </div>
                        {project.description ? (
                          <CardDescription className="line-clamp-2">
                            {project.description}
                          </CardDescription>
                        ) : (
                          <CardDescription className="italic">
                            No description provided.
                          </CardDescription>
                        )}
                      </CardHeader>

                      <CardContent className="flex min-h-[48px] items-center justify-between gap-2 border-t border-border/80 pt-3 text-xs text-muted">
                        <span>Updated {formatShortDate(project.updatedAt)}</span>
                        <span className="inline-flex items-center gap-1.5 font-semibold text-signature">
                          <span>Open portal</span>
                          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                        </span>
                      </CardContent>
                    </Card>
                  </Link>
                </HoverLift>
              </StaggerItem>
            ))}
          </StaggerList>

          {totalPages > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-sm">
              <p className="text-xs text-muted tabular-nums">
                Page {page} of {totalPages}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="md"
                  className="min-h-[44px]"
                  disabled={page <= 1}
                  onClick={() => goToPage(page - 1)}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Previous</span>
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  className="min-h-[44px]"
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
    </PageTransition>
  );
}

export default function ClientProjectsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <div className="space-y-2">
            <Skeleton className="h-8 w-44" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-36 w-full" />
            <Skeleton className="h-36 w-full" />
          </div>
        </div>
      }
    >
      <ClientProjectsContent />
    </Suspense>
  );
}
