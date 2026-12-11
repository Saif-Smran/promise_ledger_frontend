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
  avatarUrl?: string | null;
}

export interface AppShellProps {
  user?: ShellUser | null;
  onLogout?: () => void;
  children: React.ReactNode;
}

function getUserInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/** Crisp avatar circle showing user photo or initials. */
export function UserAvatar({
  user,
  size = "sm",
}: {
  user: { name: string; avatarUrl?: string | null };
  size?: "sm" | "md";
}) {
  const avatarUrl = (user as { avatarUrl?: string | null })?.avatarUrl;
  const dims = size === "md" ? "h-9 w-9 text-xs" : "h-8 w-8 text-[11px]";

  if (avatarUrl) {
    return (
      <span
        className={cn(
          "relative inline-flex shrink-0 overflow-hidden rounded-full border border-border bg-surface-subtle",
          dims
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={avatarUrl}
          alt={user.name}
          className="h-full w-full object-cover"
        />
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full border border-signature/20 bg-signature-tint font-semibold tracking-tight text-signature",
        dims
      )}
    >
      {getUserInitials(user.name)}
    </span>
  );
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
              className="flex items-center gap-2.5 font-semibold tracking-tight text-ink"
            >
              <span
                aria-hidden="true"
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-ink text-xs font-bold text-white shadow-2xs ring-1 ring-ink/10"
              >
                PL
              </span>
              <span className="text-sm sm:text-base">PromiseLedger</span>
            </Link>

            <nav aria-label="Workspace navigation" className="flex items-center gap-1.5">
              <Link
                href="/app/projects"
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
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
                    "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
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
              <div className="flex items-center gap-2.5 rounded-full border border-border/70 bg-page/60 py-1 pl-1.5 pr-2.5 sm:pr-3">
                <UserAvatar user={user} />
                <div className="hidden text-left sm:block">
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-semibold leading-tight text-ink">
                      {user.name}
                    </p>
                    <StatusDot />
                  </div>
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
