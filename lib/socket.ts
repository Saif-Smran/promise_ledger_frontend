"use client";

import * as React from "react";
import { io, type Socket } from "socket.io-client";
import { api, getErrorMessage } from "@/lib/api";
import type { ProjectRole } from "@/lib/types";

export type MessageChannel = "GENERAL" | "TEAM";

export interface ProjectMessageSender {
  id: string;
  name: string;
  avatarUrl: string | null;
  role: ProjectRole;
}

export interface ProjectMessageItem {
  id: string;
  projectId: string;
  channel: MessageChannel;
  content: string;
  createdAt: string;
  senderId: string;
  senderRole: ProjectRole;
  sender: ProjectMessageSender;
}

export interface OnlineMember {
  id: string;
  name: string;
  role: ProjectRole | string;
}

export interface TypingMember {
  userId: string;
  userName: string;
}

export type SocketConnectionStatus =
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected";

interface MessagesHistoryResponse {
  items: ProjectMessageItem[];
  channel: MessageChannel;
}

interface CreateMessageResponse {
  message: ProjectMessageItem;
}

interface SocketTokenResponse {
  token: string;
}

interface SocketAckPayload {
  ok: boolean;
  error?: string;
  code?: string;
  message?: ProjectMessageItem;
  projectId?: string;
  channel?: MessageChannel;
  users?: OnlineMember[];
}

interface PresenceUpdatePayload {
  projectId: string;
  channel: MessageChannel;
  users: OnlineMember[];
}

interface TypingUpdatePayload {
  projectId: string;
  channel: MessageChannel;
  userId: string;
  userName: string;
  isTyping: boolean;
}

interface RoomChatState {
  roomKey: string;
  messages: ProjectMessageItem[];
  onlineUsers: OnlineMember[];
  typingUsers: TypingMember[];
  connectionStatus: SocketConnectionStatus;
  isLoading: boolean;
  error: string | null;
}

const DEFAULT_SOCKET_URL = "http://localhost:4000";
const HISTORY_LIMIT = 50;
const TYPING_START_THROTTLE_MS = 1800;
const TYPING_STOP_DEBOUNCE_MS = 2500;
const REMOTE_TYPING_TTL_MS = 4000;
const SOCKET_ACK_TIMEOUT_MS = 6000;

function createEmptyRoomState(
  roomKey: string,
  isLoading: boolean,
  connectionStatus: SocketConnectionStatus
): RoomChatState {
  return {
    roomKey,
    messages: [],
    onlineUsers: [],
    typingUsers: [],
    connectionStatus,
    isLoading,
    error: null,
  };
}

function appendUniqueMessage(
  prev: ProjectMessageItem[],
  incoming: ProjectMessageItem
): ProjectMessageItem[] {
  if (prev.some((item) => item.id === incoming.id)) {
    return prev;
  }
  return [...prev, incoming];
}

export interface UseProjectChatSocketResult {
  messages: ProjectMessageItem[];
  onlineUsers: OnlineMember[];
  typingUsers: TypingMember[];
  connectionStatus: SocketConnectionStatus;
  isLoading: boolean;
  error: string | null;
  sendMessage: (content: string) => Promise<ProjectMessageItem | null>;
  emitTyping: () => void;
  reloadHistory: () => Promise<void>;
}

/**
 * Connects to the PromiseLedger Socket.IO server for a specific project channel,
 * loads initial message history via REST, tracks live presence and typing state,
 * and falls back to REST POST when the socket transport is unavailable.
 */
