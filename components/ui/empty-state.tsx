import * as React from "react";
import { cn } from "./cn";

export interface EmptyStateProps {
  icon?: React.ReactNode;
  illustration?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

/** Quiet empty-state panel with optional icon/Lottie slot and primary action. */
export function EmptyState({
  icon,
  illustration,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-dashed border-border-strong/80 bg-gradient-to-b from-surface to-page/60 px-6 py-12 text-center shadow-[0_1px_2px_rgba(20,33,61,0.03)]",
        className
      )}
    >
      {illustration ? (
        <div className="mb-3 flex items-center justify-center rounded-2xl border border-border/80 bg-surface p-2 shadow-2xs">
          {illustration}
        </div>
      ) : icon ? (
        <div className="mb-3.5 flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface text-signature shadow-2xs">
          {icon}
        </div>
      ) : null}
      <h3 className="text-sm font-semibold tracking-tight text-ink">{title}</h3>
      {description ? (
        <p className="mt-1.5 max-w-md text-sm text-muted leading-relaxed">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
