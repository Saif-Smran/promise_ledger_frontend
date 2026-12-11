"use client";

import * as React from "react";
import { Suspense } from "react";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, Send, User } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import type { ChatMessageItem, PaginatedResult } from "@/lib/types";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { formatDateTime } from "@/components/client/format";
import {
  SuggestedRequestCard,
  type SuggestedRequestPayload,
} from "@/components/client/suggested-request-card";
import {
  Sparkle,
  WibblingSpinner,
} from "@/components/ui/performative";

const STARTER_PROMPTS = [
  "What requirements are currently approved?",
  "Which deliverables are ready for my sign-off?",
  "I want to request adding Google login to our app.",
];

interface SendChatResponse {
  userMessage: ChatMessageItem;
  assistantMessage: ChatMessageItem;
}

type ChatMessageWithSuggestion = Omit<ChatMessageItem, "suggestedRequest"> & {
  suggestedRequest?: SuggestedRequestPayload | null;
};

function ClientAssistantContent() {
  const params = useParams<{ id: string }>();
  const projectId = params?.id ?? "";
  const queryClient = useQueryClient();

  const [messageInput, setMessageInput] = React.useState("");
  const [sendError, setSendError] = React.useState<string | null>(null);
  const messagesEndRef = React.useRef<HTMLDivElement>(null);

  const chatQuery = useQuery<PaginatedResult<ChatMessageWithSuggestion>>({
    queryKey: ["chat", projectId],
    queryFn: () =>
      api.get<PaginatedResult<ChatMessageWithSuggestion>>(
        `/projects/${encodeURIComponent(projectId)}/chat?page=1&limit=100`
      ),
    enabled: Boolean(projectId),
  });

  const sendMutation = useMutation({
    mutationFn: (message: string) =>
      api.post<SendChatResponse>(
        `/projects/${encodeURIComponent(projectId)}/chat`,
        { message }
      ),
    onSuccess: (data) => {
      setMessageInput("");
      setSendError(null);
      queryClient.setQueryData<PaginatedResult<ChatMessageWithSuggestion>>(
        ["chat", projectId],
        (prev) => {
          const existing = prev?.items ?? [];
          const additions: ChatMessageWithSuggestion[] = [];
          if (data?.userMessage) {
            additions.push(data.userMessage as ChatMessageWithSuggestion);
          }
          if (data?.assistantMessage) {
            additions.push(data.assistantMessage as ChatMessageWithSuggestion);
          }
          return {
            items: [...existing, ...additions],
            total: (prev?.total ?? existing.length) + additions.length,
          };
        }
      );
    },
    onError: (err) => {
      setSendError(
        getErrorMessage(err, "Unable to send message. Please try again.")
      );
    },
  });

  const messages = React.useMemo(
    () => chatQuery.data?.items ?? [],
    [chatQuery.data?.items]
  );

  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, sendMutation.isPending]);

  function handleSend(textOverride?: string) {
    const raw = textOverride ?? messageInput;
    const trimmed = raw.trim();
    if (!trimmed || sendMutation.isPending) return;
    setSendError(null);
    sendMutation.mutate(trimmed);
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    handleSend();
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleSend();
    }
  }

  return (
    <div className="space-y-4">
      <Alert variant="info" title="Approved records assistant">
        This assistant answers only from your approved project requirements,
        shared documents, and feature requests. It cannot promise dates,
        feasibility, or costs, and never creates a request without your
        confirmation.
      </Alert>

      <Card className="flex min-h-[460px] flex-col overflow-hidden sm:min-h-[540px]">
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {chatQuery.isPending ? (
            <div className="space-y-3">
              <Skeleton className="h-16 w-3/4" />
              <Skeleton className="ml-auto h-14 w-2/3" />
              <Skeleton className="h-24 w-4/5" />
            </div>
          ) : chatQuery.isError ? (
            <Alert variant="danger" title="Unable to load conversation">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>
                  {getErrorMessage(
                    chatQuery.error,
                    "Failed to fetch assistant messages."
                  )}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  className="min-h-[40px]"
                  onClick={() => void chatQuery.refetch()}
                >
                  Retry
                </Button>
              </div>
            </Alert>
          ) : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-8 text-center">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-border bg-page text-signature">
                <Sparkle className="text-lg" />
              </div>
              <h2 className="text-base font-semibold text-ink">
                Ask about your project status
              </h2>
              <p className="mt-1 max-w-md text-sm text-muted leading-relaxed">
                Check what is approved, see what has been delivered, or draft a
                new feature request for the team lead.
              </p>

              <div className="mt-5 flex w-full max-w-lg flex-col gap-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={sendMutation.isPending}
                    onClick={() => handleSend(prompt)}
                    className="min-h-[44px] w-full rounded-lg border border-border bg-page px-3.5 py-2.5 text-left text-sm text-ink transition-colors hover:border-signature/50 hover:bg-signature-tint/40 cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((msg) => {
                const isUser = msg.role === "USER";
                const suggestion = msg.suggestedRequest;
                const hasSuggestion = Boolean(
                  suggestion && (suggestion.text || suggestion.title)
                );

                return (
                  <div
                    key={msg.id}
                    className={
                      isUser ? "flex justify-end" : "flex justify-start"
                    }
                  >
                    <div
                      className={
                        isUser
                          ? "max-w-[90%] rounded-xl rounded-br-xs bg-ink px-4 py-3 text-white sm:max-w-[78%]"
                          : "w-full max-w-[95%] rounded-xl rounded-bl-xs border border-border bg-page/70 px-4 py-3 text-ink sm:max-w-[85%]"
                      }
                    >
                      <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium opacity-75">
                        {isUser ? (
                          <User className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Bot className="h-3.5 w-3.5 text-signature" aria-hidden="true" />
                        )}
                        <span>{isUser ? "You" : "Project Assistant"}</span>
                        <span>&middot;</span>
                        <span>{formatDateTime(msg.createdAt)}</span>
                      </div>

                      <p className="whitespace-pre-line text-sm leading-relaxed">
                        {msg.content}
                      </p>

                      {!isUser && hasSuggestion && suggestion ? (
                        <SuggestedRequestCard
                          projectId={projectId}
                          messageId={msg.id}
                          suggestedRequest={suggestion}
                        />
                      ) : null}
                    </div>
                  </div>
                );
              })}

              {sendMutation.isPending ? (
                <div className="flex justify-start">
                  <div className="rounded-xl rounded-bl-xs border border-border bg-page/80 px-4 py-3 text-sm text-muted">
                    <WibblingSpinner
                      verbs={[
                        "Reading approved records",
                        "Checking deliverables",
                        "Composing reply",
                      ]}
                      info="client-visible records only"
                    />
                  </div>
                </div>
              ) : null}

              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="border-t border-border bg-surface p-3 sm:p-4"
        >
          {sendError ? (
            <Alert variant="danger" title="Message not sent" className="mb-3">
              {sendError}
            </Alert>
          ) : null}

          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Label htmlFor="assistant-message-input" className="sr-only">
                Ask the project assistant
              </Label>
              <Textarea
                id="assistant-message-input"
                rows={2}
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask about approved requirements, deliveries, or propose a change..."
                disabled={sendMutation.isPending}
                className="min-h-[48px] resize-none"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={sendMutation.isPending}
              disabled={!messageInput.trim()}
              className="min-h-[48px] w-full shrink-0 sm:w-auto"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>Send</span>
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

export default function ClientAssistantPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-[460px] w-full" />
        </div>
      }
    >
      <ClientAssistantContent />
    </Suspense>
  );
}
