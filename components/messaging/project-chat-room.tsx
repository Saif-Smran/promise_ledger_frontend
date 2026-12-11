"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Lock, MessageSquare, Send, Users } from "lucide-react";
import { getErrorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import {
  useProjectChatSocket,
  type MessageChannel,
  type OnlineMember,
  type ProjectMessageItem,
  type TypingMember,
} from "@/lib/socket";
import type { ProjectRole } from "@/lib/types";
import { Alert } from "@/components/ui/alert";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/components/ui/cn";
import { Label } from "@/components/ui/label";
import { LottiePlayer } from "@/components/ui/lottie-player";
import { StatusDot } from "@/components/ui/performative";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";

export interface ProjectChatRoomProps {
  projectId: string;
  allowTeamChannel?: boolean;
}

const ROLE_BADGE_VARIANT: Record<ProjectRole, BadgeProps["variant"]> = {
  LEAD: "signature",
  DEVELOPER: "neutral",
  CLIENT: "approved",
};

const ROLE_AVATAR_TONE: Record<ProjectRole, string> = {
  LEAD: "bg-signature-tint text-signature border-signature/25",
  DEVELOPER: "bg-surface-subtle text-ink border-border-strong",
  CLIENT: "bg-approved-tint text-approved border-approved/25",
};

const CHANNEL_OPTIONS: Array<{
  id: MessageChannel;
  label: string;
  description: string;
  icon: typeof Users;
}> = [
  {
    id: "GENERAL",
    label: "Project Chat (Team & Client)",
    description: "Shared channel visible to clients and project team members.",
    icon: Users,
  },
  {
    id: "TEAM",
    label: "Internal Team Only",
    description: "Private channel for project leads and developers only.",
    icon: Lock,
  },
];

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatMessageTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (isSameDay) {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
    }).format(date);
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function formatTypingSummary(typingUsers: TypingMember[]): string {
  if (typingUsers.length === 0) return "";
  if (typingUsers.length === 1) {
    return `${typingUsers[0].userName} is typing...`;
  }
  if (typingUsers.length === 2) {
    return `${typingUsers[0].userName} and ${typingUsers[1].userName} are typing...`;
  }
  const extraCount = typingUsers.length - 2;
  return `${typingUsers[0].userName}, ${typingUsers[1].userName}, and ${extraCount} ${extraCount === 1 ? "other" : "others"} are typing...`;
}

function OnlineParticipants({ users }: { users: OnlineMember[] }) {
  if (users.length === 0) {
    return (
      <span className="text-xs text-muted">No other members online</span>
    );
  }

  const visible = users.slice(0, 4);
  const overflow = users.length - visible.length;

  return (
    <div
      className="flex flex-wrap items-center gap-1.5"
      aria-label={`${users.length} online ${users.length === 1 ? "participant" : "participants"}`}
    >
      {visible.map((member) => (
        <span
          key={member.id}
          title={`${member.name} (${member.role})`}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-page px-2.5 py-1 text-xs font-medium text-ink"
        >
          <span
            aria-hidden="true"
            className="flex h-4 w-4 items-center justify-center rounded-full bg-signature-tint text-[10px] font-semibold text-signature"
          >
            {getInitials(member.name)}
          </span>
          <span className="max-w-[96px] truncate">{member.name}</span>
        </span>
      ))}
      {overflow > 0 ? (
        <span className="inline-flex items-center rounded-full border border-border bg-surface-subtle px-2 py-1 text-xs font-medium text-muted">
          +{overflow}
        </span>
      ) : null}
    </div>
  );
}

interface MessageRowProps {
  message: ProjectMessageItem;
  isOwn: boolean;
  reducedMotion: boolean;
}

