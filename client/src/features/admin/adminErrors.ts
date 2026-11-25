const FALLBACK = "We could not reach the server. Check your internet connection and try again.";
const SERVER_TROUBLE = "Something went wrong on our side. Wait a moment and try again.";

// Looks at the error's shape, not its class, so this file needs nothing from api.ts
export function describeAdminFailure(error: unknown): string {
  const e = typeof error === "object" && error !== null ? (error as { code?: unknown; message?: unknown }) : {};
  if (e.code === "INTERNAL_ERROR") return SERVER_TROUBLE;
  if (e.code === "RATE_LIMITED") return "Too many requests. Wait a minute, then try again.";
  // The server writes these messages for people ("This order cannot move from Paid to Delivered.")
  if (typeof e.code === "string" && typeof e.message === "string" && e.message.trim() !== "") return e.message;
  return FALLBACK;
}