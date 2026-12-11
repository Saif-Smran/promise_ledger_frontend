import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "./cn";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 cursor-pointer select-none",
  {
    variants: {
      variant: {
        primary:
          "bg-signature text-white hover:bg-signature-hover shadow-xs",
        secondary:
          "bg-surface text-ink border border-border-strong hover:bg-surface-subtle shadow-2xs",
        outline:
          "border border-border-strong bg-transparent text-ink hover:bg-surface-subtle",
        ghost:
          "bg-transparent text-ink hover:bg-surface-subtle",
        approved:
          "bg-approved text-white hover:bg-[#18633E] shadow-xs",
        danger:
          "bg-danger text-white hover:bg-[#931E17] shadow-xs",
        "danger-outline":
          "border border-danger/30 bg-danger-tint text-danger hover:bg-danger/10",
        link:
          "text-signature underline-offset-4 hover:underline p-0 h-auto",
      },
      size: {
        sm: "h-9 px-3 text-xs",
        md: "h-10 px-4 text-sm",
        lg: "h-11 px-5 text-sm sm:text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  isLoading?: boolean;
}

/** Accessible action button with consistent editorial ledger styling. */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, isLoading, disabled, children, type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        aria-busy={isLoading || undefined}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      >
        {isLoading ? (
          <span
            aria-hidden="true"
            className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
        ) : null}
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";
