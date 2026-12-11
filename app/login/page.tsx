"use client";

import * as React from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, KeyRound, ShieldCheck, UserCheck, Users, Code2 } from "lucide-react";
import { ApiError, getErrorMessage } from "@/lib/api";
import { resolvePostLoginRoute, useAuth } from "@/lib/auth-context";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AuthMethodDivider,
  GoogleAuthButton,
} from "@/components/auth/google-auth-button";
import { AuthShowcasePanel } from "@/components/auth/auth-showcase-panel";
import { FadeIn } from "@/components/ui/motion";
import {
  EyebrowPill,
  GradientText,
  PerformativeBackdrop,
  StatusDot,
} from "@/components/ui/performative";

const OAUTH_ERROR_ALERTS: Record<string, { title: string; message: string }> = {
  google_not_configured: {
    title: "Google Sign-In not configured",
    message:
      "Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in PromiseLedger_Backend/.env to enable Google login, or sign in with email below.",
  },
  account_suspended: {
    title: "Account suspended",
    message:
      "Your account has been suspended by an administrator. Contact an admin for assistance.",
  },
  invite_email_mismatch: {
    title: "Google account email mismatch",
    message:
      "The selected Google account does not match the email address bound to your project invitation.",
  },
  oauth_failed: {
    title: "Google Sign-In failed",
    message:
      "Google authentication could not be completed. Please try again or sign in with your email and password.",
  },
};

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

interface DemoAccount {
  id: "admin" | "lead" | "dev" | "client";
  label: string;
  subtitle: string;
  email: string;
  password: string;
  icon: React.ComponentType<{ className?: string }>;
}

const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    id: "admin",
    label: "Admin",
    subtitle: "User approvals & audit",
    email: "admin@promiseledger.demo",
    password: "DemoPass123!",
    icon: ShieldCheck,
  },
  {
    id: "lead",
    label: "Team Lead",
    subtitle: "Projects, drafts & decisions",
    email: "lead@promiseledger.demo",
    password: "DemoPass123!",
    icon: UserCheck,
  },
  {
    id: "dev",
    label: "Developer",
    subtitle: "Draft review & tasks",
    email: "dev@promiseledger.demo",
    password: "DemoPass123!",
    icon: Code2,
  },
  {
    id: "client",
    label: "Client",
    subtitle: "Approvals & requests",
    email: "client@promiseledger.demo",
    password: "DemoPass123!",
    icon: Users,
  },
];

