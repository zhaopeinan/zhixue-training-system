import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq } from "drizzle-orm";
import { materials, materialProgress } from "@db/schema";
import { createRouter } from "./middleware";
import { adminQuery, authedQuery } from "./auth/procedures";
import { getDb } from "./queries/connection";
import { storage, StorageError } from "./lib/storage";
import { log } from "./lib/logger";
import { getAccessibleClass, hasClassAccess } from "./classRouter";
import { assertClassSectionOpen } from "./lib/classSections";
import { previewRole } from "./lib/previewRole";

async function assertMaterialAccess(classId: number, user: { id: number; role: "user" | "admin" }, asStudent?: boolean) {
  const trainingClass = await getAccessibleClass(classId, user.role, { userId: user.id });
  if (!(await hasClassAccess(user.id, classId, user.role))) {
    throw new TRPCError({ code: "FORBIDDEN", message: "请先验证培训班访问密码" });
  }
  assertClassSectionOpen(previewRole(user.role, asStudent), Boolean(trainingClass.materialsEnabled), "materials");
  return trainingClass;
}

const MAX_PDF_SIZE = 30 * 1024 * 1024;

function cleanFileName(name: string) {
  // eslint-disable-next-line no-control-regex
  const base = (name.split("/").pop()?.replace(/\\/g, "_").replace(/\.\./g, "_").replace(/[\x00-\x1f]/g, "").trim() || "课程资料.pdf").slice(0, 180);
  const extension = base.match(/\.[A-Za-z0-9]{1,10}$/)?.[0] ?? "";
  let stem = extension ? base.slice(0, -extension.length) : base;
  while (stem && new TextEncoder().encode(`${stem}${extension}`).byteLength > 180) stem = stem.slice(0, -1);
  return `${stem}${extension}` || "课程资料.pdf";
}

function storageCode(error: unknown) {
  if (error instanceof StorageError) return error.code;
  const message = error instanceof Error ? error.message : String(error);
  return message.match(/STORAGE_[A-Z_]+/)?.[0] ?? "UNKNOWN";
}

function storageMessage(error: unknown) {
  switch (storageCode(error)) {
    case "STORAGE_QUOTA_EXCEEDED": return "存储空间不足，请清理旧文件后重试";
    case "STORAGE_FILE_TOO_LARGE": return "PDF 文件超过大小限制";
    case "STORAGE_REVIEW_REJECTED": return "文件未通过内容安全审核，请更换文件";
    case "STORAGE_NOT_PROVISIONED": return "文件存储尚未开通，请发布或重新打开网站后重试";
    case "STORAGE_RATE_LIMITED": return "操作过于频繁，请稍后重试";
    case "STORAGE_INVALID_INPUT": return "文件参数未通过校验，请缩短文件名或更换 PDF 后重试";
    case "STORAGE_FORBIDDEN": return "文件存储访问受限，请联系管理员检查存储权限";
    case "STORAGE_RESOURCE_FROZEN": return "文件存储已冻结，请联系管理员处理后再试";
    case "STORAGE_OBJECT_NOT_FOUND": return "文件不存在或已被删除";
    case "STORAGE_UPSTREAM_ERROR": return "存储服务暂时不可用，请稍后重试";
    default: return "文件处理失败，请稍后重试";
  }
}

async function uploadWithRetry(input: Parameters<typeof storage.uploadFile>[0]) {
  try {
    return await storage.uploadFile(input);
  } catch (error) {
    if (!(error instanceof StorageError) || !error.retryable) throw error;
    await new Promise((resolve) => setTimeout(resolve, 600));
    return storage.uploadFile(input);
  }
}

function logStorageError(operation: string, error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  log.error("对象存储操作失败", {
    operation,
    code: storageCode(error),
    message: message.replace(/https?:\/\/\S+/g, "[地址已省略]").slice(0, 500),
  });
}

