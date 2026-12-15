import superjson from "superjson";
import { getSessionToken } from "@/lib/session";

/**
 * tRPC's httpBatchLink offers no upload progress. For large files we post the
 * same single-procedure payload through XMLHttpRequest, which exposes
 * `upload.onprogress` and supports abort/retry. Inputs are serialized with the
 * same superjson transformer the tRPC client uses.
 */
export function mutateWithUploadProgress<T>(
  path: string,
  input: unknown,
  options?: { onProgress?: (fraction: number) => void; signal?: AbortSignal },
): Promise<T> {
  return new Promise((resolve, reject) => {
    if (options?.signal?.aborted) {
      reject(new DOMException("上传已取消", "AbortError"));
      return;
    }

    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/trpc/${path}`, true);
    xhr.withCredentials = true;
    xhr.timeout = 10 * 60_000;
    xhr.setRequestHeader("content-type", "application/json");
    const token = getSessionToken();
    if (token) xhr.setRequestHeader("authorization", `Bearer ${token}`);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) options?.onProgress?.(event.loaded / event.total);
    };

    xhr.onload = () => {
      try {
        const body = JSON.parse(xhr.responseText) as {
          result?: { data?: unknown };
          error?: { json?: { message?: string } };
        };
        if (xhr.status >= 200 && xhr.status < 300 && body.result?.data !== undefined) {
          resolve(superjson.deserialize<T>(body.result.data as never));
          return;
        }
        reject(new Error(body.error?.json?.message ?? `上传失败（${xhr.status}）`));
      } catch {
        reject(new Error(`上传响应解析失败（${xhr.status}）`));
      }
    };

    xhr.onerror = () => reject(new Error("网络连接中断，请重试"));
    xhr.ontimeout = () => reject(new Error("上传超时，请重试"));
    xhr.onabort = () => reject(new DOMException("上传已取消", "AbortError"));
    options?.signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(JSON.stringify(superjson.serialize(input)));
  });
}

export function isUploadAbort(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError";
}