function MessageRow({ message, isOwn, reducedMotion }: MessageRowProps) {
  const role: ProjectRole = message.sender?.role ?? message.senderRole ?? "DEVELOPER";
  const senderName = message.sender?.name ?? "Project member";
  const timestamp = formatMessageTime(message.createdAt);

  const rowContent = (
    <div
      className={cn(
        "flex items-end gap-2.5",
        isOwn ? "justify-end" : "justify-start"
      )}
    >
      {!isOwn ? (
        <span
          aria-hidden="true"
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
            ROLE_AVATAR_TONE[role]
          )}
        >
          {getInitials(senderName)}
        </span>
      ) : null}

      <div
        className={cn(
          "max-w-[85%] rounded-xl border px-3.5 py-2.5 shadow-2xs sm:max-w-[74%]",
          isOwn
            ? "rounded-br-xs border-signature/25 bg-signature-tint/70 text-ink"
            : "rounded-bl-xs border-border bg-surface text-ink"
        )}
      >
        <div
          className={cn(
            "mb-1 flex flex-wrap items-center gap-1.5 text-xs",
            isOwn ? "justify-end" : "justify-start"
          )}
        >
          <span className="font-semibold text-ink">
            {isOwn ? "You" : senderName}
          </span>
          <Badge
            variant={ROLE_BADGE_VARIANT[role]}
            className="px-1.5 py-0 text-[10px] font-semibold tracking-wide"
          >
            {role}
          </Badge>
          {timestamp ? (
            <time
              dateTime={message.createdAt}
              className="text-[11px] text-muted"
            >
              {timestamp}
            </time>
          ) : null}
        </div>

        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">
          {message.content}
        </p>
      </div>

      {isOwn ? (
        <span
          aria-hidden="true"
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
            ROLE_AVATAR_TONE[role]
          )}
        >
          {getInitials(senderName)}
        </span>
      ) : null}
    </div>
  );

  if (reducedMotion) {
    return <div>{rowContent}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
    >
      {rowContent}
    </motion.div>
  );
}

/**
 * Real-time project chat workspace supporting public GENERAL and internal TEAM
 * channels, live participant presence, typing indicators, and REST fallback.
 */
