const SESSION_TOKEN_KEY = "zhixue_session_token";

export const SESSION_EXPIRED_EVENT = "zhixue:session-expired";

export function notifySessionExpired() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
}

export function isSessionExpiredError(error: unknown) {
  return Boolean(
    error &&
      typeof error === "object" &&
      "data" in error &&
      (error as { data?: { code?: unknown } }).data?.code === "UNAUTHORIZED",
  );
}

// Only allow same-origin, non-login return paths; protects against open
// redirects when `state.from` is user-controlled (e.g. a crafted link).
export function safeReturnPath(value: unknown) {
  if (typeof value !== "string") return "/classes";
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/login") || value.includes("\\")) return "/classes";
  return value;
}

// Only the login credential is kept here. Classes, access grants, drafts and
// every other business record remain in the server database.
export function getSessionToken() {
  try {
    return window.localStorage.getItem(SESSION_TOKEN_KEY) ?? "";
  } catch {
    return "";
  }
}

export function setSessionToken(token: string) {
  try {
    if (token) window.localStorage.setItem(SESSION_TOKEN_KEY, token);
    else window.localStorage.removeItem(SESSION_TOKEN_KEY);
  } catch {
    // The cookie channel still works when storage is unavailable.
  }
}
