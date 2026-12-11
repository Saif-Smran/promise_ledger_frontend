import * as React from "react";
import { Badge, type badgeVariants } from "./badge";
import { type VariantProps } from "class-variance-authority";
import { cn } from "./cn";

type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>;

interface StatusMeta {
  label: string;
  variant: BadgeVariant;
  dotClass: string;
}

const STATUS_MAP: Record<string, StatusMeta> = {
  // User & Project
  PENDING: { label: "Pending", variant: "attention", dotClass: "bg-attention" },
  ACTIVE: { label: "Active", variant: "approved", dotClass: "bg-approved" },
  SUSPENDED: { label: "Suspended", variant: "danger", dotClass: "bg-danger" },
  ARCHIVED: { label: "Archived", variant: "muted", dotClass: "bg-muted" },

  // Source
  QUEUED: { label: "Queued", variant: "muted", dotClass: "bg-muted" },
  PROCESSING: { label: "Processing", variant: "signature", dotClass: "bg-signature" },
  READY: { label: "Ready", variant: "approved", dotClass: "bg-approved" },
  FAILED: { label: "Failed", variant: "danger", dotClass: "bg-danger" },

  // Document
  DRAFT: { label: "Draft", variant: "neutral", dotClass: "bg-ink/60" },
  SENT: { label: "Sent to client", variant: "signature", dotClass: "bg-signature" },
  CHANGES_REQUESTED: { label: "Changes requested", variant: "attention", dotClass: "bg-attention" },
  APPROVED: { label: "Approved", variant: "approved", dotClass: "bg-approved" },

  // Requirement delivery
  DELIVERED: { label: "Delivered", variant: "signature", dotClass: "bg-signature" },
  ACCEPTED: { label: "Accepted", variant: "approved", dotClass: "bg-approved" },
  ISSUE_REPORTED: { label: "Issue reported", variant: "danger", dotClass: "bg-danger" },

  // Task
  TODO: { label: "To do", variant: "neutral", dotClass: "bg-ink/50" },
  IN_PROGRESS: { label: "In progress", variant: "signature", dotClass: "bg-signature" },
  REVIEW: { label: "In review", variant: "attention", dotClass: "bg-attention" },
  DONE: { label: "Done", variant: "approved", dotClass: "bg-approved" },
  BLOCKED: { label: "Blocked", variant: "danger", dotClass: "bg-danger" },
  NEEDS_REVIEW: { label: "Needs review", variant: "attention", dotClass: "bg-attention" },
  "NEEDS REVIEW": { label: "Needs review", variant: "attention", dotClass: "bg-attention" },

  // Feature request
  UNDER_REVIEW: { label: "Under review", variant: "signature", dotClass: "bg-signature" },
  NEEDS_INFO: { label: "Needs info", variant: "attention", dotClass: "bg-attention" },
  AWAITING_CLIENT_APPROVAL: {
    label: "Awaiting client approval",
    variant: "attention",
    dotClass: "bg-attention",
  },
  DECLINED: { label: "Declined", variant: "danger", dotClass: "bg-danger" },
  DEFERRED: { label: "Deferred", variant: "muted", dotClass: "bg-muted" },
  REJECTED: { label: "Rejected", variant: "danger", dotClass: "bg-danger" },

  // Scope check verdicts (also COVERED shared with feature request)
  COVERED: { label: "Covered", variant: "approved", dotClass: "bg-approved" },
  NEW: { label: "New scope", variant: "signature", dotClass: "bg-signature" },
  CONFLICT: { label: "Conflict", variant: "danger", dotClass: "bg-danger" },
  UNCLEAR: { label: "Unclear", variant: "attention", dotClass: "bg-attention" },
};

export interface StatusBadgeProps
  extends React.HTMLAttributes<HTMLSpanElement> {
  status: string;
  /** Optional custom label override while keeping semantic status styling. */
  label?: string;
}

/**
 * Renders a status indicator with explicit human-readable text alongside
 * subtle tint and border styling. Never relies on color alone.
 */
export function StatusBadge({
  status,
  label,
  className,
  ...props
}: StatusBadgeProps) {
  const normalized = status.trim().toUpperCase();
  const meta = STATUS_MAP[normalized] ?? {
    label: normalized
      .replace(/_/g, " ")
      .toLowerCase()
      .replace(/^\w/, (c) => c.toUpperCase()),
    variant: "neutral" as BadgeVariant,
    dotClass: "bg-ink/60",
  };

  return (
    <Badge
      variant={meta.variant}
      className={cn("font-medium", className)}
      {...props}
    >
      <span
        aria-hidden="true"
        className={cn("h-1.5 w-1.5 shrink-0 rounded-full", meta.dotClass)}
      />
      <span>{label ?? meta.label}</span>
    </Badge>
  );
}
