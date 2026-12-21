import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { materials } from "@db/schema";
import { getSessionUser } from "../auth/session";
import { getAccessibleClass, hasClassAccess } from "../classRouter";
import { canAccessClassSection, classSectionClosedMessage } from "../lib/classSections";
import { previewRole } from "../lib/previewRole";
import { getDb } from "../queries/connection";
import { storage } from "../lib/storage";

export const materialContentRoutes = new Hono();

materialContentRoutes.get("/:id", async (c) => {
  const user = await getSessionUser(c.req.raw);
  if (!user) return c.json({ error: "请先登录" }, 401);
  const materialId = Number(c.req.param("id"));
  if (!Number.isInteger(materialId) || materialId <= 0) return c.json({ error: "无效课件" }, 400);
  const [material] = await getDb().select().from(materials).where(eq(materials.id, materialId)).limit(1);
  if (!material) return c.json({ error: "课件不存在" }, 404);
  let trainingClass;
  try {
    trainingClass = await getAccessibleClass(material.classId, user.role, { userId: user.id });
  } catch {
    return c.json({ error: "培训班不存在或已归档" }, 404);
  }
  if (!(await hasClassAccess(user.id, material.classId, user.role))) {
    return c.json({ error: "请先验证培训班访问密码" }, 403);
  }
  const asStudent = c.req.query("asStudent") === "1";
  if (!canAccessClassSection(previewRole(user.role, asStudent), Boolean(trainingClass.materialsEnabled))) {
    return c.json({ error: classSectionClosedMessage("materials") }, 403);
  }
  const bytes = await storage.readFile({ fileKey: material.fileKey });
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  c.header("Content-Type", "application/pdf");
  c.header("Content-Length", String(bytes.byteLength));
  c.header("Cache-Control", "private, no-store");
  c.header("X-Content-Type-Options", "nosniff");
  c.header("Content-Disposition", `inline; filename*=UTF-8''${encodeURIComponent(material.fileName)}`);
  return c.body(buffer);
});
