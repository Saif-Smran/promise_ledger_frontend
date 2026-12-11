"use client";

import * as React from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowRight,
  CheckSquare,
  Compass,
  FileText,
  GitPullRequest,
  ListChecks,
  Paperclip,
  Save,
  Users,
} from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import type { ProjectSummary } from "@/lib/types";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import {
  HoverLift,
  PageTransition,
  StaggerItem,
  StaggerList,
} from "@/components/ui/motion";
import { EyebrowPill, StatCounter } from "@/components/ui/performative";

type ProjectDetailResponse = ProjectSummary | { project: ProjectSummary };

const editProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Project name must be at least 2 characters")
    .max(120, "Project name is too long"),
  description: z
    .string()
    .trim()
    .max(1000, "Description must be 1000 characters or fewer")
    .optional(),
});

type EditProjectValues = z.infer<typeof editProjectSchema>;

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function ProjectOverviewContent() {
  const params = useParams<{ id: string }>();
  const projectId = params?.id ?? "";
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [saveError, setSaveError] = React.useState<string | null>(null);

  const projectQuery = useQuery<ProjectSummary>({
    queryKey: ["project", projectId],
    queryFn: async () => {
      const res = await api.get<ProjectDetailResponse>(
        `/projects/${encodeURIComponent(projectId)}`
      );
      return "project" in res ? res.project : res;
    },
    enabled: Boolean(projectId),
  });

  const project = projectQuery.data;
  const myRole = project ? (project.myRole ?? project.role) : undefined;
  const isLead = myRole === "LEAD";

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<EditProjectValues>({
    resolver: zodResolver(editProjectSchema),
    defaultValues: {
      name: "",
      description: "",
    },
  });

  React.useEffect(() => {
    if (project) {
      reset({
        name: project.name,
        description: project.description ?? "",
      });
    }
  }, [project, reset]);

  async function onSubmit(values: EditProjectValues) {
    setSaveError(null);
    try {
      const res = await api.patch<ProjectDetailResponse>(
        `/projects/${encodeURIComponent(projectId)}`,
        {
          name: values.name,
          description: values.description || null,
        }
      );
      const updated = "project" in res ? res.project : res;
      queryClient.setQueryData(["project", projectId], updated);
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
      reset({
        name: updated.name,
        description: updated.description ?? "",
      });
      toast({
        title: "Project updated",
        description: "Project details have been saved.",
        variant: "success",
      });
    } catch (err) {
      setSaveError(
        getErrorMessage(err, "Unable to save project changes.")
      );
    }
  }

  if (projectQuery.isPending) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-32 w-full" />
        <div className="grid gap-4 sm:grid-cols-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (projectQuery.isError || !project) {
    return (
      <Alert variant="danger" title="Could not load overview">
        {getErrorMessage(projectQuery.error, "Failed to load project overview.")}
      </Alert>
    );
  }

  const counts = project._count ?? project.counts ?? {};
  const quickLinks = [
    {
      label: "Sources",
      description: "Upload transcripts, notes, PDFs, or screenshots",
      href: `/app/projects/${project.id}/sources`,
      count: counts.sources,
      icon: Paperclip,
    },
    {
      label: "Documents",
      description: "Review AI drafts and send documents for approval",
      href: `/app/projects/${project.id}/documents`,
      count: counts.documents,
      icon: FileText,
    },
    {
      label: "Requirements",
      description: "Approved scope ledger, history, and delivery",
      href: `/app/projects/${project.id}/requirements`,
      count: counts.requirements,
      icon: ListChecks,
    },
    {
      label: "Tasks",
      description: "Assign implementation work and track blockers",
      href: `/app/projects/${project.id}/tasks`,
      count: counts.tasks,
      icon: CheckSquare,
    },
    {
      label: "Requests",
      description: "Review and decide client feature requests",
      href: `/app/projects/${project.id}/requests`,
      count: counts.featureRequests,
      icon: GitPullRequest,
    },
    {
      label: "Scope check",
      description: "Test client messages against approved requirements",
      href: `/app/projects/${project.id}/scope-check`,
      count: undefined,
      icon: Compass,
    },
    {
      label: "Members",
      description: "View team roster and invite developers or clients",
      href: `/app/projects/${project.id}/members`,
      count: counts.members,
      icon: Users,
    },
  ];

  return (
    <PageTransition className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-2">
              <EyebrowPill statusColor="var(--approved)">
                <span>Project Ledger</span>
              </EyebrowPill>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-semibold tracking-tight text-ink">
                  {project.name}
                </h1>
                <StatusBadge status={project.status} />
                {myRole ? <Badge variant="neutral">{myRole}</Badge> : null}
              </div>
              <CardDescription>
                {project.description || "No project description provided yet."}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-6 border-t border-border/80 pt-4 text-xs text-muted tabular-nums">
          <div>
            <span className="font-medium text-ink">Created:</span>{" "}
            {formatDateTime(project.createdAt)}
          </div>
          <div>
            <span className="font-medium text-ink">Last updated:</span>{" "}
            {formatDateTime(project.updatedAt)}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              Approved requirements
            </p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-ink tabular-nums">
              <StatCounter target={counts.requirements ?? 0} durationMs={500} />
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              Tracked tasks
            </p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-signature tabular-nums">
              <StatCounter target={counts.tasks ?? 0} durationMs={500} />
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              Request documents
            </p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-ink tabular-nums">
              <StatCounter target={counts.documents ?? 0} durationMs={500} />
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              Team &amp; client members
            </p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-approved tabular-nums">
              <StatCounter target={counts.members ?? 0} durationMs={500} />
            </p>
          </CardContent>
        </Card>
      </div>

      <section aria-labelledby="quick-links-heading" className="space-y-3">
        <h2
          id="quick-links-heading"
          className="text-xs font-semibold uppercase tracking-wider text-muted"
        >
          Workspace sections
        </h2>
        <StaggerList className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {quickLinks.map((item) => {
            const Icon = item.icon;
            return (
              <StaggerItem key={item.href}>
                <HoverLift className="h-full">
                  <Link href={item.href} className="group block h-full">
                    <Card className="h-full transition-colors group-hover:border-signature/50 group-hover:shadow-sm">
                      <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 text-sm font-semibold text-ink group-hover:text-signature">
                              <Icon className="h-4 w-4 text-signature" aria-hidden="true" />
                              <span>{item.label}</span>
                            </span>
                            {typeof item.count === "number" ? (
                              <Badge variant="neutral" className="tabular-nums">
                                <StatCounter target={item.count} durationMs={550} />
                              </Badge>
                            ) : null}
                          </div>
                          <p className="text-xs leading-relaxed text-muted">
                            {item.description}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-signature">
                          <span>Open {item.label.toLowerCase()}</span>
                          <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                        </span>
                      </CardContent>
                    </Card>
                  </Link>
                </HoverLift>
              </StaggerItem>
            );
          })}
        </StaggerList>
      </section>

      {isLead ? (
        <Card>
          <CardHeader>
            <CardTitle>Project settings</CardTitle>
            <CardDescription>
              Only the Team Lead can edit the project name and description.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSubmit(onSubmit)}
              className="space-y-4"
              noValidate
            >
              {saveError ? (
                <Alert variant="danger" title="Save failed">
                  {saveError}
                </Alert>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="overview-name" required>
                  Project name
                </Label>
                <Input
                  id="overview-name"
                  type="text"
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
                <Label htmlFor="overview-description">Description</Label>
                <Textarea
                  id="overview-description"
                  rows={3}
                  error={Boolean(errors.description)}
                  disabled={isSubmitting}
                  {...register("description")}
                />
                {errors.description ? (
                  <p className="text-xs text-danger" role="alert">
                    {errors.description.message}
                  </p>
                ) : null}
              </div>

              <div className="flex justify-end">
                <Button
                  type="submit"
                  isLoading={isSubmitting}
                  disabled={!isDirty}
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>Save changes</span>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}
    </PageTransition>
  );
}

export default function ProjectOverviewPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-32 w-full" />
          <div className="grid gap-4 sm:grid-cols-3">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        </div>
      }
    >
      <ProjectOverviewContent />
    </Suspense>
  );
}