export const materialRouter = createRouter({
  upload: adminQuery
    .input(z.object({
      classId: z.number().int().positive(),
      title: z.string().trim().min(1, "请填写课件标题").max(120),
      fileName: z.string().min(1).max(255).regex(/\.pdf$/i, "仅支持 PDF 文件"),
      contentBase64: z.string().min(1).max(42_000_000, "PDF 文件不能超过 30MB"),
    }))
    .mutation(async ({ ctx, input }) => {
      await getAccessibleClass(input.classId, ctx.user.role);
      const bytes = Buffer.from(input.contentBase64, "base64");
      if (!bytes.length || bytes.length > MAX_PDF_SIZE) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "PDF 文件不能为空，且不能超过 30MB" });
      }
      if (bytes.subarray(0, 5).toString("ascii") !== "%PDF-") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "文件内容不是有效的 PDF" });
      }
      let uploadedKey: string | null = null;
      try {
        const saved = await uploadWithRetry({
          fileContent: new Uint8Array(bytes),
          fileName: `classes/${input.classId}/${cleanFileName(input.fileName)}`,
          contentType: "application/pdf",
        });
        uploadedKey = saved.key;
        const [{ id }] = await getDb().insert(materials).values({
          classId: input.classId,
          title: input.title,
          fileKey: saved.key,
          fileName: cleanFileName(input.fileName),
          fileSize: bytes.length,
          uploadedBy: ctx.user.id,
        }).$returningId();
        return { id, size: bytes.length };
      } catch (error) {
        if (uploadedKey) await storage.deleteFile({ fileKey: uploadedKey }).catch(() => undefined);
        if (error instanceof TRPCError) throw error;
        logStorageError("materials.upload", error);
        throw new TRPCError({ code: "BAD_REQUEST", message: storageMessage(error) });
      }
    }),

  reorder: adminQuery
    .input(z.object({
      classId: z.number().int().positive(),
      materialIds: z.array(z.number().int().positive()).min(1).max(200).refine((ids) => new Set(ids).size === ids.length, "课件顺序中存在重复项"),
    }))
    .mutation(async ({ ctx, input }) => {
      await getAccessibleClass(input.classId, ctx.user.role);
      const db = getDb();
      const existing = await db.select({ id: materials.id }).from(materials).where(eq(materials.classId, input.classId));
      const existingIds = new Set(existing.map((item) => item.id));
      if (existing.length !== input.materialIds.length || input.materialIds.some((id) => !existingIds.has(id))) {
        throw new TRPCError({ code: "CONFLICT", message: "课件列表已变化，请刷新后重新排序" });
      }
      await db.transaction(async (tx) => {
        for (const [index, materialId] of input.materialIds.entries()) {
          await tx.update(materials).set({ sortOrder: index + 1 }).where(and(eq(materials.id, materialId), eq(materials.classId, input.classId)));
        }
      });
      return { ok: true };
    }),

  rename: adminQuery
    .input(z.object({ materialId: z.number().int().positive(), title: z.string().trim().min(1).max(120) }))
    .mutation(async ({ input }) => {
      const result = await getDb().update(materials).set({ title: input.title }).where(eq(materials.id, input.materialId));
      if (result[0].affectedRows === 0) throw new TRPCError({ code: "NOT_FOUND", message: "课件不存在" });
      return { ok: true };
    }),

  remove: adminQuery
    .input(z.object({ materialId: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      const [material] = await db.select().from(materials).where(eq(materials.id, input.materialId)).limit(1);
      if (!material) throw new TRPCError({ code: "NOT_FOUND", message: "课件不存在" });
      await db.delete(materials).where(eq(materials.id, input.materialId));
      try {
        await storage.deleteFile({ fileKey: material.fileKey });
      } catch (error) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: storageMessage(error) });
      }
      return { ok: true };
    }),

  url: authedQuery
    .input(z.object({ materialId: z.number().int().positive(), download: z.boolean().default(false), asStudent: z.boolean().optional() }))
    .query(async ({ ctx, input }) => {
      const [material] = await getDb().select().from(materials).where(eq(materials.id, input.materialId)).limit(1);
      if (!material) throw new TRPCError({ code: "NOT_FOUND", message: "课件不存在" });
      await assertMaterialAccess(material.classId, ctx.user, input.asStudent);
      if (!input.download) {
        const preview = input.asStudent && ctx.user.role === "admin" ? "?asStudent=1" : "";
        return { url: `/api/material-content/${material.id}${preview}`, fileName: material.fileName };
      }
      try {
        const result = await storage.getPresignedUrl({ key: material.fileKey, download: true });
        return { url: result.url, fileName: material.fileName };
      } catch (error) {
        throw new TRPCError({ code: "BAD_REQUEST", message: storageMessage(error) });
      }
    }),

  progress: authedQuery
    .input(z.object({ materialId: z.number().int().positive(), asStudent: z.boolean().optional() }))
    .query(async ({ ctx, input }) => {
      const [material] = await getDb().select().from(materials).where(eq(materials.id, input.materialId)).limit(1);
      if (!material) throw new TRPCError({ code: "NOT_FOUND", message: "课件不存在" });
      await assertMaterialAccess(material.classId, ctx.user, input.asStudent);
      const [row] = await getDb().select().from(materialProgress).where(and(
        eq(materialProgress.userId, ctx.user.id),
        eq(materialProgress.materialId, input.materialId),
      )).limit(1);
      return row ? { page: row.page, totalPages: row.totalPages, completedAt: row.completedAt, updatedAt: row.updatedAt } : null;
    }),

  saveProgress: authedQuery
    .input(z.object({
      materialId: z.number().int().positive(),
      page: z.number().int().min(1),
      totalPages: z.number().int().min(1).max(10000),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const [material] = await db.select().from(materials).where(eq(materials.id, input.materialId)).limit(1);
      if (!material) throw new TRPCError({ code: "NOT_FOUND", message: "课件不存在" });
      await assertMaterialAccess(material.classId, ctx.user);
      const page = Math.min(input.page, input.totalPages);
      const [existing] = await db.select({ completedAt: materialProgress.completedAt }).from(materialProgress).where(and(
        eq(materialProgress.userId, ctx.user.id),
        eq(materialProgress.materialId, input.materialId),
      )).limit(1);
      const completedAt = page >= input.totalPages ? new Date() : existing?.completedAt ?? null;
      const now = new Date();
      await db.insert(materialProgress).values({
        userId: ctx.user.id,
        materialId: input.materialId,
        page,
        totalPages: input.totalPages,
        completedAt,
        updatedAt: now,
      }).onDuplicateKeyUpdate({
        set: { page, totalPages: input.totalPages, completedAt, updatedAt: now },
      });
      return { ok: true, page, totalPages: input.totalPages, completedAt };
    }),

  listForAdmin: adminQuery
    .input(z.object({ classId: z.number().int().positive() }))
    .query(async ({ input }) => {
      return getDb().select({
        id: materials.id,
        classId: materials.classId,
        title: materials.title,
        fileName: materials.fileName,
        fileSize: materials.fileSize,
        createdAt: materials.createdAt,
      }).from(materials).where(eq(materials.classId, input.classId)).orderBy(asc(materials.sortOrder), desc(materials.createdAt));
    }),
});
