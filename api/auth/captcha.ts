import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, eq, gt, isNull, lt, or, sql } from "drizzle-orm";
import { loginChallenges } from "@db/schema";
import { getDb } from "../queries/connection";

const CAPTCHA_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const CAPTCHA_LENGTH = 4;
const CAPTCHA_MINUTES = 5;
const MAX_CAPTCHA_ATTEMPTS = 5;
const TRANSIENT_DATABASE_ERRORS = new Set([
  "ETIMEDOUT",
  "ECONNRESET",
  "ECONNREFUSED",
  "EPIPE",
  "PROTOCOL_CONNECTION_LOST",
]);

function isTransientDatabaseError(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { code?: unknown; cause?: unknown };
  const cause = candidate.cause && typeof candidate.cause === "object"
    ? candidate.cause as { code?: unknown }
    : undefined;
  return [candidate.code, cause?.code].some((code) => typeof code === "string" && TRANSIENT_DATABASE_ERRORS.has(code));
}

function wait(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function answerDigest(answer: string, salt: string) {
  return createHash("sha256").update(`${salt}:${answer.toUpperCase()}`).digest();
}

function captchaSvg(code: string) {
  const lines = Array.from({ length: 5 }, () => {
    const x1 = randomInt(0, 130);
    const y1 = randomInt(8, 50);
    const x2 = randomInt(20, 150);
    const y2 = randomInt(8, 50);
    return `<path d="M${x1} ${y1} Q${randomInt(20, 130)} ${randomInt(0, 56)} ${x2} ${y2}" stroke="#9db3d4" stroke-width="1" opacity=".55" fill="none"/>`;
  }).join("");
  const dots = Array.from({ length: 16 }, () => `<circle cx="${randomInt(4, 148)}" cy="${randomInt(4, 52)}" r="${randomInt(1, 2)}" fill="#7693bd" opacity=".5"/>`).join("");
  const characters = [...code].map((character, index) => {
    const x = 22 + index * 33;
    const y = randomInt(35, 42);
    const rotation = randomInt(-18, 19);
    const color = ["#173e77", "#245a9c", "#294765", "#176b87"][index];
    return `<text x="${x}" y="${y}" transform="rotate(${rotation} ${x} ${y})" fill="${color}" font-family="Arial,sans-serif" font-size="29" font-weight="700">${character}</text>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="152" height="56" viewBox="0 0 152 56"><rect width="152" height="56" rx="9" fill="#f3f7fc"/>${lines}${dots}${characters}</svg>`;
}

export async function createLoginCaptcha() {
  const db = getDb();
  const code = Array.from({ length: CAPTCHA_LENGTH }, () => CAPTCHA_ALPHABET[randomInt(CAPTCHA_ALPHABET.length)]).join("");
  const id = randomBytes(24).toString("base64url");
  const salt = randomBytes(12).toString("hex");
  const now = new Date();
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await db.insert(loginChallenges).values({
        id,
        answerHash: answerDigest(code, salt).toString("hex"),
        salt,
        expiresAt: new Date(now.getTime() + CAPTCHA_MINUTES * 60_000),
      });
      break;
    } catch (error) {
      if (attempt === 0 && isTransientDatabaseError(error)) {
        await wait(350);
        continue;
      }
      console.error("登录验证码写入失败", error instanceof Error ? error.message : error);
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "验证码服务暂时不可用，请点击图片重试；若持续失败，请稍后再试",
      });
    }
  }
  if (randomInt(10) === 0) {
    void db.delete(loginChallenges).where(or(
      lt(loginChallenges.expiresAt, new Date(now.getTime() - 24 * 60 * 60_000)),
      lt(loginChallenges.createdAt, new Date(now.getTime() - 24 * 60 * 60_000)),
    )).catch(() => undefined);
  }
  return {
    challengeId: id,
    image: `data:image/svg+xml;base64,${Buffer.from(captchaSvg(code)).toString("base64")}`,
    expiresIn: CAPTCHA_MINUTES * 60,
  };
}

export async function verifyLoginCaptcha(challengeId: string, answer: string) {
  const db = getDb();
  const [challenge] = await db.select().from(loginChallenges).where(and(
    eq(loginChallenges.id, challengeId),
    isNull(loginChallenges.consumedAt),
    gt(loginChallenges.expiresAt, new Date()),
    lt(loginChallenges.attempts, MAX_CAPTCHA_ATTEMPTS),
  )).limit(1);
  if (!challenge) return false;

  const supplied = answerDigest(answer.trim(), challenge.salt);
  const expected = Buffer.from(challenge.answerHash, "hex");
  const valid = supplied.length === expected.length && timingSafeEqual(supplied, expected);
  if (valid) {
    const [result] = await db.update(loginChallenges).set({ consumedAt: new Date() }).where(and(
      eq(loginChallenges.id, challenge.id),
      isNull(loginChallenges.consumedAt),
    ));
    return result.affectedRows === 1;
  }

  await db.update(loginChallenges).set({
    attempts: sql`${loginChallenges.attempts} + 1`,
    ...(challenge.attempts + 1 >= MAX_CAPTCHA_ATTEMPTS ? { consumedAt: new Date() } : {}),
  }).where(eq(loginChallenges.id, challenge.id));
  return false;
}
