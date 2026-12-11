import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "./cn";

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  error?: boolean;
}

/** Native accessible select element styled to match Input controls. */
export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, children, error, ...props }, ref) => {
    return (
      <div className="relative w-full">
        <select
          ref={ref}
          aria-invalid={error || undefined}
          className={cn(
            "flex h-10 w-full appearance-none rounded-md border bg-surface pl-3 pr-9 py-2 text-sm text-ink transition-colors disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:opacity-60",
            error
              ? "border-danger focus-visible:outline-danger"
              : "border-border-strong hover:border-ink/40",
            className
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
        />
      </div>
    );
  }
);
Select.displayName = "Select";
