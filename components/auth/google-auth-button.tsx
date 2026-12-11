"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/components/ui/cn";
import { Alert } from "@/components/ui/alert";
import { useToast } from "@/components/ui/toast";

interface AuthProvidersResponse {
  googleEnabled: boolean;
}

export interface GoogleAuthButtonProps {
  /** Optional single-use invite token forwarded to Google OAuth callback. */
  inviteToken?: string;
  /** Disable interactions while a parent form action is in flight. */
  disabled?: boolean;
  /** Override button label when needed. */
  label?: string;
  className?: string;
}

function GoogleGlyph() {
  return (
    <svg
      aria-hidden="true"
      className="h-4 w-4 shrink-0"
      viewBox="0 0 24 24"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.96H1.28v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28V6.63H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.37l4-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.63l4 3.09C6.23 6.87 8.88 4.76 12 4.76Z"
      />
    </svg>
  );
}

/**
 * Google Sign-In button that checks `/api/v1/auth/providers` before initiating
 * OAuth and displays setup guidance if credentials are not configured yet.
 */
export function GoogleAuthButton({
  inviteToken,
  disabled = false,
  label = "Continue with Google",
  className,
}: GoogleAuthButtonProps) {
  const { toast } = useToast();
  const [isRedirecting, setIsRedirecting] = React.useState(false);
  const [showSetupNote, setShowSetupNote] = React.useState(false);

  const providersQuery = useQuery<AuthProvidersResponse>({
    queryKey: ["auth-providers"],
    queryFn: () => api.get<AuthProvidersResponse>("/auth/providers"),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  async function handleClick() {
    if (disabled || isRedirecting) return;

    let googleEnabled = providersQuery.data?.googleEnabled;

    if (googleEnabled === undefined) {
      const refetched = await providersQuery.refetch();
      googleEnabled = refetched.data?.googleEnabled ?? false;
    }

    if (googleEnabled) {
      setShowSetupNote(false);
      setIsRedirecting(true);
      const oauthUrl = `/api/v1/auth/google${
        inviteToken ? `?inviteToken=${encodeURIComponent(inviteToken)}` : ""
      }`;
      // Full browser navigation is required so the backend can redirect to Google OAuth.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = oauthUrl;
      return;
    }

    setShowSetupNote(true);
    toast({
      title: "Google Sign-In is not configured yet",
      description:
        "Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in PromiseLedger_Backend/.env to enable Google OAuth.",
      variant: "info",
    });
  }

  return (
    <div className={cn("space-y-2.5", className)}>
      <button
        type="button"
        onClick={() => void handleClick()}
        disabled={disabled || isRedirecting}
        aria-busy={isRedirecting}
        className={cn(
          "inline-flex h-10 w-full items-center justify-center gap-2.5 rounded-md border border-border-strong bg-white px-4 text-sm font-medium text-ink shadow-2xs transition-colors",
          "hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signature focus-visible:ring-offset-2",
          "disabled:pointer-events-none disabled:opacity-50 cursor-pointer"
        )}
      >
        {isRedirecting ? (
          <Loader2
            className="h-4 w-4 animate-spin text-muted"
            aria-hidden="true"
          />
        ) : (
          <GoogleGlyph />
        )}
        <span>{isRedirecting ? "Redirecting to Google..." : label}</span>
      </button>

      {showSetupNote ? (
        <Alert variant="info" title="Google OAuth setup required">
          Add <code className="rounded bg-surface px-1 py-0.5 text-xs">GOOGLE_CLIENT_ID</code>{" "}
          and{" "}
          <code className="rounded bg-surface px-1 py-0.5 text-xs">
            GOOGLE_CLIENT_SECRET
          </code>{" "}
          in{" "}
          <code className="rounded bg-surface px-1 py-0.5 text-xs">
            PromiseLedger_Backend/.env
          </code>{" "}
          to enable Google sign-in, or continue with email below.
        </Alert>
      ) : null}
    </div>
  );
}

/** Standard horizontal divider separating Google OAuth from email forms. */
export function AuthMethodDivider({
  label = "or continue with email",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      className={cn("relative flex items-center py-1", className)}
      role="separator"
      aria-label={label}
    >
      <div className="flex-grow border-t border-border" />
      <span className="mx-3 shrink-0 text-[11px] font-medium uppercase tracking-wider text-muted">
        {label}
      </span>
      <div className="flex-grow border-t border-border" />
    </div>
  );
}
