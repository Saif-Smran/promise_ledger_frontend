import * as React from "react";
import { cn } from "./cn";

/** Subtle loading placeholder bar. */
export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse rounded-md bg-surface-subtle border border-border/40",
        className
      )}
      {...props}
    />
  );
}
