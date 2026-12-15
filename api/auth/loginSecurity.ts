import { createHash } from "node:crypto";
import { and, eq, gte, lt, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { loginAttempts } from "@db/schema";
import { getDb } from "../queries/connection";

const WINDOW_MINUTES = 15;
const MAX_ACCOUNT_FAILURES = 5;
const MAX_IP_FAILURES = 30;

function normalizedUsername(username: string) {
  return username.trim().toLowerCase().slice(0, 32);
}

function requestIpHash(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || req.headers.get("x-real-ip")?.trim()
    || "unknown";
  return createHash("sha256").update(`zhixue-login:${ip}`).digest("hex");
}

async function failureCount(username: string, ipHash: string, since: Date) {
  const db = getDb();
  const [account] = await db.select({ count: sql<number>`count(*)` }).from(loginAttempts).where(and(
    eq(loginAttempts.username, username),
    gte(loginAttempts.createdAt, since),
  ));
  const [network] = await db.select({ count: sql<number>`count(*)` }).from(loginAttempts).where(and(
    eq(loginAttempts.ipHash, ipHash),
    gte(loginAttempts.createdAt, since),
  ));
  return { account: Number(account?.count ?? 0), network: Number(network?.count ?? 0) };
}

export async function assertLoginAllowed(usernameInput: string, req: Request) {
  const username = normalizedUsername(usernameInput);
  const ipHash = requestIpHash(req);
  const since = new Date(Date.now() - WINDOW_MINUTES * 60_000);
  const failures = await failureCount(username, ipHash, since);
  if (failures.account >= MAX_ACCOUNT_FAILURES || failures.network >= MAX_IP_FAILURES) {
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message: `登录失败次数过多，请 ${WINDOW_MINUTES} 分钟后再试`,
    });
  }
  return { username, ipHash };
}

export async function recordLoginFailure(key: { username: string; ipHash: string }) {
  await getDb().insert(loginAttempts).values(key);
  if (Math.random() < 0.05) {
    await getDb().delete(loginAttempts).where(lt(
      loginAttempts.createdAt,
      new Date(Date.now() - 24 * 60 * 60_000),
    ));
  }
}

export async function clearLoginFailures(usernameInput: string) {
  await getDb().delete(loginAttempts).where(eq(loginAttempts.username, normalizedUsername(usernameInput)));
}
