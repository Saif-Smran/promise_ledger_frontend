"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Bot,
  MessageSquareText,
  Send,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { ChatMessageItem } from "@/lib/types";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { LottiePlayer } from "@/components/ui/lottie-player";
import { AnimatePresence } from "@/components/ui/motion";
import {
  SuggestedRequestCard,
  type SuggestedRequestPayload,
} from "@/components/client/suggested-request-card";
import { motion, useReducedMotion } from "framer-motion";

interface SuggestedAction {
  label: string;
  href: string;
}

interface FloatingMessage {
  id: string;
  role: "USER" | "ASSISTANT";
  content: string;
  suggestedRequest?: SuggestedRequestPayload | null;
  suggestedActions?: SuggestedAction[];
}

interface ClientChatApiResponse {
  userMessage?: ChatMessageItem & {
    suggestedRequest?: SuggestedRequestPayload | null;
  };
  assistantMessage?: ChatMessageItem & {
    suggestedRequest?: SuggestedRequestPayload | null;
  };
}

interface GuideChatApiResponse {
  reply?: string;
  message?: string;
  content?: string;
  suggestedActions?: Array<{
    label?: string;
    href?: string;
  }>;
}

const GUIDE_STARTER_PROMPTS = [
  "How does PromiseLedger prevent scope creep?",
  "What can each role do?",
  "Where do I approve a document?",
];

const CLIENT_STARTER_PROMPTS = [
  "What requirements are currently approved?",
  "Which deliverables are ready for my sign-off?",
  "I want to request adding a new feature.",
];

function createLocalId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Global floating PromiseLedger AI assistant drawer.
 * Automatically switches between Project Client Assistant (when a USER views
 * `/client/projects/[id]/*`) and Product & Scope Guide elsewhere.
 */
