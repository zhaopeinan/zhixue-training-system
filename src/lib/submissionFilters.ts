export type SubmissionFilter = "all" | "submitted" | "notSubmitted";
export type SubmissionStatus = "submitted" | "reviewed" | "returned" | "draft" | null;

export type SubmissionFilterItem = {
  name: string;
  username: string;
  phone?: string | null;
  status: SubmissionStatus;
  progress?: number | null;
  submittedAt?: Date | string | null;
  updatedAt?: Date | string | null;
};

export function isSubmittedStatus(status: SubmissionStatus) {
  return status === "submitted" || status === "reviewed";
}

export function submissionStatusLabel(status: SubmissionStatus) {
  return isSubmittedStatus(status) ? "已提交" : "未提交";
}

export function submissionCounts<T extends SubmissionFilterItem>(items: T[]) {
  return items.reduce(
    (counts, item) => {
      counts.all += 1;
      if (isSubmittedStatus(item.status)) counts.submitted += 1;
      else counts.notSubmitted += 1;
      return counts;
    },
    { all: 0, submitted: 0, notSubmitted: 0 },
  );
}

export function filterSubmissions<T extends SubmissionFilterItem>(
  items: T[],
  options: { filter: SubmissionFilter; search: string },
): T[] {
  const keyword = options.search.trim().toLowerCase();
  return items.filter((item) => {
    if (keyword) {
      const haystack = `${item.name} ${item.username} ${item.phone ?? ""}`.toLowerCase();
      if (!haystack.includes(keyword)) return false;
    }
    if (options.filter === "submitted") return isSubmittedStatus(item.status);
    if (options.filter === "notSubmitted") return !isSubmittedStatus(item.status);
    return true;
  });
}

function csvCell(value: string) {
  return `"${value.replace(/"/g, '""')}"`;
}

function formatDateTime(value: Date | string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("zh-CN", { hour12: false });
}

export function buildSubmissionsCsv<T extends SubmissionFilterItem>(items: T[]) {
  const header = ["姓名", "账号", "手机号", "状态", "进度", "正式提交时间", "最近保存时间"];
  const lines = [header.map(csvCell).join(",")];
  for (const item of items) {
    lines.push(
      [
        item.name,
        item.username,
        item.phone ?? "",
        submissionStatusLabel(item.status),
        `${item.progress ?? 0}%`,
        formatDateTime(item.submittedAt),
        formatDateTime(item.updatedAt),
      ]
        .map((value) => csvCell(String(value)))
        .join(","),
    );
  }
  return `\uFEFF${lines.join("\r\n")}`;
}
