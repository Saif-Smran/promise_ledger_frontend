"use client";

import * as React from "react";
import { AuthGuard, useAuth } from "@/lib/auth-context";
import { AdminShell } from "@/components/layout/admin-shell";

function AdminShellLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  return (
    <AdminShell user={user} onLogout={() => void logout()}>
      {children}
    </AdminShell>
  );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthGuard allowedRoles={["ADMIN"]} requireActive>
      <AdminShellLayout>{children}</AdminShellLayout>
    </AuthGuard>
  );
}
