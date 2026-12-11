"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CheckSquare,
  Compass,
  FileText,
  GitPullRequest,
  LayoutDashboard,
  ListChecks,
  Paperclip,
  Users,
} from "lucide-react";
import { cn } from "@/components/ui/cn";
import { StatusBadge } from "@/components/ui/status-badge";

export interface ProjectSidebarProps {
  projectId: string;
  projectName?: string;
  projectStatus?: string;
  children?: React.ReactNode;
}

const PROJECT_NAV_ITEMS = [
  { slug: "overview", label: "Overview", icon: LayoutDashboard },
  { slug: "members", label: "Members", icon: Users },
  { slug: "sources", label: "Sources", icon: Paperclip },
  { slug: "documents", label: "Documents", icon: FileText },
  { slug: "requirements", label: "Requirements", icon: ListChecks },
  { slug: "tasks", label: "Tasks", icon: CheckSquare },
  { slug: "requests", label: "Requests", icon: GitPullRequest },
  { slug: "scope-check", label: "Scope check", icon: Compass },
] as const;

/**
 * Responsive project navigation for /app/projects/[id]/*.
 * Horizontal scrollable tabs on mobile, vertical sidebar on desktop.
 * Can wrap page content directly via `children` or stand alone as navigation.
 */
export function ProjectSidebar({
  projectId,
  projectName,
  projectStatus,
  children,
}: ProjectSidebarProps) {
  const pathname = usePathname();
  const basePath = `/app/projects/${projectId}`;

  const navContent = (
    <aside className="w-full shrink-0 md:w-56">
      {projectName || projectStatus ? (
        <div className="mb-3 flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3.5 py-2.5 md:flex-col md:items-start">
          {projectName ? (
            <p className="truncate text-sm font-semibold text-ink">
              {projectName}
            </p>
          ) : null}
          {projectStatus ? <StatusBadge status={projectStatus} /> : null}
        </div>
      ) : null}

      <nav
        aria-label="Project sections"
        className="flex gap-1 overflow-x-auto pb-2 md:flex-col md:overflow-visible md:pb-0"
      >
        {PROJECT_NAV_ITEMS.map((item) => {
          const href = `${basePath}/${item.slug}`;
          const isActive =
            pathname === href || pathname.startsWith(`${href}/`);
          const Icon = item.icon;

          return (
            <Link
              key={item.slug}
              href={href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "inline-flex shrink-0 items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap",
                isActive
                  ? "bg-surface text-signature border border-border shadow-2xs"
                  : "text-muted hover:bg-surface-subtle hover:text-ink border border-transparent"
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0",
                  isActive ? "text-signature" : "text-muted"
                )}
                aria-hidden="true"
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );

  if (!children) {
    return navContent;
  }

  return (
    <div className="flex flex-col gap-6 md:flex-row md:items-start">
      {navContent}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
