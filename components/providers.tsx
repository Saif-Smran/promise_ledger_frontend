"use client";

import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ToastProvider } from "@/components/ui/toast";
import { AuthProvider } from "@/lib/auth-context";
import { FloatingChatbot } from "@/components/ai/floating-chatbot";

/**
 * Root client providers (TanStack Query + Toast notifications + Auth session).
 */
export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: 1,
            staleTime: 10_000,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          {children}
          <React.Suspense fallback={null}>
            <FloatingChatbot />
          </React.Suspense>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}
