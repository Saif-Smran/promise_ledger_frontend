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
  Plus,
} from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import type { PaginatedResult, ProjectSummary } from "@/lib/types";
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
import {
  HoverLift,
  PageTransition,
  StaggerItem,
  StaggerList,
} from "@/components/ui/motion";
import { StatCounter } from "@/components/ui/performative";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";

const PAGE_LIMIT = 10;

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function ProjectsListContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawPage = Number.parseInt(searchParams.get("page") ?? "1", 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;

  const projectsQuery = useQuery<PaginatedResult<ProjectSummary>>({
    queryKey: ["projects", { page, limit: PAGE_LIMIT }],
    queryFn: () =>
      api.get<PaginatedResult<ProjectSummary>>(
        `/projects?page=${page}&limit=${PAGE_LIMIT}`
      ),
  });

  function goToPage(nextPage: number) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", String(nextPage));
    router.push(`/app/projects?${params.toString()}`);
  }

  const items = projectsQuery.data?.items ?? [];
  const total = projectsQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));
  const activeCount = items.filter((p) => p.status === "ACTIVE").length;
  const leadCount = items.filter(
    (p) => (p.myRole ?? p.role) === "LEAD"
  ).length;

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,33,61,0.04)] sm:p-6">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-signature/20 bg-signature-tint text-signature">
            <FolderKanban className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              Projects
            </h1>
            <p className="mt-0.5 text-sm text-muted">
              Select a project ledger to manage sources, requirement drafts,
              tasks, and change requests.
            </p>
          </div>
        </div>

        <Link
          href="/app/projects/new"
          className={buttonVariants({ variant: "primary", size: "md" })}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>New project</span>
        </Link>
      </div>

      {!projectsQuery.isPending && !projectsQuery.isError && items.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <Card>
            <CardContent className="p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Total workspaces
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-ink tabular-nums">
                <StatCounter target={total} durationMs={450} />
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Active on page
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-approved tabular-nums">
                <StatCounter target={activeCount} durationMs={450} />
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Lead workspaces
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-signature tabular-nums">
                <StatCounter target={leadCount} durationMs={450} />
              </p>
            </CardContent>
          </Card>
        </div>
      ) : null}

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
                "Failed to fetch your projects."
              )}
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void projectsQuery.refetch()}
            >
              Retry
            </Button>
          </div>
        </Alert>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-5 w-5" aria-hidden="true" />}
          title="No projects yet"
          description="Create your first project to upload meeting notes, draft requirements, and invite your team or client."
          action={
            <Link
              href="/app/projects/new"
              className={buttonVariants({ variant: "primary", size: "md" })}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Create project</span>
            </Link>
          }
        />
      ) : (
        <>
          <StaggerList className="grid gap-4 sm:grid-cols-2">
            {items.map((project) => {
              const role = project.myRole ?? project.role;
              const href =
                role === "CLIENT"
                  ? `/client/projects/${project.id}/progress`
                  : `/app/projects/${project.id}/overview`;

              return (
                <StaggerItem key={project.id}>
                  <HoverLift className="h-full">
                    <Link href={href} className="group block h-full">
                      <Card className="h-full transition-colors group-hover:border-signature/50 group-hover:shadow-sm">
                        <CardHeader className="pb-3">
                          <div className="flex items-start justify-between gap-2">
                            <CardTitle className="group-hover:text-signature transition-colors">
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

                        <CardContent className="flex items-center justify-between gap-2 border-t border-border/80 pt-3 text-xs text-muted">
                          <div className="flex items-center gap-2">
                            {role ? <Badge variant="neutral">{role}</Badge> : null}
                            <span>Updated {formatShortDate(project.updatedAt)}</span>
                          </div>

                          <span className="inline-flex items-center gap-1 font-medium text-signature">
                            <span>{role === "CLIENT" ? "Client view" : "Open"}</span>
                            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                          </span>
                        </CardContent>
                      </Card>
                    </Link>
                  </HoverLift>
                </StaggerItem>
              );
            })}
          </StaggerList>

          {totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-border pt-4 text-sm">
              <p className="text-xs text-muted tabular-nums">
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
    </PageTransition>
  );
}

export default function AppProjectsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <Skeleton className="h-9 w-40" />
            <Skeleton className="h-10 w-32" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-36 w-full" />
            <Skeleton className="h-36 w-full" />
          </div>
        </div>
      }
    >
      <ProjectsListContent />
    </Suspense>
  );
}
