"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FileText,
  FolderKanban,
  GitPullRequest,
  LogOut,
  MessageCircle,
  MessageSquareText,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { StatusDot } from "@/components/ui/performative";
import { UserAvatar, type ShellUser } from "./app-shell";

export interface ClientShellProps {
  user?: ShellUser | null;
  onLogout?: () => void;
  /** When provided, renders client project section tabs with mobile-first touch targets. */
  projectId?: string;
  projectName?: string;
  children: React.ReactNode;
}

const CLIENT_PROJECT_TABS = [
  { slug: "progress", label: "Progress", icon: TrendingUp },
  { slug: "documents", label: "Documents", icon: FileText },
  { slug: "requests", label: "Requests", icon: GitPullRequest },
  { slug: "messages", label: "Messages", icon: MessageCircle },
  { slug: "assistant", label: "Assistant", icon: MessageSquareText },
] as const;

/**
 * Mobile-first portal shell for client stakeholders (/client/*).
 * Uses generous touch targets (44px+) and calm editorial spacing.
 */
export function ClientShell({
  user,
  onLogout,
  projectId,
  projectName,
  children,
}: ClientShellProps) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen flex flex-col bg-page text-ink">
      <header className="sticky top-0 z-30 border-b border-border/80 bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex min-h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-4">
            <Link
              href="/client/projects"
              className="flex min-h-[44px] items-center gap-2.5 font-semibold tracking-tight text-ink"
            >
              <span
                aria-hidden="true"
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-ink text-xs font-bold text-white shadow-2xs ring-1 ring-ink/10"
              >
                PL
              </span>
              <span className="text-sm sm:text-base">PromiseLedger</span>
            </Link>

            <Link
              href="/client/projects"
              className={cn(
                "inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors",
                pathname === "/client/projects"
                  ? "bg-signature-tint text-signature"
                  : "text-muted hover:bg-surface-subtle hover:text-ink"
              )}
            >
              <FolderKanban className="h-4 w-4" aria-hidden="true" />
              <span>Projects</span>
            </Link>
          </div>

          <div className="flex items-center gap-2.5">
            {user ? (
              <div className="hidden items-center gap-2 rounded-full border border-border/70 bg-page/60 py-1 pl-1.5 pr-3 sm:flex">
                <UserAvatar user={user} />
                <div className="text-left">
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-semibold leading-tight text-ink">
                      {user.name}
                    </p>
                    <StatusDot />
                  </div>
                  <p className="text-[11px] leading-tight text-muted">
                    Client portal
                  </p>
                </div>
              </div>
            ) : null}

            {onLogout ? (
              <Button
                variant="ghost"
                size="md"
                onClick={onLogout}
                aria-label="Sign out"
                className="min-h-[44px] text-muted hover:text-ink"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            ) : null}
          </div>
        </div>

        {projectId ? (
          <div className="border-t border-border/80 bg-surface">
            <div className="mx-auto flex max-w-5xl flex-col gap-1 px-4 py-2 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              {projectName ? (
                <p className="truncate text-xs font-semibold uppercase tracking-wider text-muted">
                  {projectName}
                </p>
              ) : null}
              <nav
                aria-label="Client project navigation"
                className="flex items-center gap-1 overflow-x-auto"
              >
                {CLIENT_PROJECT_TABS.map((tab) => {
                  const href = `/client/projects/${projectId}/${tab.slug}`;
                  const isActive =
                    pathname === href || pathname.startsWith(`${href}/`);
                  const Icon = tab.icon;

                  return (
                    <Link
                      key={tab.slug}
                      href={href}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-lg px-3.5 text-sm font-medium transition-colors whitespace-nowrap",
                        isActive
                          ? "bg-signature-tint text-signature shadow-2xs"
                          : "text-muted hover:bg-surface-subtle hover:text-ink"
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{tab.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
          </div>
        ) : null}
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6">
        {children}
      </main>
    </div>
  );
}