export function FloatingChatbot() {
  const pathname = usePathname() ?? "/";
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const prefersReducedMotion = useReducedMotion();

  const clientProjectMatch = pathname.match(/^\/client\/projects\/([^/]+)/);
  const projectId = clientProjectMatch?.[1]
    ? decodeURIComponent(clientProjectMatch[1])
    : null;
  const isClientProjectContext = Boolean(
    projectId && user?.platformRole === "USER"
  );

  const contextKey = isClientProjectContext
    ? `client:${projectId}`
    : "guide";

  const [isOpen, setIsOpen] = React.useState(false);
  const [input, setInput] = React.useState("");
  const [isSending, setIsSending] = React.useState(false);
  const [errorState, setErrorState] = React.useState<{
    contextKey: string;
    message: string;
  } | null>(null);
  const [threadsByContext, setThreadsByContext] = React.useState<
    Record<string, FloatingMessage[]>
  >({});

  const error =
    errorState?.contextKey === contextKey ? errorState.message : null;

  const messagesEndRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);

  const messages = React.useMemo(
    () => threadsByContext[contextKey] ?? [],
    [threadsByContext, contextKey]
  );

  const starterPrompts = isClientProjectContext
    ? CLIENT_STARTER_PROMPTS
    : GUIDE_STARTER_PROMPTS;

  React.useEffect(() => {
    if (!isOpen) return;
    messagesEndRef.current?.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }, [isOpen, messages.length, isSending, prefersReducedMotion]);

  React.useEffect(() => {
    if (!isOpen) return;
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 120);

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  function appendMessages(key: string, additions: FloatingMessage[]) {
    setThreadsByContext((prev) => ({
      ...prev,
      [key]: [...(prev[key] ?? []), ...additions],
    }));
  }

  async function handleSend(textOverride?: string) {
    const trimmed = (textOverride ?? input).trim();
    if (!trimmed || isSending) return;

    const activeContextKey = contextKey;
    const currentThread = threadsByContext[activeContextKey] ?? [];
    const userMsg: FloatingMessage = {
      id: createLocalId("user"),
      role: "USER",
      content: trimmed,
    };

    setErrorState(null);
    if (!textOverride) {
      setInput("");
    }
    appendMessages(activeContextKey, [userMsg]);
    setIsSending(true);

    try {
      if (isClientProjectContext && projectId) {
        const res = await api.post<ClientChatApiResponse>(
          `/projects/${encodeURIComponent(projectId)}/chat`,
          { message: trimmed }
        );

        const assistantRecord = res?.assistantMessage;
        const assistantMsg: FloatingMessage = {
          id: assistantRecord?.id ?? createLocalId("assistant"),
          role: "ASSISTANT",
          content:
            assistantRecord?.content ??
            "I checked your approved project records, but no reply was returned.",
          suggestedRequest: assistantRecord?.suggestedRequest ?? null,
        };

        appendMessages(activeContextKey, [assistantMsg]);
        void queryClient.invalidateQueries({ queryKey: ["chat", projectId] });
      } else {
        const history = currentThread.slice(-10).map((item) => ({
          role: item.role,
          content: item.content,
        }));

        const res = await api.post<GuideChatApiResponse>("/ai/guide-chat", {
          message: trimmed,
          history,
          pathname,
        });

        const replyContent =
          res?.reply ??
          res?.message ??
          res?.content ??
          "I could not generate a response right now. Please try again.";

        const suggestedActions: SuggestedAction[] = Array.isArray(
          res?.suggestedActions
        )
          ? res.suggestedActions.filter(
              (action): action is SuggestedAction =>
                Boolean(
                  action &&
                    typeof action.label === "string" &&
                    typeof action.href === "string" &&
                    action.label.trim().length > 0 &&
                    action.href.trim().length > 0
                )
            )
          : [];

        const assistantMsg: FloatingMessage = {
          id: createLocalId("assistant"),
          role: "ASSISTANT",
          content: replyContent,
          suggestedActions,
        };

        appendMessages(activeContextKey, [assistantMsg]);
      }
    } catch (err) {
      setErrorState({
        contextKey: activeContextKey,
        message: getErrorMessage(
          err,
          "Unable to reach PromiseLedger AI right now. Please try again."
        ),
      });
    } finally {
      setIsSending(false);
    }
  }

  function handleFormSubmit(event: React.FormEvent) {
    event.preventDefault();
    void handleSend();
  }

  function handleTextareaKeyDown(
    event: React.KeyboardEvent<HTMLTextAreaElement>
  ) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void handleSend();
    }
  }

  return (
    <>
      <AnimatePresence>
        {isOpen ? (
          <motion.section
            key="promiseledger-ai-drawer"
            role="dialog"
            aria-label="PromiseLedger AI Assistant"
            aria-modal="false"
            initial={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 0, y: 16, scale: 0.96 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 14, scale: 0.96 }
            }
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="fixed bottom-20 right-5 z-40 flex h-[min(560px,calc(100vh-7rem))] w-[min(400px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-border-strong bg-surface shadow-[0_22px_55px_rgba(20,33,61,0.18)]"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-border bg-gradient-to-r from-signature-tint/75 via-surface to-approved-tint/55 px-4 py-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-signature/20 bg-surface shadow-2xs">
                  <LottiePlayer name="ai-extract" size={28} />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-semibold text-ink">
                    PromiseLedger AI Assistant
                  </h2>
                  <div className="mt-0.5 flex items-center gap-1.5">
                    <Badge
                      variant={isClientProjectContext ? "approved" : "signature"}
                      className="text-[11px]"
                    >
                      {isClientProjectContext
                        ? "Project Client Assistant"
                        : "Product & Scope Guide"}
                    </Badge>
                  </div>
                </div>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close PromiseLedger AI assistant"
                onClick={() => setIsOpen(false)}
                className="h-8 w-8 shrink-0 rounded-lg text-muted hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>

            {/* Messages Area */}
            <div className="flex-1 space-y-3.5 overflow-y-auto bg-page/55 p-4">
              {messages.length === 0 ? (
                <div className="space-y-3 rounded-xl border border-border bg-surface p-3.5 shadow-2xs">
                  <div className="flex items-center gap-2 text-xs font-semibold text-signature">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {isClientProjectContext
                        ? "Ask about approved project scope"
                        : "Ask how PromiseLedger works"}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-muted">
                    {isClientProjectContext
                      ? "I answer strictly from your approved project requirements, shared documents, and submitted feature requests."
                      : "I can explain workflows, roles, cryptographic approval seals, scope checks, and guide you to the right page."}
                  </p>
                  <div className="flex flex-col gap-1.5 pt-1">
                    {starterPrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void handleSend(prompt)}
                        disabled={isSending}
                        className="group flex w-full items-center justify-between gap-2 rounded-lg border border-border bg-page px-3 py-2 text-left text-xs font-medium text-ink transition-colors hover:border-signature/40 hover:bg-signature-tint/45 hover:text-signature disabled:opacity-50 cursor-pointer"
                      >
                        <span className="leading-snug">{prompt}</span>
                        <ArrowRight
                          className="h-3.5 w-3.5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-signature"
                          aria-hidden="true"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg) => {
                  const isUser = msg.role === "USER";
                  return (
                    <div
                      key={msg.id}
                      className={cn(
                        "flex gap-2",
                        isUser ? "justify-end" : "justify-start"
                      )}
                    >
                      {!isUser ? (
                        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-signature/25 bg-signature-tint text-signature">
                          <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                        </div>
                      ) : null}

                      <div
                        className={cn(
                          "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-2xs",
                          isUser
                            ? "rounded-tr-sm bg-signature text-white"
                            : "rounded-tl-sm border border-border bg-surface text-ink"
                        )}
                      >
                        <p className="whitespace-pre-wrap break-words">
                          {msg.content}
                        </p>

                        {!isUser &&
                        msg.suggestedActions &&
                        msg.suggestedActions.length > 0 ? (
                          <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-border pt-2">
                            {msg.suggestedActions.map((action) => (
                              <Link
                                key={`${msg.id}-${action.href}-${action.label}`}
                                href={action.href}
                                onClick={() => setIsOpen(false)}
                                className="inline-flex items-center gap-1 rounded-md border border-signature/30 bg-signature-tint/70 px-2.5 py-1 text-[11px] font-semibold text-signature transition-colors hover:bg-signature hover:text-white"
                              >
                                <span>{action.label}</span>
                                <ArrowRight
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                              </Link>
                            ))}
                          </div>
                        ) : null}

                        {!isUser &&
                        isClientProjectContext &&
                        projectId &&
                        msg.suggestedRequest ? (
                          <SuggestedRequestCard
                            projectId={projectId}
                            messageId={msg.id}
                            suggestedRequest={msg.suggestedRequest}
                          />
                        ) : null}
                      </div>

                      {isUser ? (
                        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border bg-surface-subtle text-ink">
                          <User className="h-3.5 w-3.5" aria-hidden="true" />
                        </div>
                      ) : null}
                    </div>
                  );
                })
              )}

              {isSending ? (
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-signature/25 bg-signature-tint text-signature">
                    <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                  </div>
                  <div className="inline-flex items-center gap-2 rounded-2xl rounded-tl-sm border border-border bg-surface px-3 py-1.5 text-xs text-muted shadow-2xs">
                    <LottiePlayer name="realtime-chat" size={28} />
                    <span>Thinking…</span>
                  </div>
                </div>
              ) : null}

              {error ? (
                <Alert variant="danger" title="Assistant error">
                  {error}
                </Alert>
              ) : null}

              <div ref={messagesEndRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={handleFormSubmit}
              className="border-t border-border bg-surface p-3"
            >
              <div className="flex items-end gap-2">
                <label htmlFor="floating-ai-input" className="sr-only">
                  Ask PromiseLedger AI
                </label>
                <textarea
                  ref={inputRef}
                  id="floating-ai-input"
                  rows={2}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleTextareaKeyDown}
                  disabled={isSending}
                  placeholder={
                    isClientProjectContext
                      ? "Ask about approved scope or request a change..."
                      : "Ask about PromiseLedger features, roles, or pages..."
                  }
                  className="max-h-28 min-h-[42px] flex-1 resize-none rounded-xl border border-border-strong bg-page px-3 py-2 text-xs text-ink placeholder:text-muted focus:border-signature focus:outline-none disabled:opacity-60"
                />
                <Button
                  type="submit"
                  variant="primary"
                  size="icon"
                  disabled={isSending || input.trim().length === 0}
                  aria-label="Send message"
                  className="h-[42px] w-[42px] shrink-0 rounded-xl"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
              <p className="mt-1.5 text-[10px] text-muted">
                Enter to send · Shift+Enter for new line
              </p>
            </form>
          </motion.section>
        ) : null}
      </AnimatePresence>

      {/* Persistent Floating Trigger Pill */}
      <motion.button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Open PromiseLedger AI assistant"
        aria-expanded={isOpen}
        whileHover={prefersReducedMotion ? undefined : { y: -2, scale: 1.02 }}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
        className={cn(
          "fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-xs font-semibold shadow-[0_12px_30px_rgba(47,69,197,0.28)] transition-colors cursor-pointer sm:text-sm",
          isOpen
            ? "border-ink/20 bg-ink text-white hover:bg-ink/90"
            : "border-signature/30 bg-signature text-white hover:bg-signature-hover"
        )}
      >
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/15">
          {isOpen ? (
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </span>
        <span>PromiseLedger AI</span>
      </motion.button>
    </>
  );
}
