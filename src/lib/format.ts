export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function formatDate(value: Date | string) {
  return new Intl.DateTimeFormat("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(value));
}

export function formatDateTime(value: Date | string) {
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function errorMessage(error: unknown) {
  if (!(error instanceof Error)) return "操作失败，请稍后重试";
  if (/Failed query:|connect ETIMEDOUT|ECONNRESET|ECONNREFUSED/i.test(error.message)) {
    return "服务暂时不可用，请稍后重试";
  }
  return error.message;
}

export async function fileToBase64(
  file: File,
  options?: { onProgress?: (fraction: number) => void; signal?: AbortSignal },
) {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    const abort = () => {
      reader.abort();
      reject(new DOMException("读取已取消", "AbortError"));
    };
    if (options?.signal) {
      if (options.signal.aborted) {
        abort();
        return;
      }
      options.signal.addEventListener("abort", abort, { once: true });
    }
    reader.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) options?.onProgress?.(event.loaded / event.total);
    };
    reader.onload = () => {
      options?.signal?.removeEventListener("abort", abort);
      resolve(String(reader.result));
    };
    reader.onerror = () => {
      options?.signal?.removeEventListener("abort", abort);
      reject(new Error("无法读取文件，请重新选择"));
    };
    reader.onabort = () => {
      options?.signal?.removeEventListener("abort", abort);
      reject(new DOMException("读取已取消", "AbortError"));
    };
    reader.readAsDataURL(file);
  });
  return dataUrl.slice(dataUrl.indexOf(",") + 1);
}
