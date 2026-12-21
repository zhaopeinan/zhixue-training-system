import { Hono } from "hono";
import { and, asc, eq } from "drizzle-orm";
import { caseSubmissions, classAccess, trainingCases, trainingClasses, users } from "@db/schema";
import { formatCaseTitle } from "@contracts/cases";
import { getSessionUser } from "../auth/session";
import { writeAuditLog } from "../lib/audit";
import { getDb } from "../queries/connection";
import { storage } from "../lib/storage";
import { buildPackManifest, PACK_MAX_BYTES, packDownloadName, planSubmissionPack } from "../lib/submissionPack";
import { createStoreZip, type ZipStoreFile } from "../lib/zipStore";

export const caseSubmissionPackRoutes = new Hono();

caseSubmissionPackRoutes.get("/:caseId/pack", async (c) => {
  const user = await getSessionUser(c.req.raw);
  if (!user) return c.json({ error: "请先登录" }, 401);
  if (user.role !== "admin") return c.json({ error: "仅管理员可打包下载学员作品" }, 403);

  const caseId = Number(c.req.param("caseId"));
  if (!Number.isInteger(caseId) || caseId <= 0) return c.json({ error: "无效案例" }, 400);

  const [row] = await getDb()
    .select({ trainingCase: trainingCases, trainingClass: trainingClasses })
    .from(trainingCases)
    .innerJoin(trainingClasses, eq(trainingCases.classId, trainingClasses.id))
    .where(eq(trainingCases.id, caseId))
    .limit(1);
  if (!row) return c.json({ error: "案例不存在" }, 404);

  const classCases = await getDb().select({ id: trainingCases.id }).from(trainingCases).where(eq(trainingCases.classId, row.trainingCase.classId)).orderBy(asc(trainingCases.sortOrder), asc(trainingCases.id));
  const caseNumber = classCases.findIndex((item) => item.id === row.trainingCase.id) + 1;
  const caseTitle = formatCaseTitle(row.trainingCase.title, caseNumber || 1);

  const submissions = await getDb()
    .select({
      userId: users.id,
      name: users.name,
      username: users.username,
      status: caseSubmissions.status,
      data: caseSubmissions.data,
    })
    .from(classAccess)
    .innerJoin(users, eq(classAccess.userId, users.id))
    .innerJoin(caseSubmissions, and(eq(caseSubmissions.caseId, row.trainingCase.id), eq(caseSubmissions.userId, users.id)))
    .where(and(eq(classAccess.classId, row.trainingCase.classId), eq(users.role, "user")))
    .orderBy(asc(users.id));

  const plan = planSubmissionPack({
    className: row.trainingClass.name,
    caseTitle,
    caseType: row.trainingCase.caseType,
    rows: submissions,
  });
  if (!plan.submittedCount) return c.json({ error: "当前案例还没有已提交的学员作品" }, 400);

  const files: ZipStoreFile[] = [];
  const manifest: Array<{ studentName: string; username: string; zipPath: string; note: string }> = [];
  let totalBytes = 0;
  const encoder = new TextEncoder();

  for (const entry of plan.entries) {
    if (entry.kind === "json") {
      const data = encoder.encode(entry.content);
      totalBytes += data.byteLength;
      files.push({ name: entry.zipPath, data });
      manifest.push({ studentName: entry.studentName, username: entry.username, zipPath: entry.zipPath, note: "已打包表单" });
      continue;
    }
    if (entry.kind === "missing") {
      manifest.push({ studentName: entry.studentName, username: entry.username, zipPath: "", note: entry.reason });
      continue;
    }
    try {
      const data = await storage.readFile({ fileKey: entry.fileKey });
      totalBytes += data.byteLength;
      if (totalBytes > PACK_MAX_BYTES) return c.json({ error: "作品总量过大，请分批下载单个学员文件" }, 413);
      files.push({ name: entry.zipPath, data });
      manifest.push({ studentName: entry.studentName, username: entry.username, zipPath: entry.zipPath, note: "已打包" });
    } catch {
      manifest.push({ studentName: entry.studentName, username: entry.username, zipPath: "", note: `未能读取 ${entry.originalName}` });
    }
  }

  if (!files.length) return c.json({ error: "已提交记录中没有可下载的作品文件" }, 400);
  if (totalBytes > PACK_MAX_BYTES) return c.json({ error: "作品总量过大，请分批下载单个学员文件" }, 413);

  files.unshift({
    name: `${plan.folder}/清单.csv`,
    data: encoder.encode(buildPackManifest(manifest)),
  });

  const zip = createStoreZip(files);
  const fileName = packDownloadName(row.trainingClass.name, caseTitle);
  await writeAuditLog({
    actorId: user.id,
    action: "submission.pack",
    targetType: "case",
    targetId: row.trainingCase.id,
    detail: `打包下载 ${files.length - 1} 份学员作品`,
  });

  const buffer = zip.buffer.slice(zip.byteOffset, zip.byteOffset + zip.byteLength) as ArrayBuffer;
  c.header("Content-Type", "application/zip");
  c.header("Content-Length", String(zip.byteLength));
  c.header("Cache-Control", "private, no-store");
  c.header("X-Content-Type-Options", "nosniff");
  c.header("Content-Disposition", `attachment; filename="submissions.zip"; filename*=UTF-8''${encodeURIComponent(fileName)}`);
  return c.body(buffer);
});
