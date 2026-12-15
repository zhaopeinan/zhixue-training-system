import { Hono } from "hono";
import { storage, StorageError, verifyLocalStorageSignature } from "../lib/storage";

export const localStorageContentRoutes = new Hono();

localStorageContentRoutes.get("/*", async (c) => {
  if (process.env.STORAGE_DRIVER !== "local") return c.json({ error: "Not Found" }, 404);
  let key: string;
  try {
    key = c.req.path
      .slice("/api/local-storage/".length)
      .split("/")
      .map((segment) => decodeURIComponent(segment))
      .join("/");
  } catch {
    return c.json({ error: "文件地址无效或已过期" }, 403);
  }
  const expires = Number(c.req.query("expires"));
  const download = c.req.query("download") === "true";
  const signature = c.req.query("signature") ?? "";
  if (!key || !verifyLocalStorageSignature({ key, expires, download, signature })) {
    return c.json({ error: "文件地址无效或已过期" }, 403);
  }
  try {
    const [bytes, meta] = await Promise.all([
      storage.readFile({ fileKey: key }),
      storage.headFile({ fileKey: key }),
    ]);
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const fileName = meta.fileName ?? key.split("/").pop() ?? "file";
    c.header("Content-Type", meta.contentType ?? "application/octet-stream");
    c.header("Content-Length", String(bytes.byteLength));
    c.header("Cache-Control", "private, max-age=600");
    c.header("X-Content-Type-Options", "nosniff");
    c.header(
      "Content-Disposition",
      `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    );
    return c.body(buffer);
  } catch (error) {
    if (error instanceof StorageError && error.code === "STORAGE_OBJECT_NOT_FOUND") {
      return c.json({ error: "文件不存在或已删除" }, 404);
    }
    throw error;
  }
});
