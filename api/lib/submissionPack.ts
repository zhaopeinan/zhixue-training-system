import { isSubmissionSubmitted, type SubmissionStatus } from "@contracts/cases";
import { normalizeTitleEvaluationData } from "@contracts/titleEvaluation";

export const PACK_MAX_BYTES = 800 * 1024 * 1024;

export type PackSubmissionRow = {
  userId: number;
  name: string;
  username: string;
  status: SubmissionStatus | null;
  data: unknown;
};

export type PackFileRef = {
  fileKey: string;
  fileName: string;
  fileSize: number;
};

export type PackEntryPlan =
  | { kind: "file"; zipPath: string; fileKey: string; studentName: string; username: string; originalName: string }
  | { kind: "json"; zipPath: string; content: string; studentName: string; username: string }
  | { kind: "missing"; zipPath: string; studentName: string; username: string; reason: string };

export function safePackName(value: string, fallback = "未命名") {
  // File names must also drop control characters that filesystems reject.
  // eslint-disable-next-line no-control-regex
  const cleaned = value.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").replace(/\s+/g, " ").trim().slice(0, 80);
  return cleaned || fallback;
}

export function packDownloadName(className: string, caseTitle: string, date = new Date()) {
  const stamp = date.toISOString().slice(0, 10);
  return `${safePackName(className, "培训班")}-${safePackName(caseTitle, "案例")}-学员作品-${stamp}.zip`;
}

export function packFolderName(className: string, caseTitle: string) {
  return `${safePackName(className, "培训班")}-${safePackName(caseTitle, "案例")}`;
}

export function resultFileOf(data: unknown): PackFileRef | null {
  if (!data || typeof data !== "object") return null;
  const resultFile = (data as { resultFile?: unknown }).resultFile;
  if (!resultFile || typeof resultFile !== "object") return null;
  const fileKey = (resultFile as { fileKey?: unknown }).fileKey;
  const fileName = (resultFile as { fileName?: unknown }).fileName;
  const fileSize = (resultFile as { fileSize?: unknown }).fileSize;
  if (typeof fileKey !== "string" || !fileKey || typeof fileName !== "string" || !fileName) return null;
  return { fileKey, fileName, fileSize: typeof fileSize === "number" && fileSize > 0 ? fileSize : 0 };
}

function uniqueZipPath(used: Set<string>, folder: string, fileName: string) {
  const safe = safePackName(fileName, "作品");
  let candidate = `${folder}/${safe}`;
  if (!used.has(candidate)) {
    used.add(candidate);
    return candidate;
  }
  const dot = safe.lastIndexOf(".");
  const stem = dot > 0 ? safe.slice(0, dot) : safe;
  const ext = dot > 0 ? safe.slice(dot) : "";
  let index = 2;
  while (used.has(`${folder}/${stem}-${index}${ext}`)) index += 1;
  candidate = `${folder}/${stem}-${index}${ext}`;
  used.add(candidate);
  return candidate;
}

export function planSubmissionPack(input: {
  className: string;
  caseTitle: string;
  caseType: string;
  rows: PackSubmissionRow[];
}) {
  const folder = packFolderName(input.className, input.caseTitle);
  const submitted = input.rows.filter((row) => isSubmissionSubmitted(row.status));
  const used = new Set<string>();
  const entries: PackEntryPlan[] = [];

  for (const row of submitted) {
    const prefix = `${safePackName(row.name, "学员")}_${safePackName(row.username, String(row.userId))}`;
    if (input.caseType === "title_evaluation") {
      const zipPath = uniqueZipPath(used, folder, `${prefix}_职称申报.json`);
      entries.push({
        kind: "json",
        zipPath,
        content: `${JSON.stringify(normalizeTitleEvaluationData(row.data), null, 2)}\n`,
        studentName: row.name,
        username: row.username,
      });
      continue;
    }
    const file = resultFileOf(row.data);
    if (!file) {
      entries.push({
        kind: "missing",
        zipPath: "",
        studentName: row.name,
        username: row.username,
        reason: "提交记录中没有作品文件",
      });
      continue;
    }
    entries.push({
      kind: "file",
      zipPath: uniqueZipPath(used, folder, `${prefix}_${file.fileName}`),
      fileKey: file.fileKey,
      studentName: row.name,
      username: row.username,
      originalName: file.fileName,
    });
  }

  return { folder, submittedCount: submitted.length, entries };
}

function csvCell(value: string) {
  return `"${value.replace(/"/g, '""')}"`;
}

export function buildPackManifest(entries: Array<{ studentName: string; username: string; zipPath: string; note: string }>) {
  const lines = [["姓名", "账号", "打包文件", "说明"].map(csvCell).join(",")];
  for (const entry of entries) {
    lines.push([entry.studentName, entry.username, entry.zipPath, entry.note].map(csvCell).join(","));
  }
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