export function useProjectChatSocket(
  projectId: string,
  channel: MessageChannel
): UseProjectChatSocketResult {
  const currentRoomKey = projectId ? `${projectId}:${channel}` : "";

  const [roomState, setRoomState] = React.useState<RoomChatState>(() =>
    createEmptyRoomState(
      currentRoomKey,
      Boolean(projectId),
      projectId ? "connecting" : "disconnected"
    )
  );

  const socketRef = React.useRef<Socket | null>(null);
  const isTypingRef = React.useRef<boolean>(false);
  const lastTypingSentAtRef = React.useRef<number>(0);
  const typingStopTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const remoteTypingTimersRef = React.useRef<
    Map<string, ReturnType<typeof setTimeout>>
  >(new Map());

  const updateRoomState = React.useCallback(
    (
      targetRoomKey: string,
      updater: (prev: RoomChatState) => RoomChatState
    ) => {
      setRoomState((prev) => {
        const base =
          prev.roomKey === targetRoomKey
            ? prev
            : createEmptyRoomState(targetRoomKey, true, "connecting");
        return updater(base);
      });
    },
    []
  );

  const clearLocalTypingTimers = React.useCallback(() => {
    if (typingStopTimerRef.current) {
      clearTimeout(typingStopTimerRef.current);
      typingStopTimerRef.current = null;
    }
    isTypingRef.current = false;
    lastTypingSentAtRef.current = 0;
  }, []);

  const clearRemoteTypingTimers = React.useCallback(() => {
    for (const timer of remoteTypingTimersRef.current.values()) {
      clearTimeout(timer);
    }
    remoteTypingTimersRef.current.clear();
  }, []);

  const fetchHistory = React.useCallback(async () => {
    if (!projectId) {
      return;
    }

    const targetRoomKey = `${projectId}:${channel}`;
    updateRoomState(targetRoomKey, (prev) => ({
      ...prev,
      isLoading: true,
      error: null,
    }));

    try {
      const data = await api.get<MessagesHistoryResponse>(
        `/projects/${encodeURIComponent(projectId)}/messages?channel=${channel}&limit=${HISTORY_LIMIT}`
      );
      updateRoomState(targetRoomKey, (prev) => ({
        ...prev,
        messages: Array.isArray(data?.items) ? data.items : [],
        isLoading: false,
      }));
    } catch (err) {
      updateRoomState(targetRoomKey, (prev) => ({
        ...prev,
        isLoading: false,
        error: getErrorMessage(
          err,
          "Unable to load messages for this channel."
        ),
      }));
    }
  }, [projectId, channel, updateRoomState]);

  React.useEffect(() => {
    if (!projectId) {
      return;
    }

    const targetRoomKey = `${projectId}:${channel}`;
    let cancelled = false;
    let activeSocket: Socket | null = null;
    let refreshingToken = false;

    async function initialize() {
      const historyPromise = api
        .get<MessagesHistoryResponse>(
          `/projects/${encodeURIComponent(projectId)}/messages?channel=${channel}&limit=${HISTORY_LIMIT}`
        )
        .then((data) => {
          if (!cancelled) {
            updateRoomState(targetRoomKey, (prev) => ({
              ...prev,
              messages: Array.isArray(data?.items) ? data.items : [],
              isLoading: false,
              error: null,
            }));
          }
        })
        .catch((err) => {
          if (!cancelled) {
            updateRoomState(targetRoomKey, (prev) => ({
              ...prev,
              isLoading: false,
              error: getErrorMessage(
                err,
                "Unable to load messages for this channel."
              ),
            }));
          }
        });

      let token: string | undefined;
      try {
        const tokenPayload = await api.get<SocketTokenResponse>(
          "/auth/socket-token"
        );
        token = tokenPayload?.token;
      } catch {
        // Proceed with httpOnly cookies if socket-token endpoint fails transiently.
      }

      await historyPromise;
      if (cancelled) return;

      const socketUrl =
        process.env.NEXT_PUBLIC_SOCKET_URL || DEFAULT_SOCKET_URL;

      const socket = io(socketUrl, {
        withCredentials: true,
        auth: token ? { token } : undefined,
        transports: ["websocket", "polling"],
      });

      activeSocket = socket;
      socketRef.current = socket;

      const joinRoom = () => {
        socket.emit(
          "project:join",
          { projectId, channel },
          (ack?: SocketAckPayload) => {
            if (cancelled) return;
            if (ack?.ok) {
              if (Array.isArray(ack.users)) {
                updateRoomState(targetRoomKey, (prev) => ({
                  ...prev,
                  onlineUsers: ack.users ?? [],
                }));
              }
            } else if (ack?.error) {
              updateRoomState(targetRoomKey, (prev) => ({
                ...prev,
                error: ack.error ?? prev.error,
              }));
            }
          }
        );
      };

      socket.on("connect", () => {
        if (cancelled) return;
        updateRoomState(targetRoomKey, (prev) => ({
          ...prev,
          connectionStatus: "connected",
          error:
            prev.error ===
            "Realtime connection interrupted. Trying to reconnect..."
              ? null
              : prev.error,
        }));
        joinRoom();
      });

      socket.on("disconnect", (reason) => {
        if (cancelled) return;
        updateRoomState(targetRoomKey, (prev) => ({
          ...prev,
          connectionStatus:
            reason === "io client disconnect"
              ? "disconnected"
              : "reconnecting",
        }));
      });

      socket.io.on("reconnect_attempt", () => {
        if (cancelled) return;
        updateRoomState(targetRoomKey, (prev) => ({
          ...prev,
          connectionStatus: "reconnecting",
        }));
      });

      socket.on("connect_error", async (err) => {
        if (cancelled) return;
        updateRoomState(targetRoomKey, (prev) => ({
          ...prev,
          connectionStatus: "reconnecting",
        }));

        // Refresh the short-lived socket JWT if the previous token expired before reconnect.
        if (err?.message === "UNAUTHORIZED" && !refreshingToken) {
          refreshingToken = true;
          try {
            const refreshed = await api.get<SocketTokenResponse>(
              "/auth/socket-token"
            );
            if (!cancelled && refreshed?.token) {
              socket.auth = { token: refreshed.token };
            }
          } catch {
            // Keep existing credentials and let Socket.IO retry backoff handle it.
          } finally {
            refreshingToken = false;
          }
        }
      });

      socket.on("message:new", (incoming: ProjectMessageItem) => {
        if (cancelled || !incoming) return;
        if (incoming.projectId !== projectId || incoming.channel !== channel) {
          return;
        }
        updateRoomState(targetRoomKey, (prev) => ({
          ...prev,
          messages: appendUniqueMessage(prev.messages, incoming),
        }));
      });

      socket.on("presence:update", (payload: PresenceUpdatePayload) => {
        if (cancelled || !payload) return;
        if (payload.projectId !== projectId || payload.channel !== channel) {
          return;
        }
        updateRoomState(targetRoomKey, (prev) => ({
          ...prev,
          onlineUsers: Array.isArray(payload.users) ? payload.users : [],
        }));
      });

      socket.on("typing:update", (payload: TypingUpdatePayload) => {
        if (cancelled || !payload) return;
        if (payload.projectId !== projectId || payload.channel !== channel) {
          return;
        }

        const existingTimer = remoteTypingTimersRef.current.get(payload.userId);
        if (existingTimer) {
          clearTimeout(existingTimer);
          remoteTypingTimersRef.current.delete(payload.userId);
        }

        if (!payload.isTyping) {
          updateRoomState(targetRoomKey, (prev) => ({
            ...prev,
            typingUsers: prev.typingUsers.filter(
              (item) => item.userId !== payload.userId
            ),
          }));
          return;
        }

        updateRoomState(targetRoomKey, (prev) => {
          const exists = prev.typingUsers.some(
            (item) => item.userId === payload.userId
          );
          const nextTypingUsers = exists
            ? prev.typingUsers.map((item) =>
                item.userId === payload.userId
                  ? { userId: payload.userId, userName: payload.userName }
                  : item
              )
            : [
                ...prev.typingUsers,
                { userId: payload.userId, userName: payload.userName },
              ];
          return {
            ...prev,
            typingUsers: nextTypingUsers,
          };
        });

        const expiryTimer = setTimeout(() => {
          remoteTypingTimersRef.current.delete(payload.userId);
          updateRoomState(targetRoomKey, (prev) => ({
            ...prev,
            typingUsers: prev.typingUsers.filter(
              (item) => item.userId !== payload.userId
            ),
          }));
        }, REMOTE_TYPING_TTL_MS);

        remoteTypingTimersRef.current.set(payload.userId, expiryTimer);
      });

      socket.on("error", (payload: { code?: string; message?: string }) => {
        if (cancelled) return;
        if (payload?.message) {
          updateRoomState(targetRoomKey, (prev) => ({
            ...prev,
            error: payload.message ?? prev.error,
          }));
        }
      });
    }

    void initialize();

    return () => {
      cancelled = true;
      clearLocalTypingTimers();
      clearRemoteTypingTimers();

      if (activeSocket) {
        if (activeSocket.connected) {
          activeSocket.emit("typing:stop", { projectId, channel });
          activeSocket.emit("project:leave", { projectId, channel });
        }
        activeSocket.removeAllListeners();
        activeSocket.io.removeAllListeners();
        activeSocket.disconnect();
      }
      if (socketRef.current === activeSocket) {
        socketRef.current = null;
      }
    };
  }, [
    projectId,
    channel,
    clearLocalTypingTimers,
    clearRemoteTypingTimers,
    updateRoomState,
  ]);

  const emitTypingStop = React.useCallback(() => {
    clearLocalTypingTimers();
    const socket = socketRef.current;
    if (socket?.connected && projectId) {
      socket.emit("typing:stop", { projectId, channel });
    }
  }, [clearLocalTypingTimers, projectId, channel]);

  const emitTyping = React.useCallback(() => {
    const socket = socketRef.current;
    if (!socket?.connected || !projectId) {
      return;
    }

    const now = Date.now();
    if (
      !isTypingRef.current ||
      now - lastTypingSentAtRef.current >= TYPING_START_THROTTLE_MS
    ) {
      isTypingRef.current = true;
      lastTypingSentAtRef.current = now;
      socket.emit("typing:start", { projectId, channel });
    }

    if (typingStopTimerRef.current) {
      clearTimeout(typingStopTimerRef.current);
    }
    typingStopTimerRef.current = setTimeout(() => {
      emitTypingStop();
    }, TYPING_STOP_DEBOUNCE_MS);
  }, [projectId, channel, emitTypingStop]);

  const sendViaRest = React.useCallback(
    async (trimmedContent: string): Promise<ProjectMessageItem> => {
      const targetRoomKey = `${projectId}:${channel}`;
      const response = await api.post<CreateMessageResponse>(
        `/projects/${encodeURIComponent(projectId)}/messages`,
        { channel, content: trimmedContent }
      );
      if (!response?.message) {
        throw new Error("Message response was empty.");
      }
      updateRoomState(targetRoomKey, (prev) => ({
        ...prev,
        messages: appendUniqueMessage(prev.messages, response.message),
      }));
      return response.message;
    },
    [projectId, channel, updateRoomState]
  );

  const sendMessage = React.useCallback(
    async (content: string): Promise<ProjectMessageItem | null> => {
      const trimmed = content.trim();
      if (!trimmed || !projectId) {
        return null;
      }

      const targetRoomKey = `${projectId}:${channel}`;
      emitTypingStop();

      const socket = socketRef.current;
      if (socket?.connected) {
        return new Promise<ProjectMessageItem>((resolve, reject) => {
          let settled = false;

          const timeout = setTimeout(() => {
            if (settled) return;
            settled = true;
            void sendViaRest(trimmed).then(resolve).catch(reject);
          }, SOCKET_ACK_TIMEOUT_MS);

          socket.emit(
            "message:send",
            { projectId, channel, content: trimmed },
            (ack?: SocketAckPayload) => {
              if (settled) return;
              settled = true;
              clearTimeout(timeout);

              if (ack?.ok && ack.message) {
                const delivered = ack.message;
                updateRoomState(targetRoomKey, (prev) => ({
                  ...prev,
                  messages: appendUniqueMessage(prev.messages, delivered),
                }));
                resolve(delivered);
                return;
              }

              reject(
                new Error(ack?.error || "Unable to send message right now.")
              );
            }
          );
        });
      }

      return sendViaRest(trimmed);
    },
    [projectId, channel, emitTypingStop, sendViaRest, updateRoomState]
  );

  const activeState =
    projectId && roomState.roomKey === currentRoomKey
      ? roomState
      : createEmptyRoomState(
          currentRoomKey,
          Boolean(projectId),
          projectId ? "connecting" : "disconnected"
        );

  return {
    messages: activeState.messages,
    onlineUsers: activeState.onlineUsers,
    typingUsers: activeState.typingUsers,
    connectionStatus: activeState.connectionStatus,
    isLoading: activeState.isLoading,
    error: activeState.error,
    sendMessage,
    emitTyping,
    reloadHistory: fetchHistory,
  };
}