export function ProjectChatRoom({
  projectId,
  allowTeamChannel = false,
}: ProjectChatRoomProps) {
  const { user } = useAuth();
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [selectedChannel, setSelectedChannel] =
    React.useState<MessageChannel>("GENERAL");
  const activeChannel: MessageChannel = allowTeamChannel
    ? selectedChannel
    : "GENERAL";

  const [draft, setDraft] = React.useState("");
  const [isSending, setIsSending] = React.useState(false);
  const [sendError, setSendError] = React.useState<string | null>(null);

  const scrollContainerRef = React.useRef<HTMLDivElement>(null);
  const messagesEndRef = React.useRef<HTMLDivElement>(null);
  const composerId = React.useId();

  const {
    messages,
    onlineUsers,
    typingUsers,
    connectionStatus,
    isLoading,
    error,
    sendMessage,
    emitTyping,
    reloadHistory,
  } = useProjectChatSocket(projectId, activeChannel);

  const visibleTypingUsers = React.useMemo(
    () => typingUsers.filter((member) => member.userId !== user?.id),
    [typingUsers, user?.id]
  );

  const typingText = React.useMemo(
    () => formatTypingSummary(visibleTypingUsers),
    [visibleTypingUsers]
  );

  React.useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    const isNearBottom = distanceFromBottom < 180;

    if (isNearBottom || messages.length <= 50) {
      messagesEndRef.current?.scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
      });
    }
  }, [messages.length, activeChannel, prefersReducedMotion]);

  const handleChannelChange = React.useCallback((nextChannel: MessageChannel) => {
    setSelectedChannel(nextChannel);
    setSendError(null);
  }, []);

  const handleSend = React.useCallback(async () => {
    const trimmed = draft.trim();
    if (!trimmed || isSending) return;

    setIsSending(true);
    setSendError(null);
    try {
      await sendMessage(trimmed);
      setDraft("");
      requestAnimationFrame(() => {
        messagesEndRef.current?.scrollIntoView({
          behavior: prefersReducedMotion ? "auto" : "smooth",
        });
      });
    } catch (err) {
      setSendError(
        getErrorMessage(err, "Message could not be sent. Please try again.")
      );
    } finally {
      setIsSending(false);
    }
  }, [draft, isSending, sendMessage, prefersReducedMotion]);

  const handleComposerChange = (
    event: React.ChangeEvent<HTMLTextAreaElement>
  ) => {
    const nextValue = event.target.value;
    setDraft(nextValue);
    if (nextValue.trim().length > 0) {
      emitTyping();
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      void handleSend();
    }
  };

  const handleFormSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void handleSend();
  };

  const activeChannelMeta =
    CHANNEL_OPTIONS.find((item) => item.id === activeChannel) ??
    CHANNEL_OPTIONS[0];
  const isConnected = connectionStatus === "connected";

  return (
    <Card className="flex h-[calc(100vh-14rem)] min-h-[500px] max-h-[780px] flex-col overflow-hidden">
      {/* Top Bar */}
      <div className="flex flex-col gap-3 border-b border-border bg-surface px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {allowTeamChannel ? (
            <div
              role="tablist"
              aria-label="Project message channels"
              className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-border bg-page p-1"
            >
              {CHANNEL_OPTIONS.map((channelOption) => {
                const Icon = channelOption.icon;
                const isSelected = activeChannel === channelOption.id;
                return (
                  <button
                    key={channelOption.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => handleChannelChange(channelOption.id)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer sm:text-sm",
                      isSelected
                        ? "bg-surface text-signature shadow-2xs border border-border"
                        : "text-muted hover:text-ink border border-transparent"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{channelOption.label}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-signature-tint text-signature">
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-ink sm:text-base">
                  Project Conversation
                </h2>
                <p className="text-xs text-muted">
                  Live updates with your project team
                </p>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            <Badge
              variant={isConnected ? "approved" : "attention"}
              className="gap-1.5 px-2.5 py-1"
            >
              <StatusDot
                color={isConnected ? "var(--approved)" : "var(--attention)"}
                static={prefersReducedMotion || connectionStatus === "disconnected"}
              />
              <span>{isConnected ? "Live" : "Reconnecting"}</span>
            </Badge>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5">
          <p className="text-xs text-muted">{activeChannelMeta.description}</p>
          <OnlineParticipants users={onlineUsers} />
        </div>
      </div>

      {/* Scrollable Message Stream */}
      <div
        ref={scrollContainerRef}
        className="flex-1 space-y-4 overflow-y-auto bg-page/40 px-4 py-4 sm:px-5"
      >
        {isLoading ? (
          <div className="space-y-4 py-2" aria-busy="true" aria-label="Loading messages">
            <div className="flex items-end gap-2.5">
              <Skeleton className="h-8 w-8 rounded-full" />
              <Skeleton className="h-16 w-2/3 rounded-xl" />
            </div>
            <div className="flex items-end justify-end gap-2.5">
              <Skeleton className="h-14 w-1/2 rounded-xl" />
              <Skeleton className="h-8 w-8 rounded-full" />
            </div>
            <div className="flex items-end gap-2.5">
              <Skeleton className="h-8 w-8 rounded-full" />
              <Skeleton className="h-20 w-3/4 rounded-xl" />
            </div>
          </div>
        ) : error ? (
          <Alert variant="danger" title="Unable to load channel messages">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>{error}</span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void reloadHistory()}
              >
                Retry
              </Button>
            </div>
          </Alert>
        ) : messages.length === 0 ? (
          <div className="flex h-full min-h-[260px] flex-col items-center justify-center px-4 py-8 text-center">
            <LottiePlayer
              name="realtime-chat"
              size={84}
              aria-label="Real-time chat animation"
              className="mb-3"
            />
            <h3 className="text-sm font-semibold text-ink sm:text-base">
              No messages in this channel yet
            </h3>
            <p className="mt-1.5 max-w-md text-sm text-muted leading-relaxed">
              Start the project conversation — messages appear live for
              everyone in this channel.
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {messages.map((message) => (
              <MessageRow
                key={message.id}
                message={message}
                isOwn={Boolean(user?.id && message.senderId === user.id)}
                reducedMotion={prefersReducedMotion}
              />
            ))}
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Typing Indicator + Composer */}
      <div className="border-t border-border bg-surface px-4 pb-4 pt-2.5 sm:px-5">
        <div
          aria-live="polite"
          className="mb-2 flex min-h-[20px] items-center text-xs text-muted"
        >
          {typingText ? (
            <span className="inline-flex items-center gap-2 font-medium text-signature">
              <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-signature [animation-delay:-0.2s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-signature [animation-delay:-0.1s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-signature" />
              </span>
              <span>{typingText}</span>
            </span>
          ) : (
            <span className="text-[11px] text-muted">
              Press Enter to send, Shift+Enter for a new line
            </span>
          )}
        </div>

        {sendError ? (
          <Alert variant="danger" title="Message not sent" className="mb-3">
            {sendError}
          </Alert>
        ) : null}

        <form onSubmit={handleFormSubmit} className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Label htmlFor={composerId} className="sr-only">
              Message {activeChannelMeta.label}
            </Label>
            <Textarea
              id={composerId}
              rows={2}
              value={draft}
              onChange={handleComposerChange}
              onKeyDown={handleKeyDown}
              maxLength={4000}
              placeholder={
                activeChannel === "TEAM"
                  ? "Message internal team members..."
                  : "Write a message to the project channel..."
              }
              disabled={isSending || !projectId}
              className="min-h-[48px] max-h-36 resize-none"
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={isSending}
            disabled={!draft.trim() || !projectId}
            className="min-h-[48px] w-full shrink-0 sm:w-auto"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>Send</span>
          </Button>
        </form>
      </div>
    </Card>
  );
}
