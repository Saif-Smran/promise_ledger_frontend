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
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">
          Your Projects
        </h1>
        <p className="mt-1 text-sm text-muted leading-relaxed">
          Review approved requirements, sign documents, submit new feature
          requests, and check delivery status.
        </p>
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
          <div className="grid gap-4 sm:grid-cols-2">
            {clientProjects.map((project) => (
              <Link
                key={project.id}
                href={`/client/projects/${project.id}/progress`}
                className="group block"
              >
                <Card className="h-full transition-colors group-hover:border-signature/50">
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

                  <CardContent className="flex min-h-[48px] items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted">
                    <span>Updated {formatShortDate(project.updatedAt)}</span>
                    <span className="inline-flex items-center gap-1.5 font-semibold text-signature">
                      <span>Open portal</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </CardContent>
                </Card>
              </Link>
            ))}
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
    </div>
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
