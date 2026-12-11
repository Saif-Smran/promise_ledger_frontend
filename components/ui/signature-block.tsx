import * as React from "react";
import { ShieldCheck } from "lucide-react";
import { cn } from "./cn";

export interface SignatureBlockProps {
  approverName: string;
  approvedAt: string | Date;
  revision: number | string;
  hash: string;
  className?: string;
  /** Optional compact variant for inline cards and landing showcase. */
  compact?: boolean;
}

function formatApprovalDate(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) {
    return String(value);
  }
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/**
 * Crisp ledger stamp card recording who approved a document or change,
 * when it was signed, which revision, and the immutable SHA-256 digest.
 */
export function SignatureBlock({
  approverName,
  approvedAt,
  revision,
  hash,
  className,
  compact = false,
}: SignatureBlockProps) {
  const shortHash = hash.slice(0, 12);
  const formattedDate = formatApprovalDate(approvedAt);

  return (
    <div
      className={cn(
        "rounded-lg border border-approved/30 bg-approved-tint/60 text-ink",
        compact ? "px-3.5 py-2.5" : "p-4 sm:p-5",
        className
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-approved/30 bg-surface text-approved">
            <ShieldCheck aria-hidden="true" className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-approved">
              Approval Record
            </p>
            <p className="mt-0.5 text-sm font-semibold text-ink">
              Approved by {approverName}
            </p>
            <p suppressHydrationWarning className="text-xs text-muted">
              {formattedDate}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center rounded border border-border bg-surface px-2 py-0.5 font-medium text-ink">
            Rev {revision}
          </span>
          <code
            title={hash}
            className="inline-flex items-center rounded border border-border bg-surface px-2 py-0.5 font-mono text-xs text-ink"
          >
            #{shortHash}
          </code>
        </div>
      </div>
    </div>
  );
}
