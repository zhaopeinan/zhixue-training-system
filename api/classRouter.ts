import { randomInt } from "node:crypto";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { caseSubmissions, classAccess, classAnnouncements, driveFiles, driveFolderAccess, driveFolders, materials, materialProgress, trainingCases, trainingClasses, users } from "@db/schema";
import { normalizeDeepResearchData } from "@contracts/deepResearch";
import { normalizePptGenerationData } from "@contracts/pptGeneration";
import { normalizeVideoAnimationData } from "@contracts/videoAnimation";
import { writeAuditLog } from "./lib/audit";
import { buildActivityTrend } from "./lib/activityTrend";
import { canAccessClassSection } from "./lib/classSections";
import { previewRole } from "./lib/previewRole";
import { buildClassStats } from "./lib/classStats";
import { createRouter } from "./middleware";
import { adminQuery, authedQuery } from "./auth/procedures";
import { hashPassword, verifyPassword } from "./auth/password";
import { toUtcDate } from "./lib/dates";
import { getDb } from "./queries/connection";
import { storage } from "./lib/storage";

function classSummary(row: typeof trainingClasses.$inferSelect) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    description: row.description,
    status: row.status,
    trainingDates: normalizeTrainingDates(row.trainingDates),
    materialsEnabled: Boolean(row.materialsEnabled),
    driveEnabled: Boolean(row.driveEnabled),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

const trainingDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "培训日期格式无效");

function normalizeTrainingDates(values: string[] | null | undefined) {
  return [...new Set(values ?? [])].sort();
}

export async function hasClassAccess(userId: number, classId: number, role: "user" | "admin") {
  if (role === "admin") return true;
  const [access] = await getDb()
    .select({ id: classAccess.id })
    .from(classAccess)
    .where(and(eq(classAccess.userId, userId), eq(classAccess.classId, classId)))
    .limit(1);
  return Boolean(access);
}

export async function getAccessibleClass(classId: number, role: "user" | "admin", options?: { userId?: number }) {
  const [row] = await getDb().select().from(trainingClasses).where(eq(trainingClasses.id, classId)).limit(1);
  if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "培训班不存在或已结束" });
  if (role === "admin" || row.status === "active") return row;
  // Archived classes are closed to new students, but members who already
  // joined keep access to their materials, submissions and history.
  if (options?.userId && await hasClassAccess(options.userId, classId, role)) return row;
  throw new TRPCError({ code: "NOT_FOUND", message: "培训班不存在或已结束" });
}

const classFields = {
  name: z.string().trim().min(2, "培训班名称至少 2 个字符").max(100),
  category: z.string().trim().min(1, "请填写培训分类").max(50),
  description: z.string().trim().max(1000, "简介最多 1000 字").optional(),
  trainingDates: z.array(trainingDateSchema).min(1, "请至少选择一天培训日期").max(90, "最多选择 90 天").optional(),
  materialsEnabled: z.boolean().optional(),
  driveEnabled: z.boolean().optional(),
};

