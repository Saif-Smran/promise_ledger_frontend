/** Shared formatting and response-unwrapping helpers for the client portal. */

export function formatShortDate(
  value: string | Date | null | undefined
): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(
  value: string | Date | null | undefined
): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatBdt(
  value: string | number | null | undefined
): string | null {
  if (value === null || value === undefined || value === "") return null;
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return String(value);
  return `BDT ${new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
  }).format(num)}`;
}

export function unwrapEntity<T>(
  payload: T | Record<string, T> | null | undefined,
  key: string
): T | undefined {
  if (!payload || typeof payload !== "object") return undefined;
  if (key in payload) {
    return (payload as Record<string, T>)[key];
  }
  return payload as T;
}
