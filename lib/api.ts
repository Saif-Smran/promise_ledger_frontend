import type { ApiErrorEnvelope, ApiSuccessEnvelope } from "./types";

const API_BASE = "/api/v1";

const NO_REFRESH_PATHS = new Set([
  "/auth/login",
  "/auth/register",
  "/auth/refresh",
]);

/** Structured API error returned by PromiseLedger backend endpoints. */
export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: unknown
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface ApiRequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

let refreshInFlight: Promise<boolean> | null = null;

function buildApiPath(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (normalized.startsWith(`${API_BASE}/`) || normalized === API_BASE) {
    return normalized;
  }
  return `${API_BASE}${normalized}`;
}

function shouldSkipRefresh(apiPath: string): boolean {
  const stripped = apiPath.startsWith(API_BASE)
    ? apiPath.slice(API_BASE.length)
    : apiPath;
  const pathOnly = stripped.split("?")[0];
  return NO_REFRESH_PATHS.has(pathOnly);
}

/**
 * Performs a single deduplicated session refresh so concurrent 401 responses
 * share one refresh call and avoid rotating tokens twice.
 */
async function refreshSession(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const res = await fetch(buildApiPath("/auth/refresh"), {
          method: "POST",
          credentials: "include",
        });
        return res.ok;
      } catch {
        return false;
      } finally {
        refreshInFlight = null;
      }
    })();
  }
  return refreshInFlight;
}

async function parseErrorResponse(res: Response): Promise<ApiError> {
  const contentType = res.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      const payload = (await res.json()) as Partial<ApiErrorEnvelope> & {
        message?: string;
      };
      if (payload?.error) {
        return new ApiError(
          res.status,
          payload.error.code || "API_ERROR",
          payload.error.message || res.statusText || "Request failed",
          payload.error.details
        );
      }
      if (typeof payload?.message === "string") {
        return new ApiError(res.status, "API_ERROR", payload.message);
      }
    } catch {
      // Fallback to status text below if body is invalid JSON.
    }
  }
  return new ApiError(
    res.status,
    res.status === 401 ? "UNAUTHORIZED" : "HTTP_ERROR",
    res.statusText || `Request failed with status ${res.status}`
  );
}

async function requestJson<T>(
  path: string,
  init: RequestInit,
  hasRetried = false
): Promise<T> {
  const url = buildApiPath(path);
  const res = await fetch(url, {
    ...init,
    credentials: "include",
  });

  if (res.status === 401 && !hasRetried && !shouldSkipRefresh(url)) {
    const refreshed = await refreshSession();
    if (refreshed) {
      return requestJson<T>(path, init, true);
    }
  }

  if (!res.ok) {
    throw await parseErrorResponse(res);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const json = (await res.json()) as
    | ApiSuccessEnvelope<T>
    | ApiErrorEnvelope;

  if (
    json &&
    typeof json === "object" &&
    "success" in json &&
    json.success === false
  ) {
    throw new ApiError(
      res.status,
      json.error?.code || "API_ERROR",
      json.error?.message || "Request failed",
      json.error?.details
    );
  }

  if (
    json &&
    typeof json === "object" &&
    "success" in json &&
    json.success === true
  ) {
    return json.data;
  }

  return json as unknown as T;
}

function extractFilename(disposition: string | null): string | undefined {
  if (!disposition) return undefined;
  const utfMatch = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
  if (utfMatch?.[1]) {
    try {
      return decodeURIComponent(utfMatch[1]);
    } catch {
      return utfMatch[1];
    }
  }
  const quotedMatch = /filename="([^"]+)"/i.exec(disposition);
  if (quotedMatch?.[1]) return quotedMatch[1];
  const plainMatch = /filename=([^;]+)/i.exec(disposition);
  return plainMatch?.[1]?.trim();
}

async function requestBlob(
  path: string,
  options?: ApiRequestOptions,
  hasRetried = false
): Promise<{ blob: Blob; filename?: string }> {
  const url = buildApiPath(path);
  const res = await fetch(url, {
    method: "GET",
    credentials: "include",
    signal: options?.signal,
    headers: options?.headers,
  });

  if (res.status === 401 && !hasRetried && !shouldSkipRefresh(url)) {
    const refreshed = await refreshSession();
    if (refreshed) {
      return requestBlob(path, options, true);
    }
  }

  if (!res.ok) {
    throw await parseErrorResponse(res);
  }

  const blob = await res.blob();
  const filename = extractFilename(res.headers.get("content-disposition"));
  return { blob, filename };
}

/** Shared typed API client bound to `/api/v1`. */
export const api = {
  get<T>(path: string, options?: ApiRequestOptions): Promise<T> {
    return requestJson<T>(path, {
      method: "GET",
      signal: options?.signal,
      headers: options?.headers,
    });
  },

  post<T>(
    path: string,
    body?: unknown,
    options?: ApiRequestOptions
  ): Promise<T> {
    return requestJson<T>(path, {
      method: "POST",
      signal: options?.signal,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...options?.headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  },

  patch<T>(
    path: string,
    body?: unknown,
    options?: ApiRequestOptions
  ): Promise<T> {
    return requestJson<T>(path, {
      method: "PATCH",
      signal: options?.signal,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...options?.headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  },

  delete<T>(path: string, options?: ApiRequestOptions): Promise<T> {
    return requestJson<T>(path, {
      method: "DELETE",
      signal: options?.signal,
      headers: options?.headers,
    });
  },

  upload<T>(
    path: string,
    formData: FormData,
    options?: ApiRequestOptions
  ): Promise<T> {
    return requestJson<T>(path, {
      method: "POST",
      signal: options?.signal,
      headers: options?.headers,
      body: formData,
    });
  },

  downloadBlob(
    path: string,
    options?: ApiRequestOptions
  ): Promise<{ blob: Blob; filename?: string }> {
    return requestBlob(path, options);
  },
};

/** Extract a safe human-readable error message from unknown errors. */
export function getErrorMessage(
  err: unknown,
  fallback = "Something went wrong. Please try again."
): string {
  if (err instanceof ApiError) {
    return err.message || fallback;
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}
