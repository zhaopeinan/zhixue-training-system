import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { driveFiles, driveFolderAccess, driveFolders, users, type DriveFolder, type User } from "@db/schema";
import { createRouter } from "./middleware";
import { adminQuery, authedQuery } from "./auth/procedures";
import { getAccessibleClass, hasClassAccess } from "./classRouter";
import { assertClassSectionOpen } from "./lib/classSections";
import { isStudentPreview, previewRole } from "./lib/previewRole";
import { getDb } from "./queries/connection";
import { storage, StorageError } from "./lib/storage";
import { log } from "./lib/logger";

const MAX_DRIVE_FILE_SIZE = 30 * 1024 * 1024;

function cleanFileName(name: string) {
  // eslint-disable-next-line no-control-regex
  const base = (name.split(/[\\/]/).pop()?.replace(/\.\./g, "_").replace(/[\x00-\x1f]/g, "").trim() || "未命名文件").slice(0, 180);
  const extension = base.match(/\.[A-Za-z0-9]{1,10}$/)?.[0] ?? "";
  let stem = extension ? base.slice(0, -extension.length) : base;
  while (stem && new TextEncoder().encode(`${stem}${extension}`).byteLength > 180) stem = stem.slice(0, -1);
  return `${stem}${extension}` || "未命名文件";
}

function storageCode(error: unknown) {
  if (error instanceof StorageError) return error.code;
  const message = error instanceof Error ? error.message : String(error);
  return message.match(/STORAGE_[A-Z_]+/)?.[0] ?? "UNKNOWN";
}

function storageMessage(error: unknown) {
  switch (storageCode(error)) {
    case "STORAGE_QUOTA_EXCEEDED": return "存储空间不足，请清理旧文件后重试";
    case "STORAGE_FILE_TOO_LARGE": return "文件超过大小限制";
    case "STORAGE_REVIEW_REJECTED": return "文件未通过内容安全审核，请更换文件";
    case "STORAGE_NOT_PROVISIONED": return "文件存储尚未开通，请发布或重新打开网站后重试";
    case "STORAGE_RATE_LIMITED": return "操作过于频繁，请稍后重试";
    case "STORAGE_INVALID_INPUT": return "文件参数未通过校验，请缩短文件名或更换文件后重试";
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

async function assertClassMember(classId: number, user: User, asStudent?: boolean) {
  const trainingClass = await getAccessibleClass(classId, user.role, { userId: user.id });
  if (!(await hasClassAccess(user.id, classId, user.role))) {
    throw new TRPCError({ code: "FORBIDDEN", message: "请先验证培训班访问密码" });
  }
  assertClassSectionOpen(previewRole(user.role, asStudent), Boolean(trainingClass.driveEnabled), "drive");
}

async function getFolderForUser(folderId: number, user: User, asStudent?: boolean) {
  const [folder] = await getDb().select().from(driveFolders).where(eq(driveFolders.id, folderId)).limit(1);
  if (!folder) throw new TRPCError({ code: "NOT_FOUND", message: "文件夹不存在或已删除" });
  await assertClassMember(folder.classId, user, asStudent);
  if (previewRole(user.role, asStudent) !== "admin" && folder.accessMode === "selected") {
    const [access] = await getDb()
      .select({ id: driveFolderAccess.id })
      .from(driveFolderAccess)
      .where(and(eq(driveFolderAccess.folderId, folderId), eq(driveFolderAccess.userId, user.id)))
      .limit(1);
    if (!access) throw new TRPCError({ code: "FORBIDDEN", message: "该文件夹尚未向你开放" });
  }
  return folder;
}

async function getFileForUser(fileId: number, user: User, asStudent?: boolean) {
  const [file] = await getDb().select().from(driveFiles).where(eq(driveFiles.id, fileId)).limit(1);
  if (!file) throw new TRPCError({ code: "NOT_FOUND", message: "文件不存在或已删除" });
  await getFolderForUser(file.folderId, user, asStudent);
  return file;
}

async function validateSelectedUsers(accessMode: "all" | "selected", rawUserIds: number[]) {
  const userIds = [...new Set(rawUserIds)];
  if (accessMode === "all") return [];
  if (!userIds.length) throw new TRPCError({ code: "BAD_REQUEST", message: "指定学员开放时，请至少选择一名学员" });
  const rows = await getDb()
    .select({ id: users.id })
    .from(users)
    .where(and(inArray(users.id, userIds), eq(users.role, "user"), eq(users.status, "active")));
  if (rows.length !== userIds.length) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "所选名单包含不存在、已停用或非学员账号" });
  }
  return userIds;
}

const folderFields = {
  name: z.string().trim().min(1, "请填写文件夹名称").max(80, "文件夹名称最多 80 字"),
  accessMode: z.enum(["all", "selected"]),
  userIds: z.array(z.number().int().positive()).max(1000),
};

