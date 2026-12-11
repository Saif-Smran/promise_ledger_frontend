import * as React from "react";
import { cn } from "./cn";

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean;
}

/** Multi-line text input with consistent border and focus treatments. */
export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, error, rows = 4, ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        rows={rows}
        aria-invalid={error || undefined}
        className={cn(
          "flex min-h-[96px] w-full rounded-md border bg-surface px-3 py-2.5 text-sm text-ink placeholder:text-muted/70 transition-colors disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:opacity-60",
          error
            ? "border-danger focus-visible:outline-danger"
            : "border-border-strong hover:border-ink/40",
          className
        )}
        {...props}
      />
    );
  }
);
Textarea.displayName = "Textarea";
