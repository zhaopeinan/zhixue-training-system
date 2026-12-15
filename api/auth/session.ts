import { createHash, randomBytes } from "node:crypto";
import { and, desc, eq, gt, inArray, lt } from "drizzle-orm";
import { sessions, users, type User } from "@db/schema";
import { getDb } from "../queries/connection";
import { env } from "../lib/env";

export const SESSION_COOKIE = "zhixue_session";
const SESSION_DAYS = 7;

function tokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function readTokens(req: Request) {
  const cookie = req.headers.get("cookie") ?? "";
  const tokens: string[] = [];
  const authorization = req.headers.get("authorization") ?? "";
  if (authorization.startsWith("Bearer ")) {
    const token = authorization.slice(7).trim();
    if (token) tokens.push(token);
  }
  for (const part of cookie.split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key !== SESSION_COOKIE) continue;
    try {
      const token = decodeURIComponent(value.join("="));
      if (token && !tokens.includes(token)) tokens.push(token);
    } catch {
      // Ignore malformed legacy cookies and continue checking the remaining ones.
    }
  }
  return tokens;
}

function needsCrossSiteCookie(req: Request) {
  const forwardedProtocol = req.headers.get("x-forwarded-proto")?.split(",")[0].trim();
  return env.isProduction || forwardedProtocol === "https" || new URL(req.url).protocol === "https:";
}

function sessionCookie(token: string, maxAge: number, crossSite: boolean, partitioned = crossSite) {
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    // An embedded HTTPS preview needs a cross-site cookie even when the app is
    // served by the development server. Plain localhost HTTP keeps a Lax cookie.
    crossSite ? "SameSite=None" : "SameSite=Lax",
    `Max-Age=${maxAge}`,
  ];
  if (crossSite) parts.push("Secure");
  if (partitioned) parts.push("Partitioned");
  return parts.join("; ");
}

function clearBrowserSessions(req: Request, resHeaders: Headers) {
  // Expire both legacy unpartitioned cookies and the current partitioned one.
  resHeaders.append("Set-Cookie", sessionCookie("", 0, false));
  if (needsCrossSiteCookie(req)) {
    resHeaders.append("Set-Cookie", sessionCookie("", 0, true, false));
    resHeaders.append("Set-Cookie", sessionCookie("", 0, true, true));
  }
}

export async function createSession(userId: number, req: Request, resHeaders: Headers) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await getDb().insert(sessions).values({ id: tokenHash(token), userId, expiresAt });
  if (Math.random() < 0.05) {
    // Opportunistic cleanup keeps expired session rows from growing forever.
    await getDb().delete(sessions).where(lt(sessions.expiresAt, new Date())).catch(() => undefined);
  }
  clearBrowserSessions(req, resHeaders);
  resHeaders.append("Set-Cookie", sessionCookie(token, SESSION_DAYS * 24 * 60 * 60, needsCrossSiteCookie(req)));
  return token;
}

export async function getSessionUser(req: Request): Promise<User | null> {
  const ids = readTokens(req).map(tokenHash);
  if (!ids.length) return null;
  const [row] = await getDb()
    .select({ user: users, session: sessions })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(inArray(sessions.id, ids), gt(sessions.expiresAt, new Date())))
    .orderBy(desc(sessions.createdAt))
    .limit(1);
  if (!row || row.user.status !== "active") return null;
  return row.user;
}

export async function destroySession(req: Request, resHeaders: Headers) {
  const ids = readTokens(req).map(tokenHash);
  if (ids.length) await getDb().delete(sessions).where(inArray(sessions.id, ids));
  clearBrowserSessions(req, resHeaders);
}

export function publicUser(user: User) {
  return {
    id: user.id,
    username: user.username,
    phone: user.phone,
    name: user.name,
    role: user.role,
    status: user.status,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
  };
}
