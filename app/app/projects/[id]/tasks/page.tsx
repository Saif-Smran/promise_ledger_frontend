"use client";

import * as React from "react";
import { Suspense } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Ban,
  CheckSquare,
  Plus,
  ShieldAlert,
} from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type {
  PaginatedResult,
  ProjectMember,
  RequirementItem,
  TaskItem,
  TaskPriority,
  TaskStatus,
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
import { Dialog } from "@/components/ui/dialog";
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
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { PageTransition } from "@/components/ui/motion";
import { StatCounter } from "@/components/ui/performative";
import {
  ArchivedProjectNotice,
  formatDate,
  PaginationBar,
  QueryErrorAlert,
  useProjectDetail,
} from "@/components/workspace/workspace-helpers";

const PAGE_LIMIT = 20;

interface HydratedTaskItem extends TaskItem {
  requirement?: {
    id: string;
    code: string;
    deliveryStatus: string;
    projectId: string;
    currentVersion?: {
      id: string;
      title: string;
    } | null;
  };
  assignee?: {
    id: string;
    name: string;
    email: string;
  } | null;
}

interface RequirementWithoutTask {
  id: string;
  code: string;
  deliveryStatus: string;
  currentVersion: {
    id: string;
    title: string;
  } | null;
}

interface TasksListResponse extends PaginatedResult<HydratedTaskItem> {
  requirementsWithoutTasks?: RequirementWithoutTask[];
}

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

function parseBoolFilter(raw: string | null): "ALL" | "true" | "false" {
  if (raw === "true" || raw === "false") return raw;
  return "ALL";
}

function parseStatusFilter(raw: string | null): "ALL" | TaskStatus {
  if (
    raw === "TODO" ||
    raw === "IN_PROGRESS" ||
    raw === "REVIEW" ||
    raw === "DONE"
  ) {
    return raw;
  }
  return "ALL";
}

function priorityBadgeVariant(priority: TaskPriority) {
  switch (priority) {
    case "URGENT":
      return "danger" as const;
    case "HIGH":
      return "attention" as const;
    case "MEDIUM":
      return "signature" as const;
    default:
      return "neutral" as const;
  }
}

function TasksPageContent() {
  const params = useParams<{ id: string }>();
  const projectId = params?.id ?? "";
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuth();
  const { toast } = useToast();
  const { isLead, isArchived } = useProjectDetail(projectId);

  const mineFilter = searchParams.get("mine") === "true";
  const statusFilter = parseStatusFilter(searchParams.get("status"));
  const blockedFilter = parseBoolFilter(searchParams.get("isBlocked"));
  const reviewFilter = parseBoolFilter(searchParams.get("needsReview"));
  const rawPage = Number.parseInt(searchParams.get("page") ?? "1", 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;

  // Assign task modal state (Lead only)
  const [assignOpen, setAssignOpen] = React.useState(false);
  const [reqId, setReqId] = React.useState("");
  const [taskTitle, setTaskTitle] = React.useState("");
  const [taskPriority, setTaskPriority] =
    React.useState<TaskPriority>("MEDIUM");
  const [taskDueDate, setTaskDueDate] = React.useState("");
  const [taskAssigneeId, setTaskAssigneeId] = React.useState("");
  const [assignError, setAssignError] = React.useState<string | null>(null);

  // Blocker modal state
  const [blockerTask, setBlockerTask] = React.useState<HydratedTaskItem | null>(
    null
  );
  const [blockerReason, setBlockerReason] = React.useState("");

  const tasksQuery = useQuery<TasksListResponse>({
    queryKey: [
      "project",
      projectId,
      "tasks",
      {
        mine: mineFilter,
        status: statusFilter,
        isBlocked: blockedFilter,
        needsReview: reviewFilter,
        page,
        limit: PAGE_LIMIT,
      },
    ],
    queryFn: () => {
      const qs = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_LIMIT),
      });
      if (mineFilter) qs.set("mine", "true");
      if (statusFilter !== "ALL") qs.set("status", statusFilter);
      if (blockedFilter !== "ALL") qs.set("isBlocked", blockedFilter);
      if (reviewFilter !== "ALL") qs.set("needsReview", reviewFilter);
      return api.get<TasksListResponse>(
        `/projects/${encodeURIComponent(projectId)}/tasks?${qs.toString()}`
      );
    },
    enabled: Boolean(projectId),
  });

  const requirementsQuery = useQuery<PaginatedResult<RequirementItem>>({
    queryKey: ["project", projectId, "requirements", { limit: 100 }],
    queryFn: () =>
      api.get<PaginatedResult<RequirementItem>>(
        `/projects/${encodeURIComponent(projectId)}/requirements?limit=100`
      ),
    enabled: Boolean(projectId) && isLead,
  });

  const membersQuery = useQuery<ProjectMember[]>({
    queryKey: ["project", projectId, "members"],
    queryFn: async () => {
      const res = await api.get<MembersResponse>(
        `/projects/${encodeURIComponent(projectId)}/members`
      );
      return unwrapMembers(res);
    },
    enabled: Boolean(projectId) && isLead,
  });

  const createTaskMutation = useMutation({
    mutationFn: async () => {
      if (!reqId) {
        throw new Error("Select an approved requirement.");
      }
      if (!taskTitle.trim()) {
        throw new Error("Task title is required.");
      }
      return api.post(`/projects/${encodeURIComponent(projectId)}/tasks`, {
        requirementId: reqId,
        title: taskTitle.trim(),
        priority: taskPriority,
        dueDate: taskDueDate || null,
        assigneeId: taskAssigneeId || null,
      });
    },
    onSuccess: async () => {
      setAssignOpen(false);
      setReqId("");
      setTaskTitle("");
      setTaskPriority("MEDIUM");
      setTaskDueDate("");
      setTaskAssigneeId("");
      setAssignError(null);
      await queryClient.invalidateQueries({
        queryKey: ["project", projectId, "tasks"],
      });
      await queryClient.invalidateQueries({
        queryKey: ["project", projectId, "requirements"],
      });
      toast({
        title: "Task assigned",
        description: "The task has been added to the project ledger.",
        variant: "success",
      });
    },
    onError: (err) => {
      setAssignError(getErrorMessage(err, "Unable to create task."));
    },
  });

  const updateTaskMutation = useMutation({
    mutationFn: ({
      taskId,
      body,
    }: {
      taskId: string;
      body: {
        status?: TaskStatus;
        assigneeId?: string | null;
        isBlocked?: boolean;
        blockedReason?: string | null;
        needsReview?: boolean;
      };
    }) => api.patch(`/tasks/${encodeURIComponent(taskId)}`, body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["project", projectId, "tasks"],
      });
      await queryClient.invalidateQueries({
        queryKey: ["project", projectId, "requirements"],
      });
      toast({
        title: "Task updated",
        variant: "success",
      });
    },
    onError: (err) => {
      toast({
        title: "Update failed",
        description: getErrorMessage(err, "Unable to update task."),
        variant: "danger",
      });
    },
  });

  function updateFilters(updates: {
    mine?: boolean;
    status?: "ALL" | TaskStatus;
    isBlocked?: "ALL" | "true" | "false";
    needsReview?: "ALL" | "true" | "false";
    page?: number;
  }) {
    const next = new URLSearchParams(searchParams.toString());

    if (updates.mine !== undefined) {
      if (updates.mine) next.set("mine", "true");
      else next.delete("mine");
      next.set("page", "1");
    }
    if (updates.status !== undefined) {
      if (updates.status === "ALL") next.delete("status");
      else next.set("status", updates.status);
      next.set("page", "1");
    }
    if (updates.isBlocked !== undefined) {
      if (updates.isBlocked === "ALL") next.delete("isBlocked");
      else next.set("isBlocked", updates.isBlocked);
      next.set("page", "1");
    }
    if (updates.needsReview !== undefined) {
      if (updates.needsReview === "ALL") next.delete("needsReview");
      else next.set("needsReview", updates.needsReview);
      next.set("page", "1");
    }
    if (updates.page !== undefined) {
      next.set("page", String(updates.page));
    }

    const qs = next.toString();
    router.push(
      qs
        ? `/app/projects/${projectId}/tasks?${qs}`
        : `/app/projects/${projectId}/tasks`
    );
  }

  function openAssignModal(prefillRequirementId = "") {
    setAssignError(null);
    setReqId(prefillRequirementId);
    setTaskTitle("");
    setTaskPriority("MEDIUM");
    setTaskDueDate("");
    setTaskAssigneeId("");
    setAssignOpen(true);
  }

  const tasks = tasksQuery.data?.items ?? [];
  const total = tasksQuery.data?.total ?? 0;
  const requirementsWithoutTasks =
    tasksQuery.data?.requirementsWithoutTasks ?? [];

  const approvedReqs = requirementsQuery.data?.items ?? [];
  const teamMembers = (membersQuery.data ?? []).filter(
    (m) => m.role === "LEAD" || m.role === "DEVELOPER"
  );

  const hasActiveFilters =
    mineFilter ||
    statusFilter !== "ALL" ||
    blockedFilter !== "ALL" ||
    reviewFilter !== "ALL";

  const activeCount = tasks.filter(
    (t) => t.status === "IN_PROGRESS" || t.status === "REVIEW"
  ).length;
  const doneCount = tasks.filter((t) => t.status === "DONE").length;
  const flaggedCount = tasks.filter(
    (t) => t.needsReview || t.isBlocked
  ).length;

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,33,61,0.04)] sm:p-6">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-signature/20 bg-signature-tint text-signature">
            <CheckSquare className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              Tasks
            </h1>
            <p className="mt-0.5 text-sm text-muted">
              Implementation work tied to approved requirements. Only the Team
              Lead can mark tasks Done.
            </p>
          </div>
        </div>

        {isLead ? (
          <Button
            onClick={() => openAssignModal()}
            disabled={isArchived}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Assign task</span>
          </Button>
        ) : null}
      </div>

      {!tasksQuery.isPending && !tasksQuery.isError && total > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Total tasks
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-ink tabular-nums">
                <StatCounter target={total} durationMs={450} />
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Active / In review
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-signature tabular-nums">
                <StatCounter target={activeCount} durationMs={450} />
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Done (page)
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-approved tabular-nums">
                <StatCounter target={doneCount} durationMs={450} />
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Needs review / Blocked
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-attention tabular-nums">
                <StatCounter target={flaggedCount} durationMs={450} />
              </p>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {isArchived ? <ArchivedProjectNotice /> : null}

      {/* Highlight approved requirements that have 0 tasks yet */}
      {requirementsWithoutTasks.length > 0 ? (
        <Card className="border-attention/40 bg-attention-tint/40">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <AlertCircle
                className="h-4 w-4 text-attention"
                aria-hidden="true"
              />
              <CardTitle className="text-sm">
                Approved requirements without tasks (
                {requirementsWithoutTasks.length})
              </CardTitle>
            </div>
            <CardDescription>
              These approved requirements have no tasks assigned yet and cannot
              be marked delivered until tasks are completed.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {requirementsWithoutTasks.map((req) => (
              <div
                key={req.id}
                className="inline-flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-1.5 text-xs"
              >
                <span className="font-mono font-semibold text-ink">
                  {req.code}
                </span>
                <span className="max-w-xs truncate text-muted">
                  {req.currentVersion?.title ?? "Untitled"}
                </span>
                {isLead && !isArchived ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => openAssignModal(req.id)}
                  >
                    Assign task
                  </Button>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {/* URL-synced filters */}
      <div className="grid gap-3 rounded-xl border border-border bg-surface p-4 shadow-[0_1px_2px_rgba(20,33,61,0.03)] sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
        <div className="space-y-1">
          <Label htmlFor="tasks-filter-status">Status</Label>
          <Select
            id="tasks-filter-status"
            value={statusFilter}
            onChange={(e) =>
              updateFilters({ status: e.target.value as "ALL" | TaskStatus })
            }
          >
            <option value="ALL">All statuses</option>
            <option value="TODO">To do</option>
            <option value="IN_PROGRESS">In progress</option>
            <option value="REVIEW">In review</option>
            <option value="DONE">Done</option>
          </Select>
        </div>

        <div className="space-y-1">
          <Label htmlFor="tasks-filter-blocked">Blocked</Label>
          <Select
            id="tasks-filter-blocked"
            value={blockedFilter}
            onChange={(e) =>
              updateFilters({
                isBlocked: e.target.value as "ALL" | "true" | "false",
              })
            }
          >
            <option value="ALL">Any blocked state</option>
            <option value="true">Blocked only</option>
            <option value="false">Not blocked</option>
          </Select>
        </div>

        <div className="space-y-1">
          <Label htmlFor="tasks-filter-review">Needs review</Label>
          <Select
            id="tasks-filter-review"
            value={reviewFilter}
            onChange={(e) =>
              updateFilters({
                needsReview: e.target.value as "ALL" | "true" | "false",
              })
            }
          >
            <option value="ALL">Any review state</option>
            <option value="true">Needs review only</option>
            <option value="false">No review needed</option>
          </Select>
        </div>

        <div className="flex items-center gap-2 pt-2 lg:pt-0">
          <input
            id="tasks-filter-mine"
            type="checkbox"
            checked={mineFilter}
            onChange={(e) => updateFilters({ mine: e.target.checked })}
            className="h-4 w-4 rounded border-border-strong text-signature"
          />
          <Label htmlFor="tasks-filter-mine" className="cursor-pointer">
            Assigned to me
          </Label>
        </div>

        <div className="flex justify-start lg:justify-end">
          {hasActiveFilters ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                updateFilters({
                  mine: false,
                  status: "ALL",
                  isBlocked: "ALL",
                  needsReview: "ALL",
                })
              }
            >
              Clear filters
            </Button>
          ) : null}
        </div>
      </div>

      {tasksQuery.isPending ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading tasks">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-56 w-full" />
        </div>
      ) : tasksQuery.isError ? (
        <QueryErrorAlert
          title="Unable to load tasks"
          error={tasksQuery.error}
          fallback="Failed to fetch project tasks."
          onRetry={() => void tasksQuery.refetch()}
        />
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="h-5 w-5" aria-hidden="true" />}
          title={
            hasActiveFilters ? "No tasks match these filters" : "No tasks yet"
          }
          description={
            hasActiveFilters
              ? "Adjust or clear your filters to see other tasks."
              : "Assign tasks to approved requirements so developers can start implementation."
          }
          action={
            isLead && !isArchived && !hasActiveFilters ? (
              <Button onClick={() => openAssignModal()}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Assign task</span>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Task</TableHead>
                <TableHead>Requirement</TableHead>
                <TableHead>Assignee</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Flags</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tasks.map((task) => {
                const isOwnTask =
                  Boolean(currentUser?.id) &&
                  task.assigneeId === currentUser?.id;
                const canDevEdit = !isLead && isOwnTask && !isArchived;
                const canLeadEdit = isLead && !isArchived;

                return (
                  <TableRow key={task.id}>
                    <TableCell className="max-w-xs">
                      <p className="font-medium text-ink">{task.title}</p>
                      {task.dueDate ? (
                        <p className="mt-0.5 text-xs text-muted">
                          Due {formatDate(task.dueDate)}
                        </p>
                      ) : null}
                    </TableCell>

                    <TableCell className="whitespace-nowrap">
                      <span className="font-mono text-xs font-semibold text-ink">
                        {task.requirement?.code ?? "—"}
                      </span>
                    </TableCell>

                    <TableCell className="min-w-36">
                      {canLeadEdit ? (
                        <Select
                          aria-label={`Assignee for ${task.title}`}
                          value={task.assigneeId ?? ""}
                          disabled={updateTaskMutation.isPending}
                          onChange={(e) =>
                            updateTaskMutation.mutate({
                              taskId: task.id,
                              body: {
                                assigneeId: e.target.value || null,
                              },
                            })
                          }
                          className="h-8 text-xs"
                        >
                          <option value="">Unassigned</option>
                          {teamMembers.map((member) => (
                            <option key={member.userId} value={member.userId}>
                              {member.user.name} ({member.role})
                            </option>
                          ))}
                        </Select>
                      ) : (
                        <span className="text-xs text-ink">
                          {task.assignee?.name ?? (
                            <span className="text-muted">Unassigned</span>
                          )}
                        </span>
                      )}
                    </TableCell>

                    <TableCell className="whitespace-nowrap">
                      <Badge variant={priorityBadgeVariant(task.priority)}>
                        {task.priority}
                      </Badge>
                    </TableCell>

                    <TableCell className="min-w-36">
                      {canLeadEdit ? (
                        <Select
                          aria-label={`Status for ${task.title}`}
                          value={task.status}
                          disabled={updateTaskMutation.isPending}
                          onChange={(e) =>
                            updateTaskMutation.mutate({
                              taskId: task.id,
                              body: { status: e.target.value as TaskStatus },
                            })
                          }
                          className="h-8 text-xs"
                        >
                          <option value="TODO">To do</option>
                          <option value="IN_PROGRESS">In progress</option>
                          <option value="REVIEW">In review</option>
                          <option value="DONE">Done</option>
                        </Select>
                      ) : canDevEdit ? (
                        <Select
                          aria-label={`Status for ${task.title}`}
                          value={task.status}
                          disabled={
                            updateTaskMutation.isPending ||
                            task.status === "DONE"
                          }
                          onChange={(e) =>
                            updateTaskMutation.mutate({
                              taskId: task.id,
                              body: { status: e.target.value as TaskStatus },
                            })
                          }
                          className="h-8 text-xs"
                        >
                          <option value="TODO">To do</option>
                          <option value="IN_PROGRESS">In progress</option>
                          <option value="REVIEW">In review</option>
                          {task.status === "DONE" ? (
                            <option value="DONE" disabled>
                              Done (Lead verified)
                            </option>
                          ) : null}
                        </Select>
                      ) : (
                        <StatusBadge status={task.status} />
                      )}
                    </TableCell>

                    <TableCell className="max-w-xs">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {task.needsReview ? (
                          <StatusBadge status="NEEDS_REVIEW" />
                        ) : null}
                        {task.isBlocked ? (
                          <StatusBadge status="BLOCKED" />
                        ) : null}
                        {!task.needsReview && !task.isBlocked ? (
                          <span className="text-xs text-muted">—</span>
                        ) : null}
                      </div>
                      {task.isBlocked && task.blockedReason ? (
                        <p className="mt-1 text-xs text-danger">
                          {task.blockedReason}
                        </p>
                      ) : null}
                    </TableCell>

                    <TableCell className="text-right whitespace-nowrap">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        {canLeadEdit && task.needsReview ? (
                          <Button
                            variant="secondary"
                            size="sm"
                            className="h-8 px-2.5 text-xs"
                            disabled={updateTaskMutation.isPending}
                            onClick={() =>
                              updateTaskMutation.mutate({
                                taskId: task.id,
                                body: { needsReview: false },
                              })
                            }
                          >
                            <ShieldAlert
                              className="h-3.5 w-3.5 text-attention"
                              aria-hidden="true"
                            />
                            <span>Clear review</span>
                          </Button>
                        ) : null}

                        {canLeadEdit || canDevEdit ? (
                          task.isBlocked ? (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 px-2.5 text-xs"
                              disabled={updateTaskMutation.isPending}
                              onClick={() =>
                                updateTaskMutation.mutate({
                                  taskId: task.id,
                                  body: { isBlocked: false, blockedReason: null },
                                })
                              }
                            >
                              Unblock
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 px-2.5 text-xs text-danger hover:bg-danger-tint"
                              disabled={updateTaskMutation.isPending}
                              onClick={() => {
                                setBlockerTask(task);
                                setBlockerReason(task.blockedReason ?? "");
                              }}
                            >
                              <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Block</span>
                            </Button>
                          )
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          <PaginationBar
            page={page}
            limit={PAGE_LIMIT}
            total={total}
            onPageChange={(nextPage) => updateFilters({ page: nextPage })}
          />
        </div>
      )}

      {/* Lead-only Assign Task dialog */}
      <Dialog
        open={assignOpen}
        onOpenChange={setAssignOpen}
        title="Assign task"
        description="Create a task linked to an approved requirement."
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setAssignOpen(false)}
              disabled={createTaskMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="assign-task-form"
              isLoading={createTaskMutation.isPending}
            >
              Assign task
            </Button>
          </>
        }
      >
        <form
          id="assign-task-form"
          onSubmit={(e) => {
            e.preventDefault();
            setAssignError(null);
            createTaskMutation.mutate();
          }}
          className="space-y-4"
          noValidate
        >
          {assignError ? (
            <Alert variant="danger" title="Could not assign task">
              {assignError}
            </Alert>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="assign-req" required>
              Approved requirement
            </Label>
            <Select
              id="assign-req"
              value={reqId}
              onChange={(e) => setReqId(e.target.value)}
              disabled={createTaskMutation.isPending}
            >
              <option value="">Select requirement…</option>
              {approvedReqs.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} — {r.currentVersion?.title ?? "Untitled"}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="assign-title" required>
              Task title
            </Label>
            <Input
              id="assign-title"
              placeholder="e.g. Build login endpoint and session cookie tests"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              disabled={createTaskMutation.isPending}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="assign-priority">Priority</Label>
              <Select
                id="assign-priority"
                value={taskPriority}
                onChange={(e) =>
                  setTaskPriority(e.target.value as TaskPriority)
                }
                disabled={createTaskMutation.isPending}
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="assign-due">Due date</Label>
              <Input
                id="assign-due"
                type="date"
                value={taskDueDate}
                onChange={(e) => setTaskDueDate(e.target.value)}
                disabled={createTaskMutation.isPending}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="assign-assignee">Assignee</Label>
            <Select
              id="assign-assignee"
              value={taskAssigneeId}
              onChange={(e) => setTaskAssigneeId(e.target.value)}
              disabled={createTaskMutation.isPending}
            >
              <option value="">Unassigned</option>
              {teamMembers.map((member) => (
                <option key={member.userId} value={member.userId}>
                  {member.user.name} ({member.role})
                </option>
              ))}
            </Select>
          </div>
        </form>
      </Dialog>

      {/* Mark Blocked dialog */}
      <Dialog
        open={Boolean(blockerTask)}
        onOpenChange={(open) => {
          if (!open) setBlockerTask(null);
        }}
        title="Flag task as blocked"
        description={
          blockerTask
            ? `Explain what is blocking "${blockerTask.title}".`
            : undefined
        }
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setBlockerTask(null)}
              disabled={updateTaskMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={updateTaskMutation.isPending}
              onClick={() => {
                if (!blockerTask) return;
                updateTaskMutation.mutate(
                  {
                    taskId: blockerTask.id,
                    body: {
                      isBlocked: true,
                      blockedReason: blockerReason.trim() || null,
                    },
                  },
                  {
                    onSuccess: () => setBlockerTask(null),
                  }
                );
              }}
            >
              Mark blocked
            </Button>
          </>
        }
      >
        <div className="space-y-1.5">
          <Label htmlFor="blocker-reason-input">Blocker reason</Label>
          <Textarea
            id="blocker-reason-input"
            rows={3}
            placeholder="Describe what dependency, clarification, or environment issue is blocking progress..."
            value={blockerReason}
            onChange={(e) => setBlockerReason(e.target.value)}
          />
        </div>
      </Dialog>
    </PageTransition>
  );
}

export default function ProjectTasksPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-56" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <TasksPageContent />
    </Suspense>
  );
}
