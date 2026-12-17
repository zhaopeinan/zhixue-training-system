import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { desc, eq, or } from "drizzle-orm";
import { phoneSchema, strongPasswordSchema } from "@contracts/auth";
import { caseSubmissions, driveFiles, sessions, users } from "@db/schema";
import { createRouter, publicQuery } from "./middleware";
import { authedQuery } from "./auth/procedures";
import { hashPassword, verifyPassword } from "./auth/password";
import { createSession, destroySession, getSessionUser, publicUser } from "./auth/session";
import { ensureInitialAdmin } from "./auth/bootstrap";
import { createLoginCaptcha, verifyLoginCaptcha } from "./auth/captcha";
import { assertLoginAllowed, clearLoginFailures, recordLoginFailure } from "./auth/loginSecurity";
import { writeAuditLog } from "./lib/audit";
import { caseResultFileKeys } from "./lib/caseFiles";
import { storage } from "./lib/storage";
import { getDb } from "./queries/connection";

export const authRouter = createRouter({
  me: publicQuery.query(async ({ ctx }) => {
    await ensureInitialAdmin();
    const user = await getSessionUser(ctx.req);
    return user ? publicUser(user) : null;
  }),

  register: publicQuery
    .input(z.object({
      name: z.string().trim().min(1, "请填写姓名").max(50),
      phone: phoneSchema,
      password: strongPasswordSchema,
      confirmation: z.string().min(1, "请再次输入密码"),
    }).superRefine((value, ctx) => {
      if (value.password !== value.confirmation) ctx.addIssue({ code: "custom", path: ["confirmation"], message: "两次输入的密码不一致" });
    }))
    .mutation(async ({ ctx, input }) => {
      await ensureInitialAdmin();
      const db = getDb();
      const [existing] = await db.select({ id: users.id }).from(users).where(or(eq(users.username, input.phone), eq(users.phone, input.phone))).limit(1);
      if (existing) throw new TRPCError({ code: "CONFLICT", message: "该手机号已被注册" });
      const [{ id }] = await db.insert(users).values({
        name: input.name,
        username: input.phone,
        phone: input.phone,
        passwordHash: await hashPassword(input.password),
      }).$returningId();
      const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
      const sessionToken = await createSession(id, ctx.req, ctx.resHeaders);
      return { ...publicUser(user), sessionToken };
    }),

  captcha: publicQuery.mutation(async () => createLoginCaptcha()),

  login: publicQuery
    .input(z.object({
      username: z.string().trim().min(1, "请输入手机号或用户名"),
      password: z.string().min(1, "请输入密码"),
      captchaId: z.string().min(1, "请获取验证码"),
      captchaAnswer: z.string().trim().length(4, "请输入 4 位验证码"),
    }))
    .mutation(async ({ ctx, input }) => {
      await ensureInitialAdmin();
      const securityKey = await assertLoginAllowed(input.username, ctx.req);
      if (!(await verifyLoginCaptcha(input.captchaId, input.captchaAnswer))) {
        await recordLoginFailure(securityKey);
        throw new TRPCError({ code: "BAD_REQUEST", message: "验证码不正确或已过期，请重新输入" });
      }
      const db = getDb();
      const [user] = await db.select().from(users).where(or(eq(users.username, input.username), eq(users.phone, input.username))).limit(1);
      if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
        await recordLoginFailure(securityKey);
        throw new TRPCError({ code: "UNAUTHORIZED", message: "手机号/用户名或密码不正确" });
      }
      if (user.status !== "active") {
        throw new TRPCError({ code: "FORBIDDEN", message: "账号已停用，请联系管理员" });
      }
      await clearLoginFailures(input.username);
      await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
      const sessionToken = await createSession(user.id, ctx.req, ctx.resHeaders);
      return { ...publicUser({ ...user, lastLoginAt: new Date() }), sessionToken };
    }),

  logout: publicQuery.mutation(async ({ ctx }) => {
    await destroySession(ctx.req, ctx.resHeaders);
    return { ok: true };
  }),

  changePassword: authedQuery
    .input(z.object({ currentPassword: z.string().min(1, "请输入当前密码"), newPassword: strongPasswordSchema }))
    .mutation(async ({ ctx, input }) => {
      const [user] = await getDb().select().from(users).where(eq(users.id, ctx.user.id)).limit(1);
      if (!(await verifyPassword(input.currentPassword, user.passwordHash))) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "当前密码不正确" });
      }
      await getDb().update(users).set({ passwordHash: await hashPassword(input.newPassword) }).where(eq(users.id, ctx.user.id));
      await getDb().delete(sessions).where(eq(sessions.userId, ctx.user.id));
      const sessionToken = await createSession(ctx.user.id, ctx.req, ctx.resHeaders);
      return { ok: true, sessionToken };
    }),
});

