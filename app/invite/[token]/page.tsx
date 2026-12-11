"use client";

import * as React from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, CheckCircle2, Mail, ShieldCheck } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { AUTH_ME_QUERY_KEY, useAuth } from "@/lib/auth-context";
import type { AuthUser, InvitePreview } from "@/lib/types";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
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
import { useToast } from "@/components/ui/toast";
import {
  AuthMethodDivider,
  GoogleAuthButton,
} from "@/components/auth/google-auth-button";
import { FadeIn } from "@/components/ui/motion";
import {
  EyebrowPill,
  GradientText,
  PerformativeBackdrop,
  StatusDot,
} from "@/components/ui/performative";

const acceptInviteSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(100, "Full name is too long"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long"),
});

type AcceptInviteValues = z.infer<typeof acceptInviteSchema>;

type AcceptInviteResponse =
  | AuthUser
  | {
      user?: AuthUser;
      role?: string;
      projectId?: string;
    };

function InviteAcceptContent() {
  const params = useParams<{ token: string }>();
  const token = params?.token ?? "";
  const router = useRouter();
  const queryClient = useQueryClient();
  const { setAuthUser, refreshMe } = useAuth();
  const { toast } = useToast();
  const [submitError, setSubmitError] = React.useState<string | null>(null);

  const inviteQuery = useQuery<InvitePreview>({
    queryKey: ["invite", token],
    queryFn: () =>
      api.get<InvitePreview>(`/invites/${encodeURIComponent(token)}`),
    enabled: Boolean(token),
    retry: false,
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AcceptInviteValues>({
    resolver: zodResolver(acceptInviteSchema),
    defaultValues: {
      name: "",
      password: "",
    },
  });

  async function onSubmit(values: AcceptInviteValues) {
    if (!inviteQuery.data) return;
    setSubmitError(null);

    try {
      const response = await api.post<AcceptInviteResponse>(
        `/invites/${encodeURIComponent(token)}/accept`,
        values
      );

      if (response && "user" in response && response.user) {
        setAuthUser(response.user);
      } else if (response && "id" in response && "email" in response) {
        setAuthUser(response as AuthUser);
      } else {
        await refreshMe();
      }
      await queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY });

      toast({
        title: "Invitation accepted",
        description: "Your account is active and ready.",
        variant: "success",
      });

      const assignedRole = inviteQuery.data.role;
      router.replace(
        assignedRole === "CLIENT" ? "/client/projects" : "/app/projects"
      );
    } catch (err) {
      setSubmitError(
        getErrorMessage(err, "Unable to accept invitation. Please try again.")
      );
    }
  }

  const invite = inviteQuery.data;
  const projectName =
    invite?.project?.name ?? invite?.projectName ?? "PromiseLedger Project";

  return (
    <div className="relative min-h-screen flex flex-col overflow-hidden bg-page text-ink">
      <PerformativeBackdrop intensity="subtle" />
      <header className="relative z-10 border-b border-border/80 bg-surface/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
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
            href="/login"
            className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Sign in</span>
          </Link>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10 sm:px-6">
        {inviteQuery.isPending ? (
          <Card>
            <CardHeader>
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-full" />
            </CardHeader>
            <CardContent className="space-y-4">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </CardContent>
          </Card>
        ) : inviteQuery.isError || !invite ? (
          <Card>
            <CardHeader>
              <CardTitle>Invitation unavailable</CardTitle>
              <CardDescription>
                This invite link may be invalid, expired, or already used.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Alert variant="danger" title="Could not load invitation">
                {getErrorMessage(
                  inviteQuery.error,
                  "Ask your team lead to generate a fresh invite link."
                )}
              </Alert>
            </CardContent>
            <CardFooter className="justify-between">
              <Link
                href="/login"
                className={buttonVariants({ variant: "primary", size: "md" })}
              >
                Go to sign in
              </Link>
              <Button
                variant="secondary"
                onClick={() => void inviteQuery.refetch()}
              >
                Retry
              </Button>
            </CardFooter>
          </Card>
        ) : (
          <FadeIn className="space-y-6">
            <div className="space-y-2 text-center">
              <EyebrowPill statusColor="var(--approved)" className="mx-auto">
                <StatusDot />
                <span>Single-use project invite</span>
              </EyebrowPill>
              <h1 className="text-2xl font-semibold tracking-tight text-ink">
                Accept <GradientText>project invitation</GradientText>
              </h1>
              <p className="text-sm text-muted">
                Join <span className="font-medium text-ink">{projectName}</span>{" "}
                on PromiseLedger.
              </p>
            </div>

            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle>{projectName}</CardTitle>
                  <Badge variant="signature">{invite.role}</Badge>
                </div>
                <CardDescription>
                  Invited accounts are activated immediately upon joining.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-5">
                <div className="rounded-md border border-border bg-page p-3.5 text-xs space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-muted">
                      <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Bound email</span>
                    </span>
                    <span className="font-medium text-ink">{invite.email}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-muted">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Assigned role</span>
                    </span>
                    <span className="font-medium text-ink">{invite.role}</span>
                  </div>
                </div>

                <GoogleAuthButton
                  inviteToken={token}
                  disabled={isSubmitting}
                />
                <AuthMethodDivider label="or set a password with email" />

                <form
                  onSubmit={handleSubmit(onSubmit)}
                  className="space-y-4"
                  noValidate
                >
                  {submitError ? (
                    <Alert variant="danger" title="Could not accept invite">
                      {submitError}
                    </Alert>
                  ) : null}

                  <div className="space-y-1.5">
                    <Label htmlFor="invite-name" required>
                      Your full name
                    </Label>
                    <Input
                      id="invite-name"
                      type="text"
                      autoComplete="name"
                      placeholder="Jordan Blake"
                      error={Boolean(errors.name)}
                      disabled={isSubmitting}
                      {...register("name")}
                    />
                    {errors.name ? (
                      <p className="text-xs text-danger" role="alert">
                        {errors.name.message}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="invite-password" required>
                      Set password
                    </Label>
                    <Input
                      id="invite-password"
                      type="password"
                      autoComplete="new-password"
                      placeholder="Minimum 8 characters"
                      error={Boolean(errors.password)}
                      disabled={isSubmitting}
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
                    isLoading={isSubmitting}
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>Join project</span>
                  </Button>
                </form>
              </CardContent>

              <CardFooter className="justify-center bg-page/60">
                <p className="text-xs text-muted">
                  Already accepted?{" "}
                  <Link
                    href="/login"
                    className="font-medium text-signature hover:underline"
                  >
                    Sign in
                  </Link>
                </p>
              </CardFooter>
            </Card>
          </FadeIn>
        )}
      </main>
    </div>
  );
}

export default function InviteAcceptPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-page px-4">
          <div className="w-full max-w-md space-y-4">
            <Skeleton className="h-10 w-2/3 mx-auto" />
            <Skeleton className="h-72 w-full" />
          </div>
        </div>
      }
    >
      <InviteAcceptContent />
    </Suspense>
  );
}
