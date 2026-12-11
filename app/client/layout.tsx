"use client";

import * as React from "react";
import { AuthGuard, useAuth } from "@/lib/auth-context";
import { ClientShell } from "@/components/layout/client-shell";

function ClientShellLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  return (
    <ClientShell user={user} onLogout={() => void logout()}>
      {children}
    </ClientShell>
  );
}

export default function ClientPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthGuard allowedRoles={["USER"]} requireActive>
      <ClientShellLayout>{children}</ClientShellLayout>
    </AuthGuard>
  );
}
