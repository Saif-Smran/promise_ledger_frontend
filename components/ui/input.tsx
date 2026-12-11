import * as React from "react";
import { cn } from "./cn";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
}

/** Form text input with mobile-friendly height and clear focus/error states. */
export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = "text", error, ...props }, ref) => {
    return (
      <input
        ref={ref}
        type={type}
        aria-invalid={error || undefined}
        className={cn(
          "flex h-10 w-full rounded-md border bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted/70 transition-colors disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:opacity-60",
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
Input.displayName = "Input";
