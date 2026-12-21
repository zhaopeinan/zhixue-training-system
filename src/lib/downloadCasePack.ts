import { getSessionToken } from "@/lib/session";

export function fileNameFromDisposition(disposition: string | null) {
  if (!disposition) return "学员作品.zip";
  const utf = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
  if (utf?.[1]) {
    try {
      return decodeURIComponent(utf[1]);
    } catch {
      return utf[1];
    }
  }
  const plain = /filename="([^"]+)"/i.exec(disposition);
  return plain?.[1] || "学员作品.zip";
}

export async function downloadCaseSubmissionPack(caseId: number) {
  const token = getSessionToken();
  const response = await fetch(`/api/case-submissions/${caseId}/pack`, {
    credentials: "include",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { error?: string } | null;
    throw new Error(payload?.error || `打包下载失败（${response.status}）`);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileNameFromDisposition(response.headers.get("content-disposition"));
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  return anchor.download;
}
