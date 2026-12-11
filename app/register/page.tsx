"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, UserPlus } from "lucide-react";
import { getErrorMessage } from "@/lib/api";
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
} from "@/components/ui/performative";

const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(100, "Full name is too long"),
  email: z.string().trim().email("Enter a valid work email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long"),
});

type RegisterFormValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const { user, isLoading, isSuspended, register: registerLead } = useAuth();
  const [submitError, setSubmitError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
    },
  });

  React.useEffect(() => {
    let cancelled = false;
    async function redirectAuthenticated() {
      if (isLoading || isSuspended || !user || isSubmitting) return;
      const target = await resolvePostLoginRoute(user);
      if (!cancelled) {
        router.replace(target);
      }
    }
    void redirectAuthenticated();
    return () => {
      cancelled = true;
    };
  }, [user, isLoading, isSuspended, isSubmitting, router]);

  async function onSubmit(values: RegisterFormValues) {
    setSubmitError(null);
    try {
      await registerLead(values);
      router.replace("/pending");
    } catch (err) {
      setSubmitError(
        getErrorMessage(err, "Unable to create account. Please try again.")
      );
    }
  }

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
            href="/login"
            className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Sign in</span>
          </Link>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:py-10">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-stretch">
          <div className="lg:col-span-6">
            <AuthShowcasePanel
              badge="Team Lead Onboarding"
              title="Turn messy client calls into signed scope"
              subtitle="Create your Team Lead account to upload transcripts, invite developers & clients, and stop silent scope creep."
              lottie="ai-extract"
              imageSrc="/images/workflow-ai-extraction.png"
              imageAlt="Meeting notes and PDFs flowing through AI extraction into verified requirement cards"
              imageCaption="AI Extractor · Bangla & English transcripts with verbatim quote citations"
              highlights={[
                "Upload transcripts, pasted notes, PDFs, or screenshots",
                "Invite developers and clients with single-use 7-day links",
                "Catch conflicting feature requests with BDT cost & timeline estimates",
              ]}
            />
          </div>

          <div className="flex flex-col justify-center lg:col-span-6">
            <FadeIn className="mx-auto w-full max-w-md space-y-6">
              <div className="space-y-2 text-center lg:text-left">
                <EyebrowPill statusColor="var(--signature)" className="mx-auto lg:mx-0">
                  <span>Team Lead onboarding</span>
                </EyebrowPill>
                <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                  Create a <GradientText>Team Lead</GradientText> account
                </h1>
                <p className="text-sm text-muted">
                  New lead accounts require administrator approval before creating
                  projects.
                </p>
              </div>

          <Card>
            <CardHeader>
              <CardTitle>Team Lead registration</CardTitle>
              <CardDescription>
                Developers and clients join through project invite links from
                their team lead.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              <GoogleAuthButton disabled={isSubmitting} />
              <AuthMethodDivider />

              <form
                onSubmit={handleSubmit(onSubmit)}
                className="space-y-4"
                noValidate
              >
                {submitError ? (
                  <Alert variant="danger" title="Registration failed">
                    {submitError}
                  </Alert>
                ) : null}

                <div className="space-y-1.5">
                  <Label htmlFor="register-name" required>
                    Full name
                  </Label>
                  <Input
                    id="register-name"
                    type="text"
                    autoComplete="name"
                    placeholder="Alex Mercer"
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
                  <Label htmlFor="register-email" required>
                    Work email
                  </Label>
                  <Input
                    id="register-email"
                    type="email"
                    autoComplete="email"
                    placeholder="alex@studio.com"
                    error={Boolean(errors.email)}
                    disabled={isSubmitting}
                    {...register("email")}
                  />
                  {errors.email ? (
                    <p className="text-xs text-danger" role="alert">
                      {errors.email.message}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="register-password" required>
                    Password
                  </Label>
                  <Input
                    id="register-password"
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
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  <span>Create lead account</span>
                </Button>
              </form>
            </CardContent>

            <CardFooter className="justify-center bg-page/60">
              <p className="text-xs text-muted">
                Already have an account?{" "}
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
          </div>
        </div>
      </main>
    </div>
  );
}
