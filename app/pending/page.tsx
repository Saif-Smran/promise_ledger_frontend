"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clock, LogOut, RefreshCw } from "lucide-react";
import { AuthGuard, resolvePostLoginRoute, useAuth } from "@/lib/auth-context";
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
import { StatusBadge } from "@/components/ui/status-badge";
import { useToast } from "@/components/ui/toast";
import {
  PerformativeBackdrop,
  StatusDot,
} from "@/components/ui/performative";

function PendingContent() {
  const router = useRouter();
  const { user, refreshMe, logout } = useAuth();
  const { toast } = useToast();
  const [checking, setChecking] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    async function redirectIfActive() {
      if (!user || user.status !== "ACTIVE") return;
      const target = await resolvePostLoginRoute(user);
      if (!cancelled) {
        router.replace(target);
      }
    }
    void redirectIfActive();
    return () => {
      cancelled = true;
    };
  }, [user, router]);

  async function handleCheckStatus() {
    setChecking(true);
    try {
      const updated = await refreshMe();
      if (updated?.status === "ACTIVE") {
        toast({
          title: "Account approved",
          description: "Redirecting to your workspace.",
          variant: "success",
        });
        const target = await resolvePostLoginRoute(updated);
        router.replace(target);
      } else {
        toast({
          title: "Still awaiting approval",
          description: "An administrator has not approved your account yet.",
          variant: "info",
        });
      }
    } finally {
      setChecking(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    await logout();
  }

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

          <Button
            variant="ghost"
            size="sm"
            isLoading={signingOut}
            onClick={() => void handleSignOut()}
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign out</span>
          </Button>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-12 sm:px-6">
        <Card className="bg-surface/95 backdrop-blur-xs shadow-sm">
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <StatusDot color="var(--attention)" />
                <Clock className="h-5 w-5 text-attention" aria-hidden="true" />
                <CardTitle>Pending administrator approval</CardTitle>
              </div>
              <StatusBadge status={user?.status ?? "PENDING"} />
            </div>
            <CardDescription>
              Your Team Lead account has been created and is waiting for a
              platform administrator to activate it.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {user ? (
              <div className="rounded-md border border-border bg-page p-4 text-sm space-y-1">
                <p className="font-semibold text-ink">{user.name}</p>
                <p className="text-muted">{user.email}</p>
              </div>
            ) : null}

            <Alert variant="warning" title="What happens next">
              Once an administrator approves your account from the Admin Users
              console, click &ldquo;Check status&rdquo; below or sign back in to
              start creating projects.
            </Alert>
          </CardContent>

          <CardFooter className="flex-wrap justify-between gap-2">
            <Button
              variant="secondary"
              isLoading={signingOut}
              onClick={() => void handleSignOut()}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Sign out</span>
            </Button>

            <Button
              variant="primary"
              isLoading={checking}
              onClick={() => void handleCheckStatus()}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Check status</span>
            </Button>
          </CardFooter>
        </Card>
      </main>
    </div>
  );
}

export default function PendingPage() {
  return (
    <AuthGuard requireActive={false}>
      <PendingContent />
    </AuthGuard>
  );
}
