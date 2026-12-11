import * as React from "react";
import { AlertCircle, CheckCircle2, Info, TriangleAlert } from "lucide-react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "./cn";

const alertVariants = cva(
  "flex items-start gap-3 rounded-lg border px-4 py-3 text-sm",
  {
    variants: {
      variant: {
        info: "border-signature/25 bg-signature-tint text-ink",
        success: "border-approved/25 bg-approved-tint text-ink",
        warning: "border-attention/25 bg-attention-tint text-ink",
        danger: "border-danger/30 bg-danger-tint text-ink",
      },
    },
    defaultVariants: {
      variant: "info",
    },
  }
);

const ICONS = {
  info: Info,
  success: CheckCircle2,
  warning: TriangleAlert,
  danger: AlertCircle,
};

const ICON_COLORS = {
  info: "text-signature",
  success: "text-approved",
  warning: "text-attention",
  danger: "text-danger",
};

export interface AlertProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof alertVariants> {
  title?: string;
}

/** Inline status callout for errors, confirmations, and AI caveats. */
export function Alert({
  className,
  variant = "info",
  title,
  children,
  ...props
}: AlertProps) {
  const key = variant ?? "info";
  const Icon = ICONS[key];

  return (
    <div
      role={key === "danger" ? "alert" : "status"}
      className={cn(alertVariants({ variant }), className)}
      {...props}
    >
      <Icon
        aria-hidden="true"
        className={cn("mt-0.5 h-4 w-4 shrink-0", ICON_COLORS[key])}
      />
      <div className="min-w-0 flex-1 space-y-1">
        {title ? <p className="font-semibold text-ink">{title}</p> : null}
        <div className="text-sm text-ink/90 leading-relaxed">{children}</div>
      </div>
    </div>
  );
}
