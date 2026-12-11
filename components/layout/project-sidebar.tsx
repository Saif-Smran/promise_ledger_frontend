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
  MessageCircle,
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

const PROJECT_NAV_GROUPS = [
  {
    label: "Workspace",
    items: [
      { slug: "overview", label: "Overview", icon: LayoutDashboard },
      { slug: "members", label: "Members", icon: Users },
      { slug: "messages", label: "Messages", icon: MessageCircle },
    ],
  },
  {
    label: "Scope Ledger",
    items: [
      { slug: "sources", label: "Sources", icon: Paperclip },
      { slug: "documents", label: "Documents", icon: FileText },
      { slug: "requirements", label: "Requirements", icon: ListChecks },
    ],
  },
  {
    label: "Execution",
    items: [
      { slug: "tasks", label: "Tasks", icon: CheckSquare },
      { slug: "requests", label: "Requests", icon: GitPullRequest },
      { slug: "scope-check", label: "Scope check", icon: Compass },
    ],
  },
] as const;

/**
 * Responsive Linear-style grouped project navigation for /app/projects/[id]/*.
 * Horizontal scrollable tabs on mobile, grouped 248px sidebar on desktop.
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
    <aside className="w-full shrink-0 md:w-[248px]">
      {projectName || projectStatus ? (
        <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3.5 py-3 shadow-[0_1px_2px_rgba(20,33,61,0.04)] md:flex-col md:items-start">
          {projectName ? (
            <p className="truncate text-sm font-semibold tracking-tight text-ink">
              {projectName}
            </p>
          ) : null}
          {projectStatus ? <StatusBadge status={projectStatus} /> : null}
        </div>
      ) : null}

      <nav
        aria-label="Project sections"
        className="flex gap-1 overflow-x-auto pb-2 md:flex-col md:gap-4 md:overflow-visible md:pb-0"
      >
        {PROJECT_NAV_GROUPS.map((group) => (
          <div
            key={group.label}
            className="flex shrink-0 gap-1 md:flex-col md:gap-0.5"
          >
            <p className="hidden px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted/80 md:block">
              {group.label}
            </p>
            {group.items.map((item) => {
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
                    "relative inline-flex shrink-0 items-center gap-2.5 rounded-lg border px-3 py-2 text-sm font-medium transition-all duration-150 whitespace-nowrap",
                    isActive
                      ? "bg-surface text-signature border-border shadow-xs"
                      : "border-transparent text-muted hover:bg-surface-subtle/80 hover:text-ink"
                  )}
                >
                  {isActive ? (
                    <span
                      aria-hidden="true"
                      className="hidden md:block absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-signature"
                    />
                  ) : null}
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors",
                      isActive ? "text-signature" : "text-muted"
                    )}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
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
