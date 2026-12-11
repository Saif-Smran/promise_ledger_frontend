"use client";

import * as React from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import type { ProjectSummary } from "@/lib/types";
import { ProjectSidebar } from "@/components/layout/project-sidebar";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

type ProjectDetailResponse = ProjectSummary | { project: ProjectSummary };

function unwrapProject(
  data: ProjectDetailResponse | undefined
): ProjectSummary | undefined {
  if (!data) return undefined;
  return "project" in data ? data.project : data;
}

function ProjectDetailLayoutContent({
  children,
}: {
  children: React.ReactNode;
}) {
  const params = useParams<{ id: string }>();
  const projectId = params?.id ?? "";
  const router = useRouter();

  const projectQuery = useQuery<ProjectSummary>({
    queryKey: ["project", projectId],
    queryFn: async () => {
      const res = await api.get<ProjectDetailResponse>(
        `/projects/${encodeURIComponent(projectId)}`
      );
      const resolved = unwrapProject(res);
      if (!resolved) {
        throw new Error("Project payload missing");
      }
      return resolved;
    },
    enabled: Boolean(projectId),
  });

  const project = projectQuery.data;
  const myRole = project ? (project.myRole ?? project.role) : undefined;

  React.useEffect(() => {
    if (myRole === "CLIENT" && projectId) {
      router.replace(`/client/projects/${projectId}/progress`);
    }
  }, [myRole, projectId, router]);

  if (projectQuery.isPending || myRole === "CLIENT") {
    return (
      <div className="flex flex-col gap-6 md:flex-row md:items-start">
        <div className="w-full shrink-0 space-y-2 md:w-56">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
        </div>
        <div className="min-w-0 flex-1 space-y-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  if (projectQuery.isError || !project) {
    return (
      <div className="mx-auto max-w-xl space-y-4 py-8">
        <Alert variant="danger" title="Project unavailable">
          {getErrorMessage(
            projectQuery.error,
            "You do not have access to this project or it does not exist."
          )}
        </Alert>
        <div className="flex items-center gap-3">
          <Link
            href="/app/projects"
            className={buttonVariants({ variant: "secondary", size: "md" })}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to projects</span>
          </Link>
          <Button
            variant="ghost"
            onClick={() => void projectQuery.refetch()}
          >
            Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <ProjectSidebar
      projectId={project.id}
      projectName={project.name}
      projectStatus={project.status}
    >
      {children}
    </ProjectSidebar>
  );
}

export default function ProjectDetailLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6 md:flex-row md:items-start">
          <div className="w-full shrink-0 space-y-2 md:w-56">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
          <div className="min-w-0 flex-1 space-y-4">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        </div>
      }
    >
      <ProjectDetailLayoutContent>{children}</ProjectDetailLayoutContent>
    </Suspense>
  );
}