export const userRouter = createRouter({
  list: authedQuery.query(async ({ ctx }) => {
    if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "仅管理员可查看用户" });
    const rows = await getDb().select().from(users).orderBy(desc(users.createdAt));
    return rows.map(publicUser);
  }),

  setStatus: authedQuery
    .input(z.object({ userId: z.number().int().positive(), status: z.enum(["active", "disabled"]) }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
      if (input.userId === ctx.user.id) throw new TRPCError({ code: "BAD_REQUEST", message: "不能停用当前管理员账号" });
      const [target] = await getDb().select().from(users).where(eq(users.id, input.userId)).limit(1);
      if (!target) throw new TRPCError({ code: "NOT_FOUND", message: "用户不存在" });
      await getDb().update(users).set({ status: input.status }).where(eq(users.id, input.userId));
      if (input.status === "disabled") await getDb().delete(sessions).where(eq(sessions.userId, input.userId));
      await writeAuditLog({
        actorId: ctx.user.id,
        action: "user.set_status",
        targetType: "user",
        targetId: input.userId,
        detail: input.status === "disabled" ? "停用账号并清除会话" : "启用账号",
      });
      return { ok: true };
    }),

  resetPassword: authedQuery
    .input(z.object({ userId: z.number().int().positive(), newPassword: strongPasswordSchema }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
      if (input.userId === ctx.user.id) throw new TRPCError({ code: "BAD_REQUEST", message: "请通过“修改密码”更新自己的密码" });
      const [target] = await getDb().select({ id: users.id }).from(users).where(eq(users.id, input.userId)).limit(1);
      if (!target) throw new TRPCError({ code: "NOT_FOUND", message: "用户不存在" });
      await getDb().update(users).set({ passwordHash: await hashPassword(input.newPassword) }).where(eq(users.id, input.userId));
      await getDb().delete(sessions).where(eq(sessions.userId, input.userId));
      await writeAuditLog({
        actorId: ctx.user.id,
        action: "user.reset_password",
        targetType: "user",
        targetId: input.userId,
        detail: "管理员重置密码并清除会话",
      });
      return { ok: true };
    }),

  remove: authedQuery
    .input(z.object({ userId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
      if (input.userId === ctx.user.id) throw new TRPCError({ code: "BAD_REQUEST", message: "不能删除当前管理员账号" });
      const db = getDb();
      const [target] = await db.select().from(users).where(eq(users.id, input.userId)).limit(1);
      if (!target) throw new TRPCError({ code: "NOT_FOUND", message: "用户不存在" });
      if (target.role === "admin") throw new TRPCError({ code: "BAD_REQUEST", message: "管理员账号不能在此删除" });
      const [driveFileRows, submissionRows] = await Promise.all([
        db.select({ fileKey: driveFiles.fileKey }).from(driveFiles).where(eq(driveFiles.uploadedBy, input.userId)),
        db.select({ data: caseSubmissions.data }).from(caseSubmissions).where(eq(caseSubmissions.userId, input.userId)),
      ]);
      const fileKeys = [
        ...driveFileRows.map((item) => item.fileKey),
        ...submissionRows.flatMap((item) => caseResultFileKeys(item.data)),
      ];
      await db.transaction(async (tx) => {
        // driveFiles.uploadedBy is restrictive, so remove the user's files
        // before the user row. Other student-owned rows cascade.
        await tx.delete(driveFiles).where(eq(driveFiles.uploadedBy, input.userId));
        await tx.delete(users).where(eq(users.id, input.userId));
      });
      await Promise.all(fileKeys.map((fileKey) => storage.deleteFile({ fileKey }).catch(() => undefined)));
      await writeAuditLog({
        actorId: ctx.user.id,
        action: "user.delete",
        targetType: "user",
        targetId: input.userId,
        detail: `删除账号：${target.name}`,
      });
      return { ok: true };
    }),
});
