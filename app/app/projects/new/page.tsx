"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, FolderPlus } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import type { ProjectSummary } from "@/lib/types";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";

const createProjectSchema = z.object({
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

type CreateProjectValues = z.infer<typeof createProjectSchema>;

type CreateProjectResponse = ProjectSummary | { project: ProjectSummary };

export default function NewProjectPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [submitError, setSubmitError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateProjectValues>({
    resolver: zodResolver(createProjectSchema),
    defaultValues: {
      name: "",
      description: "",
    },
  });

  async function onSubmit(values: CreateProjectValues) {
    setSubmitError(null);
    try {
      const payload = {
        name: values.name,
        ...(values.description ? { description: values.description } : {}),
      };
      const res = await api.post<CreateProjectResponse>("/projects", payload);
      const created = "project" in res ? res.project : res;

      await queryClient.invalidateQueries({ queryKey: ["projects"] });
      toast({
        title: "Project created",
        description: `"${created.name}" is ready for sources and team members.`,
        variant: "success",
      });
      router.replace(`/app/projects/${created.id}/overview`);
    } catch (err) {
      setSubmitError(
        getErrorMessage(err, "Unable to create project. Please try again.")
      );
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link
          href="/app/projects"
          className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to projects</span>
        </Link>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-ink">
          New project
        </h1>
        <p className="mt-1 text-sm text-muted">
          You will be assigned as Team Lead and can invite developers and a
          client.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Project details</CardTitle>
          <CardDescription>
            Give the project a clear name that both your engineering team and
            client recognize.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="space-y-4"
            noValidate
          >
            {submitError ? (
              <Alert variant="danger" title="Could not create project">
                {submitError}
              </Alert>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="project-name" required>
                Project name
              </Label>
              <Input
                id="project-name"
                type="text"
                placeholder="Acme Client Portal"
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
              <Label htmlFor="project-description">Description</Label>
              <Textarea
                id="project-description"
                rows={4}
                placeholder="Brief summary of deliverables, timeline, or client scope..."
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

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <Link
                href="/app/projects"
                className={buttonVariants({ variant: "secondary", size: "md" })}
              >
                Cancel
              </Link>
              <Button type="submit" isLoading={isSubmitting}>
                <FolderPlus className="h-4 w-4" aria-hidden="true" />
                <span>Create project</span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
