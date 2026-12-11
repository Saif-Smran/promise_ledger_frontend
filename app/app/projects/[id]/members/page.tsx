"use client";

import * as React from "react";
import { Suspense } from "react";
import { useParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Check, Copy, Link2, UserPlus, Users } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import type {
  CreateInviteResult,
  PaginatedResult,
  ProjectMember,
  ProjectSummary,
} from "@/lib/types";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";

const inviteSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  role: z.enum(["DEVELOPER", "CLIENT"]),
});

type InviteFormValues = z.infer<typeof inviteSchema>;

type MembersResponse =
  | ProjectMember[]
  | PaginatedResult<ProjectMember>
  | { members: ProjectMember[] };

function unwrapMembers(data: MembersResponse | undefined): ProjectMember[] {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if ("items" in data && Array.isArray(data.items)) return data.items;
  if ("members" in data && Array.isArray(data.members)) return data.members;
  return [];
}

function buildInviteLink(res: CreateInviteResult): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const rawUrl =
    res.invite?.inviteUrl ||
    res.invite?.inviteLink ||
    res.invite?.url ||
    res.inviteUrl ||
    res.inviteLink ||
    res.url;
  if (rawUrl) {
    if (rawUrl.startsWith("http://") || rawUrl.startsWith("https://")) {
      return rawUrl;
    }
    return `${origin}${rawUrl.startsWith("/") ? "" : "/"}${rawUrl}`;
  }
  const token = res.invite?.token || res.token;
  if (token) {
    return `${origin}/invite/${token}`;
  }
  return "";
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function ProjectMembersContent() {
  const params = useParams<{ id: string }>();
  const projectId = params?.id ?? "";
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [inviteError, setInviteError] = React.useState<string | null>(null);
  const [generatedInvite, setGeneratedInvite] = React.useState<{
    link: string;
    email: string;
    role: string;
  } | null>(null);
  const [copied, setCopied] = React.useState(false);

  const projectQuery = useQuery<ProjectSummary>({
    queryKey: ["project", projectId],
    queryFn: async () => {
      const res = await api.get<ProjectSummary | { project: ProjectSummary }>(
        `/projects/${encodeURIComponent(projectId)}`
      );
      return "project" in res ? res.project : res;
    },
    enabled: Boolean(projectId),
  });

  const membersQuery = useQuery<ProjectMember[]>({
    queryKey: ["project", projectId, "members"],
    queryFn: async () => {
      const res = await api.get<MembersResponse>(
        `/projects/${encodeURIComponent(projectId)}/members`
      );
      return unwrapMembers(res);
    },
    enabled: Boolean(projectId),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<InviteFormValues>({
    resolver: zodResolver(inviteSchema),
    defaultValues: {
      email: "",
      role: "DEVELOPER",
    },
  });

  const project = projectQuery.data;
  const myRole = project ? (project.myRole ?? project.role) : undefined;
  const isLead = myRole === "LEAD";

  async function onSubmit(values: InviteFormValues) {
    setInviteError(null);
    setCopied(false);
    try {
      const res = await api.post<CreateInviteResult>(
        `/projects/${encodeURIComponent(projectId)}/invites`,
        values
      );
      const link = buildInviteLink(res);
      setGeneratedInvite({
        link,
        email: res.invite?.email ?? res.email ?? values.email,
        role: res.invite?.role ?? res.role ?? values.role,
      });
      reset({ email: "", role: values.role });
      await queryClient.invalidateQueries({
        queryKey: ["project", projectId, "members"],
      });
      toast({
        title: "Invite link created",
        description: `Share the single-use invite link with ${values.email}.`,
        variant: "success",
      });
    } catch (err) {
      setInviteError(
        getErrorMessage(err, "Unable to create invitation. Please try again.")
      );
    }
  }

  async function handleCopyLink() {
    if (!generatedInvite?.link) return;
    try {
      await navigator.clipboard.writeText(generatedInvite.link);
      setCopied(true);
      toast({
        title: "Link copied",
        description: "Invite link copied to clipboard.",
        variant: "success",
      });
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      toast({
        title: "Copy failed",
        description: "Select and copy the invite link manually.",
        variant: "danger",
      });
    }
  }

  const members = membersQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          Project members
        </h1>
        <p className="mt-1 text-sm text-muted">
          Team members and client stakeholders attached to this project ledger.
        </p>
      </div>

      {isLead ? (
        <Card>
          <CardHeader>
            <CardTitle>Invite member</CardTitle>
            <CardDescription>
              Generate a single-use 7-day invite link for a Developer or Client.
              No email is sent automatically.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={handleSubmit(onSubmit)}
              className="grid gap-4 sm:grid-cols-12 sm:items-end"
              noValidate
            >
              <div className="space-y-1.5 sm:col-span-6">
                <Label htmlFor="invite-email" required>
                  Email address
                </Label>
                <Input
                  id="invite-email"
                  type="email"
                  placeholder="teammate@company.com"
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

              <div className="space-y-1.5 sm:col-span-3">
                <Label htmlFor="invite-role" required>
                  Role
                </Label>
                <Select
                  id="invite-role"
                  error={Boolean(errors.role)}
                  disabled={isSubmitting}
                  {...register("role")}
                >
                  <option value="DEVELOPER">Developer</option>
                  <option value="CLIENT">Client</option>
                </Select>
              </div>

              <div className="sm:col-span-3">
                <Button
                  type="submit"
                  className="w-full"
                  isLoading={isSubmitting}
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  <span>Create invite</span>
                </Button>
              </div>
            </form>

            {inviteError ? (
              <Alert variant="danger" title="Invitation error">
                {inviteError}
              </Alert>
            ) : null}

            {generatedInvite ? (
              <div className="rounded-lg border border-approved/30 bg-approved-tint p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <Link2 className="h-4 w-4 text-approved" aria-hidden="true" />
                    <span>
                      Invite link ready for {generatedInvite.email} (
                      {generatedInvite.role})
                    </span>
                  </div>
                  <Badge variant="approved">Expires in 7 days</Badge>
                </div>

                {generatedInvite.link ? (
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <Input
                      readOnly
                      aria-label="Generated invite link"
                      value={generatedInvite.link}
                      onFocus={(e) => e.currentTarget.select()}
                      className="font-mono text-xs bg-surface"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => void handleCopyLink()}
                      className="shrink-0"
                    >
                      {copied ? (
                        <>
                          <Check className="h-4 w-4 text-approved" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4" aria-hidden="true" />
                          <span>Copy link</span>
                        </>
                      )}
                    </Button>
                  </div>
                ) : (
                  <p className="text-xs text-muted">
                    Invite created, but no invite URL or token was returned by
                    the server.
                  </p>
                )}
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {membersQuery.isPending ? (
        <Skeleton className="h-56 w-full" />
      ) : membersQuery.isError ? (
        <Alert variant="danger" title="Unable to load members">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {getErrorMessage(
                membersQuery.error,
                "Failed to fetch project members."
              )}
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void membersQuery.refetch()}
            >
              Retry
            </Button>
          </div>
        </Alert>
      ) : members.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" aria-hidden="true" />}
          title="No members yet"
          description="Invite a developer or client to collaborate on this project."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Member</TableHead>
              <TableHead>Project role</TableHead>
              <TableHead>Account status</TableHead>
              <TableHead>Joined</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {members.map((member) => (
              <TableRow key={member.id}>
                <TableCell>
                  <div>
                    <p className="font-medium text-ink">{member.user.name}</p>
                    <p className="text-xs text-muted">{member.user.email}</p>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge
                    variant={
                      member.role === "LEAD"
                        ? "signature"
                        : member.role === "CLIENT"
                          ? "approved"
                          : "neutral"
                    }
                  >
                    {member.role}
                  </Badge>
                </TableCell>
                <TableCell>
                  <StatusBadge status={member.user.status ?? "ACTIVE"} />
                </TableCell>
                <TableCell className="text-xs text-muted">
                  {formatDate(member.createdAt)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}

export default function ProjectMembersPage() {
  return (
    <Suspense fallback={<Skeleton className="h-72 w-full" />}>
      <ProjectMembersContent />
    </Suspense>
  );
}
