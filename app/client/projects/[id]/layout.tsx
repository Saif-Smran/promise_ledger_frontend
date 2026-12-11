"use client";

import * as React from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  FileText,
  GitPullRequest,
  MessageCircle,
  MessageSquareText,
  TrendingUp,
} from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import type { ProjectSummary } from "@/lib/types";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { unwrapEntity } from "@/components/client/format";

type ProjectDetailResponse = ProjectSummary | { project: ProjectSummary };

const CLIENT_TABS = [
  { slug: "progress", label: "Progress", icon: TrendingUp },
  { slug: "documents", label: "Documents", icon: FileText },
  { slug: "requests", label: "Requests", icon: GitPullRequest },
  { slug: "messages", label: "Messages", icon: MessageCircle },
  { slug: "assistant", label: "Assistant", icon: MessageSquareText },
] as const;

function ClientProjectLayoutContent({
  children,
}: {
  children: React.ReactNode;
}) {
  const params = useParams<{ id: string }>();
  const pathname = usePathname();
  const projectId = params?.id ?? "";

  const projectQuery = useQuery<ProjectSummary>({
    queryKey: ["project", projectId],
    queryFn: async () => {
      const res = await api.get<ProjectDetailResponse>(
        `/projects/${encodeURIComponent(projectId)}`
      );
      const resolved = unwrapEntity(res, "project");
      if (!resolved) {
        throw new Error("Project payload missing");
      }
      return resolved;
    },
    enabled: Boolean(projectId),
  });

  if (projectQuery.isPending) {
    return (
      <div className="space-y-5">
        <div className="space-y-3 rounded-lg border border-border bg-surface p-4">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-7 w-56 max-w-full" />
          <div className="flex gap-2 overflow-hidden pt-1">
            <Skeleton className="h-11 w-24 shrink-0" />
            <Skeleton className="h-11 w-28 shrink-0" />
            <Skeleton className="h-11 w-24 shrink-0" />
            <Skeleton className="h-11 w-24 shrink-0" />
          </div>
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (projectQuery.isError || !projectQuery.data) {
    return (
      <div className="mx-auto max-w-xl space-y-4 py-6">
        <Alert variant="danger" title="Project unavailable">
          {getErrorMessage(
            projectQuery.error,
            "You do not have access to this project or it does not exist."
          )}
        </Alert>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/client/projects"
            className={buttonVariants({
              variant: "secondary",
              size: "md",
              className: "min-h-[44px]",
            })}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to projects</span>
          </Link>
          <Button
            variant="ghost"
            className="min-h-[44px]"
            onClick={() => void projectQuery.refetch()}
          >
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const project = projectQuery.data;

  return (
    <div className="space-y-6">
      <section
        aria-label="Project overview and navigation"
        className="rounded-xl border border-border bg-surface shadow-[0_1px_2px_rgba(20,33,61,0.04)]"
      >
        <div className="flex flex-col gap-3 px-4 py-4 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
              href="/client/projects"
              className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-muted hover:text-ink transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>All projects</span>
            </Link>
            <StatusBadge status={project.status} />
          </div>

          <div className="space-y-1">
            <h1 className="text-lg font-semibold tracking-tight text-ink sm:text-xl">
              {project.name}
            </h1>
            {project.description ? (
              <p className="text-sm text-muted leading-relaxed">
                {project.description}
              </p>
            ) : null}
          </div>
        </div>

        <nav
          aria-label="Client project sections"
          className="flex items-center gap-1 overflow-x-auto border-t border-border/80 bg-page/40 px-2 py-1.5 sm:px-4"
        >
          {CLIENT_TABS.map((tab) => {
            const href = `/client/projects/${project.id}/${tab.slug}`;
            const isActive =
              pathname === href || pathname.startsWith(`${href}/`);
            const Icon = tab.icon;

            return (
              <Link
                key={tab.slug}
                href={href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-lg px-3.5 text-sm font-medium transition-all duration-150 whitespace-nowrap",
                  isActive
                    ? "bg-surface text-signature border border-border shadow-2xs"
                    : "border border-transparent text-muted hover:bg-surface-subtle hover:text-ink"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </nav>
      </section>

      {project.status === "ARCHIVED" ? (
        <Alert variant="warning" title="Archived project">
          This project is archived. Records remain readable, while new
          decisions, acceptance actions, and requests are paused.
        </Alert>
      ) : null}

      <div>{children}</div>
    </div>
  );
}

export default function ClientProjectLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <ClientProjectLayoutContent>{children}</ClientProjectLayoutContent>
    </Suspense>
  );
}
