"use client";

import * as React from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  FileText,
  FileUp,
  Paperclip,
  RefreshCw,
  Upload,
} from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import type { PaginatedResult, SourceItem } from "@/lib/types";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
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
import { cn } from "@/components/ui/cn";
import { LottiePlayer } from "@/components/ui/lottie-player";
import { PageTransition } from "@/components/ui/motion";
import { StatCounter } from "@/components/ui/performative";
import {
  ArchivedProjectNotice,
  formatDateTime,
  QueryErrorAlert,
  useProjectDetail,
} from "@/components/workspace/workspace-helpers";

const MAX_FILE_BYTES = 4 * 1024 * 1024;
const ALLOWED_EXTENSIONS = [".txt", ".vtt", ".pdf", ".jpg", ".jpeg", ".png"];

interface WorkspaceSourceItem extends SourceItem {
  draftDocumentId?: string | null;
  documentId?: string | null;
  draftDocument?: {
    id: string;
    number?: number;
    revision?: number;
  } | null;
  uploadedBy?: {
    id: string;
    name: string;
  } | null;
}

type SourcesResponse =
  | WorkspaceSourceItem[]
  | PaginatedResult<WorkspaceSourceItem>
  | { sources: WorkspaceSourceItem[] };

function unwrapSources(
  data: SourcesResponse | undefined
): WorkspaceSourceItem[] {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if ("items" in data && Array.isArray(data.items)) return data.items;
  if ("sources" in data && Array.isArray(data.sources)) return data.sources;
  return [];
}

function resolveDraftDocId(source: WorkspaceSourceItem): string | null {
  return (
    source.draftDocumentId ??
    source.documentId ??
    source.draftDocument?.id ??
    null
  );
}

function getSourcePreview(source: WorkspaceSourceItem): string {
  if (source.rawText) {
    const trimmed = source.rawText.trim().replace(/\s+/g, " ");
    return trimmed.length > 90 ? `${trimmed.slice(0, 90)}…` : trimmed;
  }
  if (source.fileKey) {
    const parts = source.fileKey.split(/[/\\]/);
    return parts[parts.length - 1] || source.fileKey;
  }
  return `${source.type} source`;
}

