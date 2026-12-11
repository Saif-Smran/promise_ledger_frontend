"use client";

import * as React from "react";
import { Suspense } from "react";
import { useParams } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Compass, History, Sparkles } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import type {
  PaginatedResult,
  RequirementItem,
  ScopeCheckItem,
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
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import {
  EyebrowPill,
  GradientText,
  Sparkle,
  WibblingSpinner,
} from "@/components/ui/performative";
import {
  formatDateTime,
  useProjectDetail,
} from "@/components/workspace/workspace-helpers";

type ScopeCheckResponse = ScopeCheckItem | { scopeCheck: ScopeCheckItem };

const STORAGE_PREFIX = "pl_scope_checks_";
const STORAGE_EVENT = "pl-scope-checks-updated";

function readStoredHistoryRaw(projectId: string): string {
  if (typeof window === "undefined" || !projectId) return "[]";
  try {
    return window.sessionStorage.getItem(`${STORAGE_PREFIX}${projectId}`) ?? "[]";
  } catch {
    return "[]";
  }
}

function parseStoredHistory(raw: string): ScopeCheckItem[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ScopeCheckItem[]) : [];
  } catch {
    return [];
  }
}

function writeStoredHistory(projectId: string, items: ScopeCheckItem[]) {
  if (typeof window === "undefined" || !projectId) return;
  try {
    window.sessionStorage.setItem(
      `${STORAGE_PREFIX}${projectId}`,
      JSON.stringify(items.slice(0, 20))
    );
    window.dispatchEvent(new Event(STORAGE_EVENT));
  } catch {
    // Ignore storage quota errors.
  }
}

function subscribeToHistory(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(STORAGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(STORAGE_EVENT, onStoreChange);
  };
}

