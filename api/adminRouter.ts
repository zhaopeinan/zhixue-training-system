import { asc, desc, eq, gt, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { stripCaseNumber } from "@contracts/cases";
import { auditLogs, caseSubmissions, caseTemplates, classAccess, driveFiles, driveFolders, materials, sessions, trainingCases, trainingClasses, users } from "@db/schema";
import fs from "node:fs";
import os from "node:os";
import { createRouter } from "./middleware";
import { adminQuery } from "./auth/procedures";
import { getDb } from "./queries/connection";
import { storage } from "./lib/storage";
import { env } from "./lib/env";

export const adminRouter = createRouter({
  auditLogs: adminQuery.query(async () => {
    return getDb()
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        targetType: auditLogs.targetType,
        targetId: auditLogs.targetId,
        detail: auditLogs.detail,
        createdAt: auditLogs.createdAt,
        actorName: users.name,
        actorUsername: users.username,
      })
      .from(auditLogs)
      .leftJoin(users, eq(users.id, auditLogs.actorId))
      .orderBy(desc(auditLogs.createdAt))
      .limit(100);
  }),

  overview: adminQuery.query(async () => {
    const db = getDb();
    const [classRows, caseRows, userRows, submissionRows, materialRows, driveRows, classAccessRows, activeSessionRows, recentSubmissions] = await Promise.all([
      db.select({ id: trainingClasses.id, name: trainingClasses.name, status: trainingClasses.status }).from(trainingClasses).orderBy(desc(trainingClasses.updatedAt)),
      db.select({ id: trainingCases.id, classId: trainingCases.classId, caseType: trainingCases.caseType, status: trainingCases.status, dueAt: trainingCases.dueAt }).from(trainingCases),
      db.select({ id: users.id, status: users.status }).from(users),
      db.select({ id: caseSubmissions.id, caseId: caseSubmissions.caseId, userId: caseSubmissions.userId, status: caseSubmissions.status, updatedAt: caseSubmissions.updatedAt }).from(caseSubmissions),
      db.select({ id: materials.id, classId: materials.classId }).from(materials),
      db.select({ id: driveFiles.id, classId: driveFolders.classId }).from(driveFiles).innerJoin(driveFolders, eq(driveFiles.folderId, driveFolders.id)),
      db.select({ classId: classAccess.classId, userId: classAccess.userId }).from(classAccess),
      db.select({ id: sessions.id }).from(sessions).where(gt(sessions.expiresAt, new Date())),
      db.select({
        submissionId: caseSubmissions.id,
        submittedAt: caseSubmissions.submittedAt,
        userName: users.name,
        caseTitle: trainingCases.title,
        caseType: trainingCases.caseType,
        className: trainingClasses.name,
        classId: trainingClasses.id,
        caseId: trainingCases.id,
      }).from(caseSubmissions)
        .innerJoin(users, eq(caseSubmissions.userId, users.id))
        .innerJoin(trainingCases, eq(caseSubmissions.caseId, trainingCases.id))
        .innerJoin(trainingClasses, eq(trainingCases.classId, trainingClasses.id))
        .where(inArray(caseSubmissions.status, ["submitted", "reviewed"]))
        .orderBy(desc(caseSubmissions.submittedAt))
        .limit(8),
    ]);
    const submittedRows = submissionRows.filter((item) => item.status === "submitted" || item.status === "reviewed");
    return {
      stats: {
        classCount: classRows.length,
        activeClassCount: classRows.filter((item) => item.status === "active").length,
        userCount: userRows.filter((item) => item.status !== "disabled").length,
        disabledUserCount: userRows.filter((item) => item.status === "disabled").length,
        caseCount: caseRows.length,
        activeCaseCount: caseRows.filter((item) => item.status === "active").length,
        submissionCount: submissionRows.length,
        submittedCount: submittedRows.length,
        materialCount: materialRows.length + driveRows.length,
        activeSessionCount: activeSessionRows.length,
      },
      caseTypes: {
        title_evaluation: caseRows.filter((item) => item.caseType === "title_evaluation").length,
        deep_research: caseRows.filter((item) => item.caseType === "deep_research").length,
        ppt_generation: caseRows.filter((item) => item.caseType === "ppt_generation").length,
        video_animation: caseRows.filter((item) => item.caseType === "video_animation").length,
        meeting_minutes: caseRows.filter((item) => item.caseType === "meeting_minutes").length,
        official_document: caseRows.filter((item) => item.caseType === "official_document").length,
        onboarding_plan: caseRows.filter((item) => item.caseType === "onboarding_plan").length,
        recruitment_poster: caseRows.filter((item) => item.caseType === "recruitment_poster").length,
        resume_screening: caseRows.filter((item) => item.caseType === "resume_screening").length,
        portfolio_website: caseRows.filter((item) => item.caseType === "portfolio_website").length,
        visual_explainer: caseRows.filter((item) => item.caseType === "visual_explainer").length,
        custom_skill_expert: caseRows.filter((item) => item.caseType === "custom_skill_expert").length,
      },
      classes: classRows.map((item) => {
        const cases = caseRows.filter((entry) => entry.classId === item.id);
        const activeCases = cases.filter((entry) => entry.status === "active");
        const activeCaseIds = new Set(activeCases.map((entry) => entry.id));
        const submissions = submissionRows.filter((entry) => activeCaseIds.has(entry.caseId));
        const memberIds = new Set(classAccessRows.filter((entry) => entry.classId === item.id).map((entry) => entry.userId));
        const materialCount = materialRows.filter((entry) => entry.classId === item.id).length;
        const driveFileCount = driveRows.filter((entry) => entry.classId === item.id).length;
        const submittedCount = submissions.filter((entry) => entry.status === "submitted" || entry.status === "reviewed").length;
        const memberCaseSlots = activeCases.length * memberIds.size;
        const now = new Date();
        const lastActivityAt = submissions.reduce<Date | null>((latest, entry) => !latest || entry.updatedAt > latest ? entry.updatedAt : latest, null);
        return {
          ...item,
          memberCount: memberIds.size,
          startedMemberCount: new Set(submissions.map((entry) => entry.userId)).size,
          caseCount: cases.length,
          activeCaseCount: activeCases.length,
          materialCount,
          driveFileCount,
          submissionCount: submissions.length,
          submittedCount,
          pendingReviewCount: submissions.filter((entry) => entry.status === "submitted").length,
          reviewedCount: submissions.filter((entry) => entry.status === "reviewed").length,
          returnedCount: submissions.filter((entry) => entry.status === "returned").length,
          draftCount: submissions.filter((entry) => entry.status === "draft").length,
          completionRate: memberCaseSlots ? Math.round(submittedCount / memberCaseSlots * 100) : 0,
          overdueCaseCount: activeCases.filter((entry) => entry.dueAt && entry.dueAt.getTime() < now.getTime()).length,
          lastActivityAt,
        };
      }),
      recentSubmissions,
    };
  }),

  templates: adminQuery.query(async () => {
    return getDb().select().from(caseTemplates).orderBy(asc(caseTemplates.id));
  }),

  updateTemplate: adminQuery.input(z.object({
    templateId: z.number().int().positive(),
    title: z.string().trim().transform(stripCaseNumber).pipe(z.string().min(2, "案例名称至少 2 个字").max(100)),
    description: z.string().trim().max(1000).optional(),
    workbuddyDownloadUrl: z.string().trim().url("请输入完整的下载链接").max(2048).refine((value) => ["http:", "https:"].includes(new URL(value).protocol), "下载链接仅支持 http 或 https").optional(),
  })).mutation(async ({ input }) => {
    const db = getDb();
    const [existing] = await db.select().from(caseTemplates).where(eq(caseTemplates.id, input.templateId)).limit(1);
    if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "通用案例不存在" });
    const values = {
      title: input.title,
      description: input.description ?? "",
      workbuddyDownloadUrl: input.workbuddyDownloadUrl ?? existing.workbuddyDownloadUrl,
    };
    await db.update(caseTemplates).set(values).where(eq(caseTemplates.id, input.templateId));
    return { ...existing, ...values };
  }),

  health: adminQuery.query(async () => {
    const startedAt = Date.now();
    let database: { status: "healthy" | "error"; latencyMs: number; version?: string; message?: string } = { status: "healthy", latencyMs: 0 };
    try {
      const dbStartedAt = Date.now();
      const [row] = await getDb().select({ version: sql<string>`VERSION()` }).from(users).limit(1);
      database = { status: "healthy", latencyMs: Date.now() - dbStartedAt, version: row?.version };
    } catch (error) {
      database = { status: "error", latencyMs: Date.now() - startedAt, message: error instanceof Error ? error.message : "数据库连接失败" };
    }
    let fileStorage: { status: "healthy" | "error"; latencyMs: number; driver: string; message?: string } = {
      status: "healthy",
      latencyMs: 0,
      driver: process.env.STORAGE_DRIVER === "local" ? "本地文件存储" : "对象存储",
    };
    try {
      const storageStartedAt = Date.now();
      await storage.listFiles({ maxKeys: 1 });
      fileStorage.latencyMs = Date.now() - storageStartedAt;
    } catch (error) {
      fileStorage = { ...fileStorage, status: "error", latencyMs: Date.now() - startedAt, message: error instanceof Error ? error.message : "文件存储连接失败" };
    }
    const memory = process.memoryUsage();
    const totalMemoryBytes = os.totalmem();
    const freeMemoryBytes = os.freemem();
    const usedMemoryBytes = totalMemoryBytes - freeMemoryBytes;
    let disk: {
      status: "healthy" | "error";
      totalBytes?: number;
      usedBytes?: number;
      availableBytes?: number;
      usagePercent?: number;
      message?: string;
    } = { status: "healthy" };
    try {
      const stats = await fs.promises.statfs(process.env.LOCAL_STORAGE_DIR ?? process.cwd());
      const totalBytes = Number(stats.blocks) * Number(stats.bsize);
      const availableBytes = Number(stats.bavail) * Number(stats.bsize);
      const usedBytes = (Number(stats.blocks) - Number(stats.bfree)) * Number(stats.bsize);
      disk = {
        status: "healthy",
        totalBytes,
        usedBytes,
        availableBytes,
        usagePercent: totalBytes ? usedBytes / totalBytes * 100 : 0,
      };
    } catch (error) {
      disk = { status: "error", message: error instanceof Error ? error.message : "无法读取服务器磁盘状态" };
    }
    return {
      status: database.status === "healthy" && fileStorage.status === "healthy" && disk.status === "healthy" ? "healthy" : "degraded",
      checkedAt: new Date().toISOString(),
      server: {
        memoryTotalBytes: totalMemoryBytes,
        memoryUsedBytes: usedMemoryBytes,
        memoryFreeBytes: freeMemoryBytes,
        memoryUsagePercent: totalMemoryBytes ? usedMemoryBytes / totalMemoryBytes * 100 : 0,
      },
      disk,
      application: {
        status: "healthy",
        uptimeSeconds: Math.floor(process.uptime()),
        nodeVersion: process.version,
        platform: process.platform,
        environment: env.isProduction ? "生产环境" : "开发环境",
        memoryRssBytes: memory.rss,
        heapUsedBytes: memory.heapUsed,
        heapTotalBytes: memory.heapTotal,
      },
      database,
      storage: fileStorage,
    };
  }),
});
