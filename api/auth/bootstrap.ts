import { eq } from "drizzle-orm";
import { users } from "@db/schema";
import { env } from "../lib/env";
import { getDb } from "../queries/connection";
import { hashPassword } from "./password";

const initialPassword = process.env.INITIAL_ADMIN_PASSWORD || (env.isProduction ? "" : "123456");
export const INITIAL_ADMIN = { username: "admin", password: initialPassword };
let initialization: Promise<void> | null = null;

async function initialize() {
  const db = getDb();
  const [admin] = await db.select({ id: users.id }).from(users).where(eq(users.role, "admin")).limit(1);
  if (admin) return;
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.username, INITIAL_ADMIN.username)).limit(1);
  if (existing) {
    await db.update(users).set({ role: "admin", status: "active" }).where(eq(users.id, existing.id));
    return;
  }
  if (!INITIAL_ADMIN.password) {
    throw new Error("INITIAL_ADMIN_PASSWORD must be set before the first production request");
  }
  await db.insert(users).values({
    username: INITIAL_ADMIN.username,
    name: "系统管理员",
    passwordHash: await hashPassword(INITIAL_ADMIN.password),
    role: "admin",
  });
}

export function ensureInitialAdmin() {
  if (!initialization) {
    initialization = initialize().catch((error) => {
      // 数据库临时故障不能永久污染后续登录；下一次请求应重新检查。
      initialization = null;
      throw error;
    });
  }
  return initialization;
}