export const classRouter = createRouter({
  list: authedQuery.query(async ({ ctx }) => {
    const db = getDb();
    const allClasses = await db.select().from(trainingClasses).orderBy(desc(trainingClasses.updatedAt));
    const accessRows = await db
      .select({ classId: classAccess.classId, createdAt: classAccess.createdAt, lastSeenAt: classAccess.lastSeenAt })
      .from(classAccess)
      .where(eq(classAccess.userId, ctx.user.id));
    const unlocked = new Set(accessRows.map((item) => item.classId));
    // Active classes are open to all students. Archived classes disappear for
    // everyone except members who already joined, who keep their history.
    const visible = ctx.user.role === "admin"
      ? allClasses
      : allClasses.filter((item) => item.status === "active" || unlocked.has(item.id));
    const [materialRows, caseRows, memberRows, driveRows] = await Promise.all([
      db.select({ id: materials.id, classId: materials.classId }).from(materials),
      db.select({ id: trainingCases.id, classId: trainingCases.classId, title: trainingCases.title }).from(trainingCases).where(eq(trainingCases.status, "active")),
      db.select({ classId: classAccess.classId, userId: classAccess.userId }).from(classAccess),
      db.select({ classId: driveFolders.classId }).from(driveFiles).innerJoin(driveFolders, eq(driveFiles.folderId, driveFolders.id)),
    ]);
    const accessAt = new Map(accessRows.map((item) => [item.classId, item.lastSeenAt ?? item.createdAt]));
    const caseCountByClass = new Map<number, number>();
    for (const row of caseRows) caseCountByClass.set(row.classId, (caseCountByClass.get(row.classId) ?? 0) + 1);

    type Progress = { submitted: number; drafts: number; latestDraftId: number | null; latestDraftTitle: string | null; lastActivityAt: Date | null };
    const progressByClass = new Map<number, Progress>();
    const emptyProgress = (): Progress => ({ submitted: 0, drafts: 0, latestDraftId: null, latestDraftTitle: null, lastActivityAt: null });

    if (ctx.user.role === "admin") {
      // Admin cards show submission totals for the class, not personal progress.
      const rows = await db
        .select({
          classId: trainingCases.classId,
          status: caseSubmissions.status,
          count: sql<number>`count(*)`,
          lastActivityAt: sql<string | null>`max(${caseSubmissions.updatedAt})`,
        })
        .from(caseSubmissions)
        .innerJoin(trainingCases, eq(caseSubmissions.caseId, trainingCases.id))
        .where(eq(trainingCases.status, "active"))
        .groupBy(trainingCases.classId, caseSubmissions.status);
      for (const row of rows) {
        const current = progressByClass.get(row.classId) ?? emptyProgress();
        const count = Number(row.count);
        if (row.status === "submitted" || row.status === "reviewed") current.submitted += count;
        else current.drafts += count;
        const activity = toUtcDate(row.lastActivityAt);
        if (activity && (!current.lastActivityAt || activity > current.lastActivityAt)) current.lastActivityAt = activity;
        progressByClass.set(row.classId, current);
      }
    } else {
      const rows = await db
        .select({
          caseId: caseSubmissions.caseId,
          classId: trainingCases.classId,
          title: trainingCases.title,
          status: caseSubmissions.status,
          updatedAt: caseSubmissions.updatedAt,
        })
        .from(caseSubmissions)
        .innerJoin(trainingCases, eq(caseSubmissions.caseId, trainingCases.id))
        .where(and(eq(caseSubmissions.userId, ctx.user.id), eq(trainingCases.status, "active")));
      for (const row of rows) {
        const current = progressByClass.get(row.classId) ?? emptyProgress();
        if (row.status === "submitted" || row.status === "reviewed") {
          current.submitted += 1;
        } else {
          current.drafts += 1;
          if (!current.lastActivityAt || row.updatedAt > current.lastActivityAt) {
            current.latestDraftId = row.caseId;
            current.latestDraftTitle = row.title;
          }
        }
        if (!current.lastActivityAt || row.updatedAt > current.lastActivityAt) current.lastActivityAt = row.updatedAt;
        progressByClass.set(row.classId, current);
      }
    }

    return visible.map((row) => {
      const progress = progressByClass.get(row.id);
      const memberCount = memberRows.filter((item) => item.classId === row.id).length;
      const caseCount = caseCountByClass.get(row.id) ?? 0;
      const submittedCaseCount = progress?.submitted ?? 0;
      return {
        ...classSummary(row),
        materialCount: canAccessClassSection(ctx.user.role, Boolean(row.materialsEnabled))
          ? materialRows.filter((item) => item.classId === row.id).length
          : 0,
        driveFileCount: canAccessClassSection(ctx.user.role, Boolean(row.driveEnabled))
          ? driveRows.filter((item) => item.classId === row.id).length
          : 0,
        memberCount,
        unlocked: ctx.user.role === "admin" || unlocked.has(row.id),
        caseCount,
        submittedCaseCount,
        notSubmittedCount: Math.max(0, memberCount * caseCount - submittedCaseCount),
        completionRate: memberCount * caseCount ? Math.round(submittedCaseCount / (memberCount * caseCount) * 100) : 0,
        // Only a student has a personal "continue" target. Prefer the most
        // recently touched draft; fall back to the access time for display.
        continueCaseId: ctx.user.role === "user" ? progress?.latestDraftId ?? null : null,
        continueCaseTitle: ctx.user.role === "user" ? progress?.latestDraftTitle ?? null : null,
        lastActivityAt: progress?.lastActivityAt ?? accessAt.get(row.id) ?? null,
      };
    });
  }),

  get: authedQuery
    .input(z.object({ classId: z.number().int().positive(), asStudent: z.boolean().optional() }))
    .query(async ({ ctx, input }) => {
      const viewRole = previewRole(ctx.user.role, input.asStudent);
      const row = await getAccessibleClass(input.classId, ctx.user.role, { userId: ctx.user.id });
      const db = getDb();
      let access: { createdAt: Date; lastSeenAt: Date | null } | undefined;
      if (viewRole !== "admin") {
        [access] = await db
          .select({ createdAt: classAccess.createdAt, lastSeenAt: classAccess.lastSeenAt })
          .from(classAccess)
          .where(and(eq(classAccess.classId, input.classId), eq(classAccess.userId, ctx.user.id)))
          .limit(1);
      }
      const unlocked = ctx.user.role === "admin" || Boolean(access);
      if (!unlocked) return { ...classSummary(row), unlocked: false, newCaseIds: [], materials: [] };
      const materialsOpen = canAccessClassSection(viewRole, Boolean(row.materialsEnabled));
      const materialRows = materialsOpen
        ? await db
            .select({
              id: materials.id,
              classId: materials.classId,
              title: materials.title,
              fileName: materials.fileName,
              fileSize: materials.fileSize,
              sortOrder: materials.sortOrder,
              createdAt: materials.createdAt,
              updatedAt: materials.updatedAt,
              // Compare inside MySQL, where both values are TIMESTAMP columns. This
              // avoids mixing a JS date's timezone with the session timezone.
              isNew: sql<number>`(${classAccess.lastSeenAt} is not null and ${materials.createdAt} > ${classAccess.lastSeenAt})`,
              progressPage: materialProgress.page,
              progressTotalPages: materialProgress.totalPages,
              progressCompletedAt: materialProgress.completedAt,
              progressLastReadAt: materialProgress.updatedAt,
            })
            .from(materials)
            .leftJoin(classAccess, and(eq(classAccess.classId, materials.classId), eq(classAccess.userId, ctx.user.id)))
            .leftJoin(materialProgress, and(eq(materialProgress.materialId, materials.id), eq(materialProgress.userId, ctx.user.id)))
            .where(eq(materials.classId, input.classId))
            .orderBy(asc(materials.sortOrder), desc(materials.createdAt))
        : [];
      const newCaseRows: Array<{ id: number }> = viewRole === "admin"
        ? []
        : await db
            .select({ id: trainingCases.id })
            .from(trainingCases)
            .innerJoin(classAccess, and(eq(classAccess.classId, trainingCases.classId), eq(classAccess.userId, ctx.user.id)))
            .where(and(
              eq(trainingCases.classId, input.classId),
              eq(trainingCases.status, "active"),
              sql`${classAccess.lastSeenAt} is not null`,
              sql`${trainingCases.createdAt} > ${classAccess.lastSeenAt}`,
            ));
      if (ctx.user.role !== "admin") {
        await db.update(classAccess).set({ lastSeenAt: new Date() }).where(and(eq(classAccess.classId, input.classId), eq(classAccess.userId, ctx.user.id)));
      }
      return {
        ...classSummary(row),
        unlocked: true,
        newCaseIds: newCaseRows.map((item) => item.id),
        materials: materialRows.map(({ isNew, ...material }) => ({ ...material, isNew: Boolean(isNew) })),
      };
    }),

  stats: adminQuery
    .input(z.object({ classId: z.number().int().positive() }))
    .query(async ({ input }) => {
      const trainingClass = await getAccessibleClass(input.classId, "admin");
      const db = getDb();
      const [memberRows, caseRows, submissionRows, materialCountRow, driveFileCountRow, driveFolderCountRow] = await Promise.all([
        db.select({
          userId: users.id,
          name: users.name,
          username: users.username,
          phone: users.phone,
          userStatus: users.status,
          joinedAt: classAccess.createdAt,
          lastSeenAt: classAccess.lastSeenAt,
        }).from(classAccess)
          .innerJoin(users, eq(classAccess.userId, users.id))
          .where(eq(classAccess.classId, input.classId))
          .orderBy(desc(classAccess.lastSeenAt), desc(classAccess.createdAt), asc(users.id)),
        db.select({
          id: trainingCases.id,
          title: trainingCases.title,
          caseType: trainingCases.caseType,
          status: trainingCases.status,
          dueAt: trainingCases.dueAt,
        }).from(trainingCases)
          .where(eq(trainingCases.classId, input.classId))
          .orderBy(asc(trainingCases.sortOrder), asc(trainingCases.id)),
        db.select({
          userId: caseSubmissions.userId,
          caseId: caseSubmissions.caseId,
          status: caseSubmissions.status,
          updatedAt: caseSubmissions.updatedAt,
          submittedAt: caseSubmissions.submittedAt,
        }).from(caseSubmissions)
          .innerJoin(trainingCases, eq(caseSubmissions.caseId, trainingCases.id))
          .where(eq(trainingCases.classId, input.classId)),
        db.select({ count: sql<number>`count(*)` }).from(materials).where(eq(materials.classId, input.classId)),
        db.select({ count: sql<number>`count(*)` }).from(driveFiles)
          .innerJoin(driveFolders, eq(driveFiles.folderId, driveFolders.id))
          .where(eq(driveFolders.classId, input.classId)),
        db.select({ count: sql<number>`count(*)` }).from(driveFolders).where(eq(driveFolders.classId, input.classId)),
      ]);
      const stats = buildClassStats({
        members: memberRows,
        cases: caseRows,
        submissions: submissionRows,
        materialCount: Number(materialCountRow[0]?.count ?? 0),
        driveFileCount: Number(driveFileCountRow[0]?.count ?? 0),
        driveFolderCount: Number(driveFolderCountRow[0]?.count ?? 0),
      });
      return { class: classSummary(trainingClass), ...stats, trend: buildActivityTrend(submissionRows, { days: 14 }) };
    }),

  memberDetail: adminQuery
    .input(z.object({ classId: z.number().int().positive(), userId: z.number().int().positive() }))
    .query(async ({ input }) => {
      await getAccessibleClass(input.classId, "admin");
      const db = getDb();
      const [member] = await db.select({
        userId: users.id,
        name: users.name,
        username: users.username,
        phone: users.phone,
        userStatus: users.status,
        joinedAt: classAccess.createdAt,
        lastSeenAt: classAccess.lastSeenAt,
      }).from(classAccess)
        .innerJoin(users, eq(classAccess.userId, users.id))
        .where(and(eq(classAccess.classId, input.classId), eq(classAccess.userId, input.userId)))
        .limit(1);
      if (!member) throw new TRPCError({ code: "NOT_FOUND", message: "该学员未解锁本班" });
      const cases = await db.select({
        id: trainingCases.id,
        title: trainingCases.title,
        caseType: trainingCases.caseType,
        status: trainingCases.status,
        dueAt: trainingCases.dueAt,
      }).from(trainingCases)
        .where(eq(trainingCases.classId, input.classId))
        .orderBy(asc(trainingCases.sortOrder), asc(trainingCases.id));
      const caseIds = cases.map((item) => item.id);
      const submissions = caseIds.length
        ? await db.select({
          caseId: caseSubmissions.caseId,
          status: caseSubmissions.status,
          progress: caseSubmissions.progress,
          updatedAt: caseSubmissions.updatedAt,
          submittedAt: caseSubmissions.submittedAt,
          reviewedAt: caseSubmissions.reviewedAt,
          reviewComment: caseSubmissions.reviewComment,
        }).from(caseSubmissions).where(and(eq(caseSubmissions.userId, input.userId), inArray(caseSubmissions.caseId, caseIds)))
        : [];
      const byCase = new Map(submissions.map((item) => [item.caseId, item]));
      return {
        member,
        cases: cases.map((item) => ({ ...item, submission: byCase.get(item.id) ?? null })),
      };
    }),

  announcements: authedQuery
    .input(z.object({ classId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      await getAccessibleClass(input.classId, ctx.user.role, { userId: ctx.user.id });
      if (!(await hasClassAccess(ctx.user.id, input.classId, ctx.user.role))) {
        throw new TRPCError({ code: "FORBIDDEN", message: "请先验证培训班访问密码" });
      }
      const db = getDb();
      return db
        .select({
          id: classAnnouncements.id,
          content: classAnnouncements.content,
          createdAt: classAnnouncements.createdAt,
          authorName: users.name,
        })
        .from(classAnnouncements)
        .leftJoin(users, eq(users.id, classAnnouncements.createdBy))
        .where(eq(classAnnouncements.classId, input.classId))
        .orderBy(desc(classAnnouncements.createdAt))
        .limit(20);
    }),

  createAnnouncement: adminQuery
    .input(z.object({
      classId: z.number().int().positive(),
      content: z.string().trim().min(1, "公告内容不能为空").max(2000, "公告最多 2000 字"),
    }))
    .mutation(async ({ ctx, input }) => {
      await getAccessibleClass(input.classId, ctx.user.role);
      const [{ id }] = await getDb().insert(classAnnouncements).values({
        classId: input.classId,
        content: input.content,
        createdBy: ctx.user.id,
      }).$returningId();
      await writeAuditLog({
        actorId: ctx.user.id,
        action: "announcement.create",
        targetType: "announcement",
        targetId: id,
        detail: input.content.slice(0, 200),
      });
      return { id };
    }),

  deleteAnnouncement: adminQuery
    .input(z.object({ announcementId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const [item] = await db.select().from(classAnnouncements).where(eq(classAnnouncements.id, input.announcementId)).limit(1);
      if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "公告不存在或已删除" });
      await getAccessibleClass(item.classId, ctx.user.role);
      await db.delete(classAnnouncements).where(eq(classAnnouncements.id, item.id));
      await writeAuditLog({
        actorId: ctx.user.id,
        action: "announcement.delete",
        targetType: "announcement",
        targetId: item.id,
        detail: item.content.slice(0, 200),
      });
      return { ok: true };
    }),

  members: adminQuery
    .input(z.object({ classId: z.number().int().positive() }))
    .query(async ({ input }) => {
      await getAccessibleClass(input.classId, "admin");
      const db = getDb();
      const rows = await db
        .select({
          userId: users.id,
          name: users.name,
          username: users.username,
          phone: users.phone,
          userStatus: users.status,
          joinedAt: classAccess.createdAt,
          lastSeenAt: classAccess.lastSeenAt,
        })
        .from(classAccess)
        .innerJoin(users, eq(classAccess.userId, users.id))
        .where(eq(classAccess.classId, input.classId))
        .orderBy(desc(classAccess.lastSeenAt), desc(classAccess.createdAt), asc(users.id));
      const activity = await db
        .select({
          userId: caseSubmissions.userId,
          submissionCount: sql<number>`count(*)`,
          submittedCount: sql<number>`sum(case when ${caseSubmissions.status} in ('submitted','reviewed') then 1 else 0 end)`,
          lastActivityAt: sql<string | null>`max(${caseSubmissions.updatedAt})`,
        })
        .from(caseSubmissions)
        .innerJoin(trainingCases, eq(caseSubmissions.caseId, trainingCases.id))
        .where(eq(trainingCases.classId, input.classId))
        .groupBy(caseSubmissions.userId);
      const activityByUser = new Map(activity.map((item) => [item.userId, item]));
      return rows.map((row) => {
        const stats = activityByUser.get(row.userId);
        return {
          ...row,
          lastSeenAt: row.lastSeenAt ?? row.joinedAt,
          submissionCount: Number(stats?.submissionCount ?? 0),
          submittedCount: Number(stats?.submittedCount ?? 0),
          lastActivityAt: toUtcDate(stats?.lastActivityAt),
        };
      });
    }),

  revokeAccess: adminQuery
    .input(z.object({ classId: z.number().int().positive(), userId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      await getAccessibleClass(input.classId, "admin");
      const db = getDb();
      const [access] = await db
        .select({ id: classAccess.id })
        .from(classAccess)
        .where(and(eq(classAccess.classId, input.classId), eq(classAccess.userId, input.userId)))
        .limit(1);
      if (!access) throw new TRPCError({ code: "NOT_FOUND", message: "该学员未解锁本班或访问已被撤销" });
      const folders = await db.select({ id: driveFolders.id }).from(driveFolders).where(eq(driveFolders.classId, input.classId));
      await db.transaction(async (tx) => {
        if (folders.length) {
          await tx.delete(driveFolderAccess).where(and(inArray(driveFolderAccess.folderId, folders.map((folder) => folder.id)), eq(driveFolderAccess.userId, input.userId)));
        }
        await tx.delete(classAccess).where(and(eq(classAccess.classId, input.classId), eq(classAccess.userId, input.userId)));
      });
      await writeAuditLog({
        actorId: ctx.user.id,
        action: "class.revoke_access",
        targetType: "class",
        targetId: input.classId,
        detail: `撤销用户 #${input.userId} 的班级访问`,
      });
      return { ok: true };
    }),

  unlock: authedQuery
    .input(z.object({ classId: z.number().int().positive(), password: z.string().min(1, "请输入培训班访问密码") }))
    .mutation(async ({ ctx, input }) => {
      const row = await getAccessibleClass(input.classId, ctx.user.role);
      if (!(await verifyPassword(input.password, row.accessPasswordHash))) {
        throw new TRPCError({ code: "FORBIDDEN", message: "访问密码不正确，请向管理员确认" });
      }
      await getDb().insert(classAccess).values({ classId: input.classId, userId: ctx.user.id, lastSeenAt: new Date() }).onDuplicateKeyUpdate({
        set: { lastSeenAt: new Date() },
      });
      return { ok: true };
    }),

  create: adminQuery
    .input(z.object({ ...classFields, trainingDates: z.preprocess((value) => value ?? [], z.array(trainingDateSchema).min(1, "请至少选择一天培训日期").max(90, "最多选择 90 天")), accessPassword: z.string().min(4, "访问密码至少 4 位").max(50) }))
    .mutation(async ({ input }) => {
      const [{ id }] = await getDb().insert(trainingClasses).values({
        name: input.name,
        category: input.category,
        description: input.description ?? "",
        trainingDates: normalizeTrainingDates(input.trainingDates),
        materialsEnabled: input.materialsEnabled ?? true,
        driveEnabled: input.driveEnabled ?? true,
        accessPasswordHash: await hashPassword(input.accessPassword),
      }).$returningId();
      return { id };
    }),

  resetAccessPassword: adminQuery
    .input(z.object({ classId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const trainingClass = await getAccessibleClass(input.classId, "admin");
      const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
      let password = "";
      for (let index = 0; index < 10; index += 1) password += alphabet[randomInt(alphabet.length)];
      const db = getDb();
      await db.update(trainingClasses).set({ accessPasswordHash: await hashPassword(password) }).where(eq(trainingClasses.id, trainingClass.id));
      await db.delete(classAccess).where(eq(classAccess.classId, trainingClass.id));
      await writeAuditLog({
        actorId: ctx.user.id,
        action: "class.reset_access_password",
        targetType: "class",
        targetId: trainingClass.id,
        detail: "重置班级访问密码并撤销全部成员访问",
      });
      return { password, revoked: true };
    }),

  update: adminQuery
    .input(z.object({
      classId: z.number().int().positive(),
      ...classFields,
      status: z.enum(["active", "archived"]),
      accessPassword: z.string().min(4, "访问密码至少 4 位").max(50).optional(),
    }))
    .mutation(async ({ input }) => {
      const db = getDb();
      const [existing] = await db.select().from(trainingClasses).where(eq(trainingClasses.id, input.classId)).limit(1);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "培训班不存在" });
      await db.update(trainingClasses).set({
        name: input.name,
        category: input.category,
        description: input.description ?? "",
        status: input.status,
        ...(input.trainingDates !== undefined ? { trainingDates: normalizeTrainingDates(input.trainingDates) } : {}),
        ...(input.materialsEnabled !== undefined ? { materialsEnabled: input.materialsEnabled } : {}),
        ...(input.driveEnabled !== undefined ? { driveEnabled: input.driveEnabled } : {}),
        ...(input.accessPassword ? { accessPasswordHash: await hashPassword(input.accessPassword) } : {}),
      }).where(eq(trainingClasses.id, input.classId));
      if (input.accessPassword) await db.delete(classAccess).where(eq(classAccess.classId, input.classId));
      return { ok: true, passwordChanged: Boolean(input.accessPassword) };
    }),

  setSections: adminQuery
    .input(z.object({
      classId: z.number().int().positive(),
      materialsEnabled: z.boolean().optional(),
      driveEnabled: z.boolean().optional(),
    }).refine((value) => value.materialsEnabled !== undefined || value.driveEnabled !== undefined, "请至少调整一个栏目"))
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const [existing] = await db.select().from(trainingClasses).where(eq(trainingClasses.id, input.classId)).limit(1);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "培训班不存在" });
      const materialsEnabled = input.materialsEnabled ?? Boolean(existing.materialsEnabled);
      const driveEnabled = input.driveEnabled ?? Boolean(existing.driveEnabled);
      await db.update(trainingClasses).set({ materialsEnabled, driveEnabled }).where(eq(trainingClasses.id, input.classId));
      await writeAuditLog({
        actorId: ctx.user.id,
        action: "class.set_sections",
        targetType: "class",
        targetId: input.classId,
        detail: `培训课件：${materialsEnabled ? "开放" : "关闭"}；班级网盘：${driveEnabled ? "开放" : "关闭"}`,
      });
      return { materialsEnabled, driveEnabled };
    }),

  remove: adminQuery
    .input(z.object({ classId: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      const [existing] = await db.select({ id: trainingClasses.id }).from(trainingClasses).where(eq(trainingClasses.id, input.classId)).limit(1);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "培训班不存在" });
      const [materialFiles, sharedFiles, folders, cases] = await Promise.all([
        db.select({ fileKey: materials.fileKey }).from(materials).where(eq(materials.classId, input.classId)),
        db.select({ fileKey: driveFiles.fileKey }).from(driveFiles).where(eq(driveFiles.classId, input.classId)),
        db.select({ id: driveFolders.id }).from(driveFolders).where(eq(driveFolders.classId, input.classId)),
        db.select({ id: trainingCases.id }).from(trainingCases).where(eq(trainingCases.classId, input.classId)),
      ]);
      const caseIds = cases.map((item) => item.id);
      const researchSubmissions = caseIds.length
        ? await db.select({ data: caseSubmissions.data }).from(caseSubmissions).where(inArray(caseSubmissions.caseId, caseIds))
        : [];
      const resultFileKeys = researchSubmissions.flatMap((item) => {
        const researchFile = normalizeDeepResearchData(item.data).resultFile;
        const pptFile = normalizePptGenerationData(item.data).resultFile;
        const videoFile = normalizeVideoAnimationData(item.data).resultFile;
        return [researchFile?.fileKey, pptFile?.fileKey, videoFile?.fileKey].filter((key): key is string => Boolean(key));
      });
      const fileKeys = [...materialFiles, ...sharedFiles].map((item) => item.fileKey).concat(resultFileKeys);
      const folderIds = folders.map((item) => item.id);
      await db.transaction(async (tx) => {
        if (caseIds.length) await tx.delete(caseSubmissions).where(inArray(caseSubmissions.caseId, caseIds));
        await tx.delete(trainingCases).where(eq(trainingCases.classId, input.classId));
        if (folderIds.length) await tx.delete(driveFolderAccess).where(inArray(driveFolderAccess.folderId, folderIds));
        await tx.delete(driveFiles).where(eq(driveFiles.classId, input.classId));
        await tx.delete(driveFolders).where(eq(driveFolders.classId, input.classId));
        await tx.delete(materials).where(eq(materials.classId, input.classId));
        await tx.delete(classAccess).where(eq(classAccess.classId, input.classId));
        await tx.delete(trainingClasses).where(eq(trainingClasses.id, input.classId));
      });
      if (fileKeys.length) await storage.deleteFiles({ fileKeys });
      return { ok: true };
    }),
});