function hasAllowedExtension(filename: string): boolean {
  const lower = filename.toLowerCase();
  return ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

function SourcesPageContent() {
  const params = useParams<{ id: string }>();
  const projectId = params?.id ?? "";
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { isArchived } = useProjectDetail(projectId);

  const [mode, setMode] = React.useState<"TEXT" | "FILE">("TEXT");
  const [rawText, setRawText] = React.useState("");
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [retryingId, setRetryingId] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const sourcesQuery = useQuery<WorkspaceSourceItem[]>({
    queryKey: ["project", projectId, "sources"],
    queryFn: async () => {
      const res = await api.get<SourcesResponse>(
        `/projects/${encodeURIComponent(projectId)}/sources?limit=50`
      );
      return unwrapSources(res);
    },
    enabled: Boolean(projectId),
    refetchInterval: (query) => {
      const list = query.state.data ?? [];
      const hasPending = list.some(
        (item) => item.status === "QUEUED" || item.status === "PROCESSING"
      );
      return hasPending ? 2000 : false;
    },
  });

  const createSourceMutation = useMutation({
    mutationFn: async () => {
      if (mode === "TEXT") {
        const trimmed = rawText.trim();
        if (!trimmed) {
          throw new Error("Paste meeting notes or a transcript before submitting.");
        }
        return api.post<{ source?: WorkspaceSourceItem } | WorkspaceSourceItem>(
          `/projects/${encodeURIComponent(projectId)}/sources`,
          { type: "TEXT", rawText: trimmed }
        );
      }

      if (!selectedFile) {
        throw new Error("Choose a file to upload.");
      }
      if (!hasAllowedExtension(selectedFile.name)) {
        throw new Error(
          "Unsupported file type. Allowed formats: .txt, .vtt, .pdf, .jpg, .png."
        );
      }
      if (selectedFile.size === 0) {
        throw new Error("The selected file is empty.");
      }
      if (selectedFile.size > MAX_FILE_BYTES) {
        throw new Error("File exceeds the 4 MB maximum size limit.");
      }

      const formData = new FormData();
      formData.append("file", selectedFile);
      return api.upload<{ source?: WorkspaceSourceItem } | WorkspaceSourceItem>(
        `/projects/${encodeURIComponent(projectId)}/sources`,
        formData
      );
    },
    onSuccess: async () => {
      setFormError(null);
      setRawText("");
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      await queryClient.invalidateQueries({
        queryKey: ["project", projectId, "sources"],
      });
      await queryClient.invalidateQueries({ queryKey: ["project", projectId] });
      toast({
        title: "Source queued for AI extraction",
        description:
          "PromiseLedger is extracting requirements and open questions into a draft document.",
        variant: "success",
      });
    },
    onError: (err) => {
      setFormError(
        getErrorMessage(err, "Unable to upload source. Please try again.")
      );
    },
  });

  const retryMutation = useMutation({
    mutationFn: (sourceId: string) =>
      api.post(`/sources/${encodeURIComponent(sourceId)}/retry`),
    onMutate: (sourceId) => {
      setRetryingId(sourceId);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["project", projectId, "sources"],
      });
      toast({
        title: "Retry queued",
        description: "The failed source has been re-queued for processing.",
        variant: "success",
      });
    },
    onError: (err) => {
      toast({
        title: "Retry failed",
        description: getErrorMessage(err, "Could not retry source processing."),
        variant: "danger",
      });
    },
    onSettled: () => {
      setRetryingId(null);
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    createSourceMutation.mutate();
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setFormError(null);
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (!hasAllowedExtension(file.name)) {
      setFormError(
        "Unsupported file type. Allowed formats: .txt, .vtt, .pdf, .jpg, .png."
      );
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setFormError("File exceeds the 4 MB maximum size limit.");
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  }

  const sources = sourcesQuery.data ?? [];
  const hasActiveJobs = sources.some(
    (s) => s.status === "QUEUED" || s.status === "PROCESSING"
  );
  const readyCount = sources.filter((s) => s.status === "READY").length;
  const activeCount = sources.filter(
    (s) => s.status === "QUEUED" || s.status === "PROCESSING"
  ).length;

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,33,61,0.04)] sm:p-6">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-signature/20 bg-signature-tint text-signature">
            <Paperclip className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              Sources
            </h1>
            <p className="mt-0.5 text-sm text-muted">
              Paste meeting transcripts or upload notes, PDFs, and screenshots to
              generate a reviewable draft document.
            </p>
          </div>
        </div>

        {hasActiveJobs ? (
          <Badge variant="signature" className="self-center">
            <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" />
            <span>Auto-refreshing every 2s</span>
          </Badge>
        ) : null}
      </div>

      {!sourcesQuery.isPending && !sourcesQuery.isError && sources.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <Card>
            <CardContent className="p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Uploaded sources
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-ink tabular-nums">
                <StatCounter target={sources.length} durationMs={450} />
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Ready drafts
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-approved tabular-nums">
                <StatCounter target={readyCount} durationMs={450} />
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                In extraction queue
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-signature tabular-nums">
                <StatCounter target={activeCount} durationMs={450} />
              </p>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {hasActiveJobs || createSourceMutation.isPending ? (
        <div className="flex items-center gap-3 rounded-xl border border-signature/25 bg-signature-tint/50 px-4 py-3 text-sm text-ink">
          <LottiePlayer name="ai-extract" size={38} />
          <div>
            <p className="font-medium text-ink">
              AI extraction is analyzing your source material
            </p>
            <p className="text-xs text-muted">
              Verbatim quotes, costs, deadlines, and open questions are being structured into a reviewable draft.
            </p>
          </div>
        </div>
      ) : null}

      {isArchived ? <ArchivedProjectNotice /> : null}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Add meeting material</CardTitle>
              <CardDescription>
                AI extraction creates a draft document for team review. Nothing
                is sent to the client automatically.
              </CardDescription>
            </div>

            <div
              role="group"
              aria-label="Source input method"
              className="inline-flex rounded-md border border-border bg-page p-1"
            >
              <button
                type="button"
                aria-pressed={mode === "TEXT"}
                onClick={() => {
                  setMode("TEXT");
                  setFormError(null);
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  mode === "TEXT"
                    ? "bg-surface text-ink shadow-2xs"
                    : "text-muted hover:text-ink"
                )}
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Paste transcript / notes</span>
              </button>
              <button
                type="button"
                aria-pressed={mode === "FILE"}
                onClick={() => {
                  setMode("FILE");
                  setFormError(null);
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  mode === "FILE"
                    ? "bg-surface text-ink shadow-2xs"
                    : "text-muted hover:text-ink"
                )}
              >
                <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Upload file</span>
              </button>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {formError ? (
              <Alert variant="danger" title="Could not submit source">
                {formError}
              </Alert>
            ) : null}

            {mode === "TEXT" ? (
              <div className="space-y-1.5">
                <Label htmlFor="source-raw-text" required>
                  Transcript or meeting notes
                </Label>
                <Textarea
                  id="source-raw-text"
                  rows={6}
                  placeholder="Paste the client call transcript, chat notes, or Bangla/English requirements discussion..."
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  disabled={createSourceMutation.isPending || isArchived}
                  error={Boolean(formError)}
                />
                <p className="text-xs text-muted">
                  Extracted requirements will reference exact verbatim quotes from
                  this text.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="source-file-input" required>
                  Source file (.txt, .vtt, .pdf, .jpg, .png — max 4 MB)
                </Label>
                <Input
                  ref={fileInputRef}
                  id="source-file-input"
                  type="file"
                  accept=".txt,.vtt,.pdf,.jpg,.jpeg,.png"
                  onChange={handleFileChange}
                  disabled={createSourceMutation.isPending || isArchived}
                  className="h-auto py-2 file:mr-3 file:rounded file:border file:border-border file:bg-surface-subtle file:px-3 file:py-1 file:text-xs file:font-medium file:text-ink hover:file:bg-border/40"
                />
                {selectedFile ? (
                  <p className="text-xs text-ink">
                    Selected: <strong>{selectedFile.name}</strong> (
                    {(selectedFile.size / 1024).toFixed(1)} KB)
                  </p>
                ) : (
                  <p className="text-xs text-muted">
                    PDF and image items are flagged for manual verification during
                    draft review.
                  </p>
                )}
              </div>
            )}

            <div className="flex justify-end">
              <Button
                type="submit"
                isLoading={createSourceMutation.isPending}
                disabled={isArchived}
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>
                  {mode === "TEXT" ? "Extract draft from notes" : "Upload & extract"}
                </span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {sourcesQuery.isPending ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading sources">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
      ) : sourcesQuery.isError ? (
        <QueryErrorAlert
          title="Unable to load sources"
          error={sourcesQuery.error}
          fallback="Failed to fetch uploaded sources for this project."
          onRetry={() => void sourcesQuery.refetch()}
        />
      ) : sources.length === 0 ? (
        <EmptyState
          illustration={<LottiePlayer name="ai-extract" size={52} />}
          title="No sources uploaded yet"
          description="Paste a meeting transcript or upload a .txt, .vtt, .pdf, or image file above to generate your first requirements draft."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Source</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Uploaded</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sources.map((source) => {
              const draftDocId = resolveDraftDocId(source);
              const isRetrying =
                retryMutation.isPending && retryingId === source.id;

              return (
                <TableRow key={source.id}>
                  <TableCell className="max-w-sm">
                    <p className="truncate font-medium text-ink">
                      {getSourcePreview(source)}
                    </p>
                    {source.status === "FAILED" && source.error ? (
                      <p className="mt-0.5 text-xs text-danger" role="alert">
                        {source.error}
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    <Badge variant="neutral">{source.type}</Badge>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={source.status} />
                  </TableCell>
                  <TableCell className="text-xs text-muted whitespace-nowrap">
                    {formatDateTime(source.createdAt)}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    {source.status === "READY" ? (
                      <Link
                        href={
                          draftDocId
                            ? `/app/projects/${projectId}/documents/${draftDocId}`
                            : `/app/projects/${projectId}/documents`
                        }
                        className={buttonVariants({
                          variant: "secondary",
                          size: "sm",
                        })}
                      >
                        <span>Review generated draft</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    ) : source.status === "FAILED" ? (
                      <Button
                        variant="danger-outline"
                        size="sm"
                        disabled={isArchived || isRetrying}
                        isLoading={isRetrying}
                        onClick={() => retryMutation.mutate(source.id)}
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Retry</span>
                      </Button>
                    ) : (
                      <span className="text-xs text-muted">
                        Extracting draft…
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </PageTransition>
  );
}

export default function ProjectSourcesPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-56" />
          <Skeleton className="h-56 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      }
    >
      <SourcesPageContent />
    </Suspense>
  );
}
