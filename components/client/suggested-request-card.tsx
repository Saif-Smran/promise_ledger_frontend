"use client";

import * as React from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, GitPullRequest, Send } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import type { FeatureRequestItem } from "@/lib/types";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { unwrapEntity } from "./format";

export interface SuggestedRequestPayload {
  title?: string;
  text?: string;
  reason?: string;
}

export interface SuggestedRequestCardProps {
  projectId: string;
  messageId: string;
  suggestedRequest: SuggestedRequestPayload;
}

type FeatureRequestResponse =
  | FeatureRequestItem
  | { featureRequest: FeatureRequestItem };

/**
 * Interactive card inside the client assistant chat stream that lets the client
 * review, edit, and explicitly create + submit a suggested feature request.
 */
export function SuggestedRequestCard({
  projectId,
  messageId,
  suggestedRequest,
}: SuggestedRequestCardProps) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [title, setTitle] = React.useState(suggestedRequest.title ?? "");
  const [text, setText] = React.useState(suggestedRequest.text ?? "");
  const [createdDraftId, setCreatedDraftId] = React.useState<string | null>(
    null
  );
  const [submittedRequest, setSubmittedRequest] =
    React.useState<FeatureRequestItem | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const titleInputId = `suggested-title-${messageId}`;
  const textInputId = `suggested-text-${messageId}`;

  async function handleCreateAndSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    const trimmedTitle = title.trim();
    const trimmedText = text.trim();
    const combinedText =
      trimmedTitle && trimmedText
        ? trimmedText.toLowerCase().startsWith(trimmedTitle.toLowerCase())
          ? trimmedText
          : `${trimmedTitle}\n\n${trimmedText}`
        : trimmedText || trimmedTitle;

    if (combinedText.length < 5) {
      setError("Please describe the requested change (at least 5 characters).");
      return;
    }

    setIsSubmitting(true);
    try {
      let draftId = createdDraftId;
      if (!draftId) {
        const createdRes = await api.post<FeatureRequestResponse>(
          `/projects/${encodeURIComponent(projectId)}/feature-requests`,
          { text: combinedText }
        );
        const created = unwrapEntity(createdRes, "featureRequest");
        if (!created?.id) {
          throw new Error("Could not create feature request draft.");
        }
        draftId = created.id;
        setCreatedDraftId(draftId);
      } else {
        await api.patch<FeatureRequestResponse>(
          `/feature-requests/${encodeURIComponent(draftId)}`,
          { text: combinedText }
        );
      }

      const submittedRes = await api.post<FeatureRequestResponse>(
        `/feature-requests/${encodeURIComponent(draftId)}/submit`
      );
      const submitted = unwrapEntity(submittedRes, "featureRequest") ?? {
        id: draftId,
        projectId,
        text: combinedText,
        status: "UNDER_REVIEW",
        decisionReason: null,
        extraCostBdt: null,
        extraDays: null,
        documentId: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      setSubmittedRequest(submitted);
      await queryClient.invalidateQueries({
        queryKey: ["feature-requests", projectId],
      });
      toast({
        title: "Feature request submitted",
        description: "Your request has been sent to the team lead for review.",
        variant: "success",
      });
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to submit request. Please try again.")
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mt-3 rounded-lg border border-signature/30 bg-signature-tint/45 p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-signature">
          <GitPullRequest className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Review this request</span>
        </div>
        {submittedRequest ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-approved/30 bg-approved-tint px-2.5 py-0.5 text-xs font-medium text-approved">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Submitted</span>
          </span>
        ) : null}
      </div>

      {suggestedRequest.reason ? (
        <p className="mt-1.5 text-xs text-muted leading-relaxed">
          {suggestedRequest.reason}
        </p>
      ) : null}

      {submittedRequest ? (
        <div className="mt-3 space-y-3 rounded-md border border-border bg-surface p-3 text-sm">
          <p className="whitespace-pre-line text-ink leading-relaxed">
            {submittedRequest.text}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5">
            <span className="text-xs text-muted">
              Sent to the team lead for scope &amp; cost review.
            </span>
            <Link
              href={`/client/projects/${projectId}/requests`}
              className="inline-flex min-h-[36px] items-center text-xs font-semibold text-signature hover:underline"
            >
              View in Requests &rarr;
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleCreateAndSubmit} className="mt-3 space-y-3">
          {error ? (
            <Alert variant="danger" title="Submission issue">
              {error}
            </Alert>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor={titleInputId} className="text-xs">
              Title
            </Label>
            <Input
              id={titleInputId}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Short summary of the change"
              disabled={isSubmitting}
              className="bg-surface"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={textInputId} required className="text-xs">
              Request details
            </Label>
            <Textarea
              id={textInputId}
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Describe what you would like added or changed..."
              disabled={isSubmitting}
              className="bg-surface"
            />
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[11px] text-muted">
              Nothing is submitted until you confirm below.
            </p>
            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={isSubmitting}
              className="min-h-[44px] w-full sm:w-auto"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>Create &amp; submit request</span>
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