function getSafeNextPath(rawNext: string | null): string | null {
  if (!rawNext) return null;
  if (!rawNext.startsWith("/") || rawNext.startsWith("//")) return null;
  return rawNext;
}

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isLoading, isSuspended, login, logout } = useAuth();

  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [activeDemoId, setActiveDemoId] = React.useState<string | null>(null);
  const [isRedirecting, setIsRedirecting] = React.useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const safeNext = getSafeNextPath(searchParams.get("next"));
  const oauthErrorCode = searchParams.get("error");
  const oauthErrorAlert = oauthErrorCode
    ? OAUTH_ERROR_ALERTS[oauthErrorCode] ?? {
        title: "Sign in interrupted",
        message:
          "Authentication could not be completed. Please try again or sign in with email.",
      }
    : null;

  React.useEffect(() => {
    let cancelled = false;
    async function redirectExistingUser() {
      if (isLoading || isSuspended || !user || isSubmitting || activeDemoId) {
        return;
      }
      setIsRedirecting(true);
      const target =
        safeNext && user.status === "ACTIVE"
          ? safeNext
          : await resolvePostLoginRoute(user);
      if (!cancelled) {
        router.replace(target);
      }
    }
    void redirectExistingUser();
    return () => {
      cancelled = true;
    };
  }, [
    user,
    isLoading,
    isSuspended,
    isSubmitting,
    activeDemoId,
    safeNext,
    router,
  ]);

  async function performLogin(values: LoginFormValues) {
    setSubmitError(null);
    try {
      const signedInUser = await login(values);
      if (signedInUser.status === "SUSPENDED") {
        setSubmitError(
          "Your account has been suspended by an administrator."
        );
        return;
      }
      const target =
        safeNext && signedInUser.status === "ACTIVE"
          ? safeNext
          : await resolvePostLoginRoute(signedInUser);
      router.replace(target);
    } catch (err) {
      if (err instanceof ApiError && err.code === "ACCOUNT_SUSPENDED") {
        setSubmitError(
          "This account has been suspended. Contact an administrator for assistance."
        );
      } else {
        setSubmitError(
          getErrorMessage(err, "Invalid email or password. Please try again.")
        );
      }
    }
  }

  async function handleDemoLogin(account: DemoAccount) {
    setActiveDemoId(account.id);
    setValue("email", account.email, { shouldValidate: true });
    setValue("password", account.password, { shouldValidate: true });
    try {
      await performLogin({ email: account.email, password: account.password });
    } finally {
      setActiveDemoId(null);
    }
  }

  const busy = isSubmitting || activeDemoId !== null || isRedirecting;

  return (
    <div className="relative min-h-screen flex flex-col overflow-hidden bg-page text-ink">
      <PerformativeBackdrop intensity="subtle" />
      <header className="relative z-10 border-b border-border/80 bg-surface/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2 font-semibold tracking-tight text-ink"
          >
            <span
              aria-hidden="true"
              className="flex h-7 w-7 items-center justify-center rounded-md bg-ink text-xs font-bold text-white"
            >
              PL
            </span>
            <span className="text-sm sm:text-base">PromiseLedger</span>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Home</span>
          </Link>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:py-10">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-stretch">
          <div className="lg:col-span-6">
            <AuthShowcasePanel
              badge="Agreement & Scope Ledger"
              title="Every promise traced, sealed, and protected"
              subtitle="Sign in to review AI-extracted drafts, seal client approvals with SHA-256 hashes, and collaborate in live project channels."
              lottie="auth-welcome"
              imageSrc="/images/hero-ledger.png"
              imageAlt="PromiseLedger agreement ledger linking a source quote to a verified requirement"
              imageCaption="PromiseLedger · Source-traced requirements & immutable sign-off"
              highlights={[
                "Every requirement cites its exact meeting quote or file",
                "Immutable SHA-256 client approvals & PDF exports",
                "Real-time project-based Socket.IO messaging & AI scope checks",
              ]}
            />
          </div>

          <div className="flex flex-col justify-center lg:col-span-6">
            <FadeIn className="mx-auto w-full max-w-md space-y-6">
              <div className="space-y-2 text-center lg:text-left">
                <EyebrowPill statusColor="var(--signature)" className="mx-auto lg:mx-0">
                  <span>Role-isolated access</span>
                </EyebrowPill>
                <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                  Sign in to <GradientText>PromiseLedger</GradientText>
                </h1>
                <p className="text-sm text-muted">
                  Review requirements, approvals, and project scope records.
                </p>
              </div>

          {oauthErrorAlert ? (
            <Alert variant="danger" title={oauthErrorAlert.title}>
              {oauthErrorAlert.message}
            </Alert>
          ) : null}

          {isSuspended ? (
            <Alert variant="danger" title="Account suspended">
              <div className="space-y-2">
                <p>
                  Your current session belongs to a suspended account. Sign out
                  to switch accounts.
                </p>
                <Button variant="secondary" size="sm" onClick={() => void logout()}>
                  Sign out
                </Button>
              </div>
            </Alert>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Account credentials</CardTitle>
              <CardDescription>
                Continue with Google or enter your email and password.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              <GoogleAuthButton disabled={busy} />
              <AuthMethodDivider />

              <form
                onSubmit={handleSubmit(performLogin)}
                className="space-y-4"
                noValidate
              >
                {submitError ? (
                  <Alert variant="danger" title="Sign in failed">
                    {submitError}
                  </Alert>
                ) : null}

                <div className="space-y-1.5">
                  <Label htmlFor="login-email" required>
                    Email
                  </Label>
                  <Input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@company.com"
                    error={Boolean(errors.email)}
                    disabled={busy}
                    {...register("email")}
                  />
                  {errors.email ? (
                    <p className="text-xs text-danger" role="alert">
                      {errors.email.message}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="login-password" required>
                    Password
                  </Label>
                  <Input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    error={Boolean(errors.password)}
                    disabled={busy}
                    {...register("password")}
                  />
                  {errors.password ? (
                    <p className="text-xs text-danger" role="alert">
                      {errors.password.message}
                    </p>
                  ) : null}
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  isLoading={isSubmitting && !activeDemoId}
                  disabled={busy}
                >
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                  <span>Sign in</span>
                </Button>
              </form>
            </CardContent>

            <CardFooter className="justify-center bg-page/60">
              <p className="text-xs text-muted">
                New team lead?{" "}
                <Link
                  href="/register"
                  className="font-medium text-signature hover:underline"
                >
                  Create a lead account
                </Link>
              </p>
            </CardFooter>
          </Card>

          <Card className="bg-surface/95 backdrop-blur-xs shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm">
                <StatusDot />
                <span>One-click demo access</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Sign in immediately with seeded accounts (password:{" "}
                <code className="rounded bg-surface-subtle px-1 py-0.5 text-ink">
                  DemoPass123!
                </code>
                ).
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {DEMO_ACCOUNTS.map((account) => {
                const Icon = account.icon;
                const loadingThis = activeDemoId === account.id;
                return (
                  <Button
                    key={account.id}
                    type="button"
                    variant="secondary"
                    className="h-auto flex-col items-start gap-0.5 px-3 py-2.5 text-left"
                    isLoading={loadingThis}
                    disabled={busy}
                    onClick={() => void handleDemoLogin(account)}
                  >
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                      <Icon className="h-3.5 w-3.5 text-signature" aria-hidden="true" />
                      <span>{account.label}</span>
                    </span>
                    <span className="text-[11px] font-normal text-muted">
                      {account.subtitle}
                    </span>
                  </Button>
                );
              })}
            </CardContent>
          </Card>
            </FadeIn>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-page px-4">
          <div className="w-full max-w-md space-y-4">
            <Skeleton className="h-10 w-2/3 mx-auto" />
            <Skeleton className="h-72 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
