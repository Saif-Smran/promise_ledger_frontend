"use client";

import * as React from "react";
import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, FolderKanban } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import type {
  AdminProjectItem,
  PaginatedResult,
  ProjectStatus,
} from "@/lib/types";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageTransition } from "@/components/ui/motion";
import { StatCounter } from "@/components/ui/performative";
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
import { useToast } from "@/components/ui/toast";

const PAGE_LIMIT = 20;

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function AdminProjectsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const rawPage = Number.parseInt(searchParams.get("page") ?? "1", 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;

  const projectsQuery = useQuery<PaginatedResult<AdminProjectItem>>({
    queryKey: ["admin", "projects", { page, limit: PAGE_LIMIT }],
    queryFn: () =>
      api.get<PaginatedResult<AdminProjectItem>>(
        `/admin/projects?page=${page}&limit=${PAGE_LIMIT}`
      ),
  });

  const toggleStatusMutation = useMutation({
    mutationFn: ({
      projectId,
      status,
    }: {
      projectId: string;
      status: ProjectStatus;
    }) => api.patch<AdminProjectItem>(`/admin/projects/${projectId}`, { status }),
    onSuccess: async (_updated, variables) => {
      await queryClient.invalidateQueries({ queryKey: ["admin", "projects"] });
      toast({
        title:
          variables.status === "ARCHIVED"
            ? "Project archived"
            : "Project restored",
        description:
          variables.status === "ARCHIVED"
            ? "Project is now archived."
            : "Project has been set back to active.",
        variant: "success",
      });
    },
    onError: (err) => {
      toast({
        title: "Action failed",
        description: getErrorMessage(err, "Unable to update project status."),
        variant: "danger",
      });
    },
  });

  function goToPage(nextPage: number) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", String(nextPage));
    router.push(`/admin/projects?${params.toString()}`);
  }

  const items = projectsQuery.data?.items ?? [];
  const total = projectsQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));
  const activeCount = items.filter((p) => p.status === "ACTIVE").length;
  const archivedCount = items.filter((p) => p.status === "ARCHIVED").length;

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,33,61,0.04)] sm:p-6">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-signature/20 bg-signature-tint text-signature">
            <FolderKanban className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              Project summaries
            </h1>
            <p className="mt-0.5 text-sm text-muted">
              Oversee active and archived workspaces across the platform.
            </p>
          </div>
        </div>
      </div>

      {!projectsQuery.isPending && !projectsQuery.isError && total > 0 ? (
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
                Active (page)
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-approved tabular-nums">
                <StatCounter target={activeCount} durationMs={450} />
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Archived (page)
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-muted tabular-nums">
                <StatCounter target={archivedCount} durationMs={450} />
              </p>
            </CardContent>
          </Card>
        </div>
      ) : null}

      <Alert variant="info" title="Content privacy boundary">
        Administrators view project metadata and status only. Uploaded sources,
        documents, feature requests, and client chats are not exposed here.
      </Alert>

      {projectsQuery.isPending ? (
        <Skeleton className="h-72 w-full" />
      ) : projectsQuery.isError ? (
        <Alert variant="danger" title="Unable to load projects">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {getErrorMessage(
                projectsQuery.error,
                "Failed to fetch project summaries."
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
          title="No projects found"
          description="Projects created by team leads will appear here."
        />
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Project</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Members</TableHead>
                <TableHead>Requirements</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((project) => {
                const isUpdating =
                  toggleStatusMutation.isPending &&
                  toggleStatusMutation.variables?.projectId === project.id;
                const nextStatus: ProjectStatus =
                  project.status === "ACTIVE" ? "ARCHIVED" : "ACTIVE";

                return (
                  <TableRow key={project.id}>
                    <TableCell>
                      <div className="max-w-md">
                        <p className="font-medium text-ink">{project.name}</p>
                        {project.description ? (
                          <p className="line-clamp-1 text-xs text-muted">
                            {project.description}
                          </p>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={project.status} />
                    </TableCell>
                    <TableCell className="text-xs text-muted">
                      {project._count?.members ?? "—"}
                    </TableCell>
                    <TableCell className="text-xs text-muted">
                      {project._count?.requirements ?? "—"}
                    </TableCell>
                    <TableCell className="text-xs text-muted whitespace-nowrap">
                      {formatDate(project.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant={
                          project.status === "ACTIVE"
                            ? "secondary"
                            : "approved"
                        }
                        isLoading={isUpdating}
                        onClick={() =>
                          toggleStatusMutation.mutate({
                            projectId: project.id,
                            status: nextStatus,
                          })
                        }
                      >
                        {project.status === "ACTIVE"
                          ? "Archive"
                          : "Unarchive"}
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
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
    </PageTransition>
  );
}

export default function AdminProjectsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-80 w-full" />}>
      <AdminProjectsContent />
    </Suspense>
  );
}
