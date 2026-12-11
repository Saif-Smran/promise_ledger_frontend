"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  FolderKanban,
  LogOut,
  ScrollText,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/components/ui/cn";
import { StatusDot } from "@/components/ui/performative";
import type { ShellUser } from "./app-shell";

export interface AdminShellProps {
  user?: ShellUser | null;
  onLogout?: () => void;
  children: React.ReactNode;
}

const ADMIN_NAV_ITEMS = [
  { slug: "users", label: "Users", icon: Users },
  { slug: "projects", label: "Projects", icon: FolderKanban },
  { slug: "usage", label: "AI usage", icon: Activity },
  { slug: "audit", label: "Audit log", icon: ScrollText },
] as const;

/**
 * Platform administration shell (/admin/*).
 * Note: Per product rules, admin views surface summaries, limits, and audit metadata only.
 */
export function AdminShell({ user, onLogout, children }: AdminShellProps) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen flex flex-col bg-page text-ink">
      <header className="sticky top-0 z-30 border-b border-border/80 bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/admin/users"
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
            <Badge variant="signature">Admin</Badge>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {user ? (
              <div className="hidden items-center gap-2 sm:flex">
                <StatusDot />
                <div className="text-right">
                  <p className="text-xs font-semibold leading-tight text-ink">
                    {user.name}
                  </p>
                  <p className="text-[11px] leading-tight text-muted">
                    {user.email}
                  </p>
                </div>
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

      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 md:flex-row md:items-start">
        <aside className="w-full shrink-0 md:w-52">
          <nav
            aria-label="Admin sections"
            className="flex gap-1 overflow-x-auto pb-2 md:flex-col md:overflow-visible md:pb-0"
          >
            {ADMIN_NAV_ITEMS.map((item) => {
              const href = `/admin/${item.slug}`;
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

        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