export const driveRouter = createRouter({
  folders: authedQuery
    .input(z.object({ classId: z.number().int().positive(), asStudent: z.boolean().optional() }))
    .query(async ({ ctx, input }) => {
      const viewRole = previewRole(ctx.user.role, input.asStudent);
      await assertClassMember(input.classId, ctx.user, input.asStudent);
      const db = getDb();
      const rows = await db.select().from(driveFolders).where(eq(driveFolders.classId, input.classId)).orderBy(asc(driveFolders.createdAt));
      if (!rows.length) return [];
      const folderIds = rows.map((item) => item.id);
      const [accessRows, fileRows] = await Promise.all([
        viewRole === "admin"
          ? db.select({ folderId: driveFolderAccess.folderId, userId: driveFolderAccess.userId }).from(driveFolderAccess).where(inArray(driveFolderAccess.folderId, folderIds))
          : db.select({ folderId: driveFolderAccess.folderId, userId: driveFolderAccess.userId }).from(driveFolderAccess).where(and(inArray(driveFolderAccess.folderId, folderIds), eq(driveFolderAccess.userId, ctx.user.id))),
        db.select({ folderId: driveFiles.folderId }).from(driveFiles).where(inArray(driveFiles.folderId, folderIds)),
      ]);
      const granted = new Set(accessRows.map((item) => item.folderId));
      return rows
        .filter((item) => viewRole === "admin" || item.accessMode === "all" || granted.has(item.id))
        .map((item) => ({
          id: item.id,
          classId: item.classId,
          name: item.name,
          accessMode: item.accessMode,
          fileCount: fileRows.filter((file) => file.folderId === item.id).length,
          allowedUserIds: viewRole === "admin" ? accessRows.filter((access) => access.folderId === item.id).map((access) => access.userId) : [],
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
        }));
    }),

  createFolder: adminQuery
    .input(z.object({ classId: z.number().int().positive(), ...folderFields }))
    .mutation(async ({ ctx, input }) => {
      await getAccessibleClass(input.classId, ctx.user.role);
      const userIds = await validateSelectedUsers(input.accessMode, input.userIds);
      const db = getDb();
      const [duplicate] = await db.select({ id: driveFolders.id }).from(driveFolders).where(and(eq(driveFolders.classId, input.classId), eq(driveFolders.name, input.name))).limit(1);
      if (duplicate) throw new TRPCError({ code: "CONFLICT", message: "当前网盘中已有同名文件夹" });
      const [{ id }] = await db.insert(driveFolders).values({ classId: input.classId, name: input.name, accessMode: input.accessMode, createdBy: ctx.user.id }).$returningId();
      if (userIds.length) await db.insert(driveFolderAccess).values(userIds.map((userId) => ({ folderId: id, userId })));
      return { id };
    }),

  updateFolder: adminQuery
    .input(z.object({ folderId: z.number().int().positive(), ...folderFields }))
    .mutation(async ({ input }) => {
      const db = getDb();
      const [folder] = await db.select().from(driveFolders).where(eq(driveFolders.id, input.folderId)).limit(1);
      if (!folder) throw new TRPCError({ code: "NOT_FOUND", message: "文件夹不存在或已删除" });
      const userIds = await validateSelectedUsers(input.accessMode, input.userIds);
      const [duplicate] = await db.select({ id: driveFolders.id }).from(driveFolders).where(and(eq(driveFolders.classId, folder.classId), eq(driveFolders.name, input.name))).limit(1);
      if (duplicate && duplicate.id !== input.folderId) throw new TRPCError({ code: "CONFLICT", message: "当前网盘中已有同名文件夹" });
      await db.transaction(async (tx) => {
        await tx.update(driveFolders).set({ name: input.name, accessMode: input.accessMode }).where(eq(driveFolders.id, input.folderId));
        await tx.delete(driveFolderAccess).where(eq(driveFolderAccess.folderId, input.folderId));
        if (userIds.length) await tx.insert(driveFolderAccess).values(userIds.map((userId) => ({ folderId: input.folderId, userId })));
      });
      return { ok: true };
    }),

  removeFolder: adminQuery
    .input(z.object({ folderId: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      const [folder] = await db.select().from(driveFolders).where(eq(driveFolders.id, input.folderId)).limit(1);
      if (!folder) throw new TRPCError({ code: "NOT_FOUND", message: "文件夹不存在或已删除" });
      const files = await db.select({ fileKey: driveFiles.fileKey }).from(driveFiles).where(eq(driveFiles.folderId, input.folderId));
      await db.transaction(async (tx) => {
        await tx.delete(driveFolderAccess).where(eq(driveFolderAccess.folderId, input.folderId));
        await tx.delete(driveFiles).where(eq(driveFiles.folderId, input.folderId));
        await tx.delete(driveFolders).where(eq(driveFolders.id, input.folderId));
      });
      if (files.length) {
        try {
          await storage.deleteFiles({ fileKeys: files.map((item) => item.fileKey) });
        } catch (error) {
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: storageMessage(error) });
        }
      }
      return { ok: true };
    }),

  files: authedQuery
    .input(z.object({ folderId: z.number().int().positive(), asStudent: z.boolean().optional() }))
    .query(async ({ ctx, input }) => {
      const viewRole = previewRole(ctx.user.role, input.asStudent);
      await getFolderForUser(input.folderId, ctx.user, input.asStudent);
      const rows = await getDb()
        .select({
          id: driveFiles.id,
          fileName: driveFiles.fileName,
          fileSize: driveFiles.fileSize,
          uploadedBy: driveFiles.uploadedBy,
          uploaderName: users.name,
          createdAt: driveFiles.createdAt,
        })
        .from(driveFiles)
        .innerJoin(users, eq(driveFiles.uploadedBy, users.id))
        .where(eq(driveFiles.folderId, input.folderId))
        .orderBy(desc(driveFiles.createdAt));
      const previewing = isStudentPreview(ctx.user.role, input.asStudent);
      return rows.map((file) => ({
        ...file,
        isOwner: !previewing && file.uploadedBy === ctx.user.id,
        canDownload: !previewing && (viewRole === "admin" || file.uploadedBy === ctx.user.id),
        canDelete: !previewing && (viewRole === "admin" || file.uploadedBy === ctx.user.id),
      }));
    }),

  upload: authedQuery
    .input(z.object({
      folderId: z.number().int().positive(),
      fileName: z.string().min(1).max(255),
      contentType: z.string().max(150).optional(),
      contentBase64: z.string().min(1).max(42_000_000, "文件不能超过 30MB"),
    }))
    .mutation(async ({ ctx, input }) => {
      const folder: DriveFolder = await getFolderForUser(input.folderId, ctx.user);
      const bytes = Buffer.from(input.contentBase64, "base64");
      if (!bytes.length || bytes.length > MAX_DRIVE_FILE_SIZE) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "文件不能为空，且不能超过 30MB" });
      }
      const fileName = cleanFileName(input.fileName);
      let uploadedKey: string | null = null;
      try {
        const saved = await uploadWithRetry({
          fileContent: new Uint8Array(bytes),
          fileName: `classes/${folder.classId}/drive/${folder.id}/${fileName}`,
          contentType: input.contentType || undefined,
        });
        uploadedKey = saved.key;
        const [{ id }] = await getDb().insert(driveFiles).values({
          classId: folder.classId,
          folderId: folder.id,
          uploadedBy: ctx.user.id,
          fileKey: saved.key,
          fileName,
          fileSize: bytes.length,
          mimeType: saved.contentType,
        }).$returningId();
        return { id, size: bytes.length };
      } catch (error) {
        if (uploadedKey) await storage.deleteFile({ fileKey: uploadedKey }).catch(() => undefined);
        if (error instanceof TRPCError) throw error;
        logStorageError("drive.upload", error);
        throw new TRPCError({ code: "BAD_REQUEST", message: storageMessage(error) });
      }
    }),

  downloadUrl: authedQuery
    .input(z.object({ fileId: z.number().int().positive(), asStudent: z.boolean().optional() }))
    .query(async ({ ctx, input }) => {
      const file = await getFileForUser(input.fileId, ctx.user, input.asStudent);
      if (isStudentPreview(ctx.user.role, input.asStudent)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "预览模式仅查看网盘列表，不能下载文件" });
      }
      if (previewRole(ctx.user.role, input.asStudent) !== "admin" && file.uploadedBy !== ctx.user.id) {
        throw new TRPCError({ code: "FORBIDDEN", message: "其他同学上传的文件仅可查看列表，不能查看详情或下载" });
      }
      try {
        const result = await storage.getPresignedUrl({ key: file.fileKey, download: true });
        return { url: result.url, fileName: file.fileName };
      } catch (error) {
        throw new TRPCError({ code: "BAD_REQUEST", message: storageMessage(error) });
      }
    }),

  removeFile: authedQuery
    .input(z.object({ fileId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const file = await getFileForUser(input.fileId, ctx.user);
      if (ctx.user.role !== "admin" && file.uploadedBy !== ctx.user.id) {
        throw new TRPCError({ code: "FORBIDDEN", message: "不能删除其他学员上传的文件" });
      }
      await getDb().delete(driveFiles).where(eq(driveFiles.id, file.id));
      try {
        await storage.deleteFile({ fileKey: file.fileKey });
      } catch (error) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: storageMessage(error) });
      }
      return { ok: true };
    }),
});
