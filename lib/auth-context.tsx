"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldAlert } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type {
  AuthUser,
  PaginatedResult,
  PlatformRole,
  ProjectSummary,
} from "@/lib/types";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export const AUTH_ME_QUERY_KEY = ["auth", "me"] as const;

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

type AuthPayload = AuthUser | { user: AuthUser };

function unwrapAuthUser(payload: AuthPayload | null | undefined): AuthUser | null {
  if (!payload) return null;
  if ("user" in payload && payload.user) {
    return payload.user;
  }
  if ("id" in payload && "email" in payload) {
    return payload;
  }
  return null;
}

/** Resolves the default landing route for an authenticated user. */
export async function resolvePostLoginRoute(user: AuthUser): Promise<string> {
  if (user.platformRole === "ADMIN") {
    return "/admin/users";
  }
  if (user.status === "PENDING") {
    return "/pending";
  }
  if (user.email.toLowerCase() === "client@promiseledger.demo") {
    return "/client/projects";
  }

  try {
    const projects = await api.get<PaginatedResult<ProjectSummary>>(
      "/projects?page=1&limit=20"
    );
    const items = projects?.items ?? [];
    if (
      items.length > 0 &&
      items.every((project) => (project.myRole ?? project.role) === "CLIENT")
    ) {
      return "/client/projects";
    }
  } catch {
    // Fall back to /app/projects if project list prefetch fails.
  }

  return "/app/projects";
}

export interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  isSuspended: boolean;
  error: ApiError | null;
  login: (input: LoginInput) => Promise<AuthUser>;
  register: (input: RegisterInput) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<AuthUser | null>;
  setAuthUser: (user: AuthUser | null) => void;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

/** Provides session state and auth mutations via TanStack Query. */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const router = useRouter();

  const meQuery = useQuery<AuthUser | null, ApiError>({
    queryKey: AUTH_ME_QUERY_KEY,
    queryFn: async () => {
      try {
        const res = await api.get<AuthPayload>("/auth/me");
        return unwrapAuthUser(res);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          return null;
        }
        throw err;
      }
    },
    retry: false,
    staleTime: 30_000,
  });

  const user = meQuery.data ?? null;
  const isSuspended =
    user?.status === "SUSPENDED" ||
    (meQuery.error instanceof ApiError &&
      meQuery.error.code === "ACCOUNT_SUSPENDED");

  const setAuthUser = React.useCallback(
    (nextUser: AuthUser | null) => {
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, nextUser);
    },
    [queryClient]
  );

  const refreshMe = React.useCallback(async (): Promise<AuthUser | null> => {
    const result = await meQuery.refetch();
    return result.data ?? null;
  }, [meQuery]);

  const login = React.useCallback(
    async (input: LoginInput): Promise<AuthUser> => {
      const payload = await api.post<AuthPayload>("/auth/login", input);
      const nextUser = unwrapAuthUser(payload);
      if (!nextUser) {
        const fetched = await api.get<AuthPayload>("/auth/me");
        const resolved = unwrapAuthUser(fetched);
        if (!resolved) {
          throw new ApiError(500, "INVALID_RESPONSE", "Missing user profile");
        }
        queryClient.setQueryData(AUTH_ME_QUERY_KEY, resolved);
        return resolved;
      }
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, nextUser);
      return nextUser;
    },
    [queryClient]
  );

  const register = React.useCallback(
    async (input: RegisterInput): Promise<AuthUser> => {
      const payload = await api.post<AuthPayload>("/auth/register", input);
      const nextUser = unwrapAuthUser(payload);
      if (!nextUser) {
        const fetched = await api.get<AuthPayload>("/auth/me");
        const resolved = unwrapAuthUser(fetched);
        if (!resolved) {
          throw new ApiError(500, "INVALID_RESPONSE", "Missing user profile");
        }
        queryClient.setQueryData(AUTH_ME_QUERY_KEY, resolved);
        return resolved;
      }
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, nextUser);
      return nextUser;
    },
    [queryClient]
  );

  const logout = React.useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // Clear local session state even if server logout fails.
    } finally {
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, null);
      queryClient.clear();
      router.replace("/login");
    }
  }, [queryClient, router]);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading: meQuery.isPending,
      isSuspended,
      error: meQuery.error ?? null,
      login,
      register,
      logout,
      refreshMe,
      setAuthUser,
    }),
    [
      user,
      meQuery.isPending,
      isSuspended,
      meQuery.error,
      login,
      register,
      logout,
      refreshMe,
      setAuthUser,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Access current authenticated user and session helpers. */
export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}

export interface AuthGuardProps {
  allowedRoles?: PlatformRole[];
  requireActive?: boolean;
  children: React.ReactNode;
}

/**
 * UX route guard for protected shells (/app, /client, /admin).
 * Backend middleware remains the authoritative security boundary.
 */
export function AuthGuard({
  allowedRoles,
  requireActive = true,
  children,
}: AuthGuardProps) {
  const { user, isLoading, isSuspended, logout } = useAuth();
  const router = useRouter();
  const [signingOut, setSigningOut] = React.useState(false);

  const redirectTarget = React.useMemo(() => {
    if (isLoading || isSuspended) return null;
    if (!user) return "/login";
    if (requireActive && user.status === "PENDING") return "/pending";
    if (allowedRoles && !allowedRoles.includes(user.platformRole)) {
      return user.platformRole === "ADMIN" ? "/admin/users" : "/app/projects";
    }
    return null;
  }, [isLoading, isSuspended, user, requireActive, allowedRoles]);

  React.useEffect(() => {
    if (redirectTarget) {
      router.replace(redirectTarget);
    }
  }, [redirectTarget, router]);

  if (isSuspended) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-page px-4 py-12">
        <Card className="w-full max-w-md border-danger/30">
          <CardHeader>
            <div className="flex items-center gap-2 text-danger">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
              <CardTitle>Account suspended</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert variant="danger" title="Access restricted">
              Your PromiseLedger account has been suspended by an administrator.
              You can sign out below or contact your workspace admin for help.
            </Alert>
            <Button
              variant="secondary"
              className="w-full"
              isLoading={signingOut}
              onClick={async () => {
                setSigningOut(true);
                await logout();
              }}
            >
              Sign out
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading || redirectTarget) {
    return (
      <div
        className="min-h-screen bg-page px-4 py-10 sm:px-6"
        aria-busy="true"
        aria-label="Checking session"
      >
        <div className="mx-auto max-w-5xl space-y-4">
          <Skeleton className="h-12 w-full" />
          <div className="grid gap-4 sm:grid-cols-3">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
          </div>
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
