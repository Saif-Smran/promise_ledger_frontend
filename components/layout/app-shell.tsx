"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FolderKanban, LogOut, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/components/ui/cn";
import { StatusDot } from "@/components/ui/performative";

export interface ShellUser {
  name: string;
  email: string;
  platformRole: string;
}

export interface AppShellProps {
  user?: ShellUser | null;
  onLogout?: () => void;
  children: React.ReactNode;
}

/**
 * Primary workspace shell for team members (/app/*).
 * Accepts optional user and logout callback so routes can wire auth cleanly.
 */
export function AppShell({ user, onLogout, children }: AppShellProps) {
  const pathname = usePathname();
  const isProjectsActive = pathname.startsWith("/app/projects");

  return (
    <div className="min-h-screen flex flex-col bg-page text-ink">
      <header className="sticky top-0 z-30 border-b border-border/80 bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              href="/app/projects"
              className="flex items-center gap-2 font-semibold tracking-tight text-ink"
            >
              <span
                aria-hidden="true"
                className="flex h-7 w-7 items-center justify-center rounded-md bg-ink text-xs font-bold text-white"
              >
                PL
              </span>
              <span className="text-sm sm:text-base">PromiseLedger</span>
            </Link>

            <nav aria-label="Workspace navigation" className="flex items-center gap-1">
              <Link
                href="/app/projects"
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  isProjectsActive
                    ? "bg-signature-tint text-signature"
                    : "text-muted hover:bg-surface-subtle hover:text-ink"
                )}
              >
                <FolderKanban className="h-4 w-4" aria-hidden="true" />
                <span>Projects</span>
              </Link>

              {user?.platformRole === "ADMIN" ? (
                <Link
                  href="/admin/users"
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                    pathname.startsWith("/admin")
                      ? "bg-signature-tint text-signature"
                      : "text-muted hover:bg-surface-subtle hover:text-ink"
                  )}
                >
                  <Shield className="h-4 w-4" aria-hidden="true" />
                  <span>Admin</span>
                </Link>
              ) : null}
            </nav>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {user ? (
              <div className="flex items-center gap-2">
                <StatusDot className="hidden sm:inline-block" />
                <div className="hidden text-right sm:block">
                  <p className="text-xs font-semibold leading-tight text-ink">
                    {user.name}
                  </p>
                  <p className="text-[11px] leading-tight text-muted">
                    {user.email}
                  </p>
                </div>
                <Badge variant="neutral" className="hidden md:inline-flex">
                  {user.platformRole}
                </Badge>
              </div>
            ) : null}

            {onLogout ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={onLogout}
                aria-label="Sign out"
                className="text-muted hover:text-ink"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            ) : null}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {children}
      </main>
    </div>
  );
}
