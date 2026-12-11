"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ChevronLeft, ChevronRight } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import type { ProjectRole, ProjectSummary } from "@/lib/types";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

type ProjectDetailResponse = ProjectSummary | { project: ProjectSummary };

/** Fetches and unwraps project summary + current user's role in the project. */
export function useProjectDetail(projectId: string) {
  const query = useQuery<ProjectSummary>({
    queryKey: ["project", projectId],
    queryFn: async () => {
      const res = await api.get<ProjectDetailResponse>(
        `/projects/${encodeURIComponent(projectId)}`
      );
      return "project" in res ? res.project : res;
    },
    enabled: Boolean(projectId),
  });

  const project = query.data;
  const myRole: ProjectRole | undefined = project
    ? (project.myRole ?? project.role)
    : undefined;

  return {
    project,
    myRole,
    isLead: myRole === "LEAD",
    isDeveloper: myRole === "DEVELOPER",
    isTeamMember: myRole === "LEAD" || myRole === "DEVELOPER",
    isArchived: project?.status === "ARCHIVED",
    query,
  };
}

/** Formats an ISO date string into a concise human-readable date. */
export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** Formats an ISO timestamp into date + short time. */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Formats a numeric or decimal-string BDT cost cleanly. */
export function formatBdt(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return String(value);
  return `BDT ${num.toLocaleString("en-US", {
    maximumFractionDigits: 2,
  })}`;
}

/** Converts an ISO date or date string to YYYY-MM-DD for `<input type="date">`. */
export function toDateInputValue(value: string | null | undefined): string {
  if (!value) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

/** Standard error alert with a Retry action button. */
export function QueryErrorAlert({
  title,
  error,
  fallback,
  onRetry,
}: {
  title: string;
  error: unknown;
  fallback: string;
  onRetry: () => void;
}) {
  return (
    <Alert variant="danger" title={title}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span>{getErrorMessage(error, fallback)}</span>
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Retry
        </Button>
      </div>
    </Alert>
  );
}

/** Banner displayed when a project is archived and mutations are locked. */
export function ArchivedProjectNotice() {
  return (
    <Alert variant="warning" title="Project archived">
      <span className="inline-flex items-center gap-1.5">
        <AlertTriangle className="h-3.5 w-3.5 text-attention" aria-hidden="true" />
        This project is archived. Records are read-only and cannot be modified.
      </span>
    </Alert>
  );
}

/** Accessible pagination bar for URL-synced list views. */
export function PaginationBar({
  page,
  limit,
  total,
  onPageChange,
}: {
  page: number;
  limit: number;
  total: number;
  onPageChange: (nextPage: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  if (total <= limit && page === 1) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted">
      <span>
        Page <strong className="text-ink">{page}</strong> of{" "}
        <strong className="text-ink">{totalPages}</strong> ({total} total)
      </span>
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          <span>Previous</span>
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
        >
          <span>Next</span>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