function ScopeCheckPageContent() {
  const params = useParams<{ id: string }>();
  const projectId = params?.id ?? "";
  const { toast } = useToast();
  const { isLead, query: projectQuery } = useProjectDetail(projectId);

  const [inputText, setInputText] = React.useState("");
  const [formError, setFormError] = React.useState<string | null>(null);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  const rawHistoryJson = React.useSyncExternalStore(
    subscribeToHistory,
    () => readStoredHistoryRaw(projectId),
    () => "[]"
  );

  const history = React.useMemo(
    () => parseStoredHistory(rawHistoryJson),
    [rawHistoryJson]
  );

  const requirementsQuery = useQuery<PaginatedResult<RequirementItem>>({
    queryKey: ["project", projectId, "requirements", { limit: 100 }],
    queryFn: () =>
      api.get<PaginatedResult<RequirementItem>>(
        `/projects/${encodeURIComponent(projectId)}/requirements?limit=100`
      ),
    enabled: Boolean(projectId),
  });

  const checkMutation = useMutation({
    mutationFn: async () => {
      const trimmed = inputText.trim();
      if (!trimmed) {
        throw new Error("Paste a client message before running a scope check.");
      }
      const res = await api.post<ScopeCheckResponse>(
        `/projects/${encodeURIComponent(projectId)}/scope-check`,
        { inputText: trimmed }
      );
      return "scopeCheck" in res ? res.scopeCheck : res;
    },
    onSuccess: (result) => {
      setFormError(null);
      const next = [result, ...history.filter((item) => item.id !== result.id)];
      writeStoredHistory(projectId, next);
      setSelectedId(result.id);
      toast({
        title: `Verdict: ${result.verdict}`,
        description: "AI suggestion ready for Lead review.",
        variant: "info",
      });
    },
    onError: (err) => {
      setFormError(
        getErrorMessage(err, "Unable to evaluate scope for this message.")
      );
    },
  });

  const approvedReqs = React.useMemo(
    () => requirementsQuery.data?.items ?? [],
    [requirementsQuery.data]
  );
  const reqMap = React.useMemo(() => {
    const map = new Map<string, RequirementItem>();
    for (const r of approvedReqs) {
      map.set(r.id, r);
      map.set(r.code, r);
    }
    return map;
  }, [approvedReqs]);

  const activeResult =
    history.find((item) => item.id === selectedId) ?? history[0] ?? null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    checkMutation.mutate();
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <EyebrowPill statusColor="var(--signature)">
          <Sparkle />
          <span>AI Scope Guardrail</span>
        </EyebrowPill>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          <GradientText>Scope check</GradientText>
        </h1>
        <p className="text-sm text-muted">
          Paste any client message in English or Bangla to check whether it is
          covered by, conflicts with, or adds to approved requirements.
        </p>
      </div>

      {!projectQuery.isPending && !isLead ? (
        <Alert variant="info" title="Team Lead permission required">
          Only the project Lead can run ad-hoc AI scope checks against the
          approved requirement ledger.
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Evaluate client message</CardTitle>
          <CardDescription>
            AI evaluates against {approvedReqs.length} approved requirement
            {approvedReqs.length === 1 ? "" : "s"} in this project.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {formError ? (
              <Alert variant="danger" title="Scope check error">
                {formError}
              </Alert>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="scope-check-input" required>
                Client message
              </Label>
              <Textarea
                id="scope-check-input"
                rows={4}
                placeholder='e.g. "Can we also add Google login alongside email login?"'
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                disabled={checkMutation.isPending || !isLead}
                error={Boolean(formError)}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-muted">
                Results are labeled as AI suggestions and never alter approved
                scope.
              </span>
              <Button
                type="submit"
                isLoading={checkMutation.isPending}
                disabled={!isLead}
              >
                <Compass className="h-4 w-4" aria-hidden="true" />
                <span>Check scope</span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {checkMutation.isPending ? (
        <Card aria-busy="true" aria-label="Analyzing scope">
          <CardContent className="space-y-3 p-6">
            <WibblingSpinner
              verbs={[
                "Comparing requirements",
                "Checking scope rules",
                "Verifying conflicts",
              ]}
              info={`${approvedReqs.length} approved items`}
            />
            <Skeleton className="h-6 w-44" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-8 w-64" />
          </CardContent>
        </Card>
      ) : activeResult ? (
        <Card className="border-signature/30">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="signature">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  <span>AI suggestion</span>
                </Badge>
                <StatusBadge status={activeResult.verdict} />
              </div>
              <span className="text-xs text-muted">
                Checked {formatDateTime(activeResult.createdAt)}
              </span>
            </div>
            <CardTitle className="pt-1 text-base">
              &ldquo;{activeResult.inputText}&rdquo;
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert variant="info" title="AI suggestion — human review required">
              {activeResult.reason}
            </Alert>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Matched approved requirements
              </p>
              {activeResult.matchedIds.length === 0 ? (
                <p className="text-sm text-muted">
                  No approved requirements matched or cited for this message.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {activeResult.matchedIds.map((matchedId) => {
                    const matched = reqMap.get(matchedId);
                    return (
                      <div
                        key={matchedId}
                        className="rounded-md border border-border bg-page px-3 py-2 text-xs"
                      >
                        <span className="font-mono font-semibold text-ink">
                          {matched?.code ?? matchedId}
                        </span>
                        {matched?.currentVersion?.title ? (
                          <span className="ml-1.5 text-muted">
                            — {matched.currentVersion.title}
                          </span>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      ) : (
        <EmptyState
          icon={<Compass className="h-5 w-5" aria-hidden="true" />}
          title="No scope checks run yet"
          description="Paste a client message above and click Check scope to inspect whether it is covered, new, conflicting, or unclear."
        />
      )}

      {history.length > 0 ? (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-muted" aria-hidden="true" />
              <CardTitle className="text-base">
                Recent checks ({history.length})
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {history.map((item) => {
              const isSelected = activeResult?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`flex w-full flex-wrap items-center justify-between gap-3 rounded-md border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? "border-signature bg-signature-tint/40"
                      : "border-border bg-surface hover:bg-page"
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="truncate text-sm font-medium text-ink">
                      {item.inputText}
                    </p>
                    <p className="truncate text-xs text-muted">{item.reason}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge status={item.verdict} />
                    <span className="text-xs text-muted">
                      {formatDateTime(item.createdAt)}
                    </span>
                  </div>
                </button>
              );
            })}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

export default function ProjectScopeCheckPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-56" />
          <Skeleton className="h-52 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      }
    >
      <ScopeCheckPageContent />
    </Suspense>
  );
}
