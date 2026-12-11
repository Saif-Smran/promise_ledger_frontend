"use client";

import * as React from "react";
import { AuthGuard, useAuth } from "@/lib/auth-context";
import { AppShell } from "@/components/layout/app-shell";

function AppShellLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  return (
    <AppShell user={user} onLogout={() => void logout()}>
      {children}
    </AppShell>
  );
}

export default function TeamAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthGuard allowedRoles={["USER"]} requireActive>
      <AppShellLayout>{children}</AppShellLayout>
    </AuthGuard>
  );
}
