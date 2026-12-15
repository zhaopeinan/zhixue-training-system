export type SubmissionFilter = "all" | "submitted" | "reviewed" | "returned" | "inProgress" | "notStarted";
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

export function submissionStatusLabel(status: SubmissionStatus, draftLabel = "草稿") {
  if (status === "submitted") return "待复核";
  if (status === "reviewed") return "已通过";
  if (status === "returned") return "已退回";
  if (status === "draft") return draftLabel;
  return "未开始";
}

export function submissionCounts<T extends SubmissionFilterItem>(items: T[]) {
  return items.reduce(
    (counts, item) => {
      counts.all += 1;
      if (item.status === "submitted") counts.submitted += 1;
      else if (item.status === "reviewed") counts.reviewed += 1;
      else if (item.status === "returned") counts.returned += 1;
      else if (item.status === "draft") counts.inProgress += 1;
      else counts.notStarted += 1;
      return counts;
    },
    { all: 0, submitted: 0, reviewed: 0, returned: 0, inProgress: 0, notStarted: 0 },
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
    if (options.filter === "submitted") return item.status === "submitted";
    if (options.filter === "reviewed") return item.status === "reviewed";
    if (options.filter === "returned") return item.status === "returned";
    if (options.filter === "inProgress") return item.status === "draft";
    if (options.filter === "notStarted") return item.status === null;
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

export function buildSubmissionsCsv<T extends SubmissionFilterItem>(
  items: T[],
  options?: { draftLabel?: string },
) {
  const header = ["姓名", "账号", "手机号", "状态", "进度", "正式提交时间", "最近保存时间"];
  const lines = [header.map(csvCell).join(",")];
  for (const item of items) {
    lines.push(
      [
        item.name,
        item.username,
        item.phone ?? "",
        submissionStatusLabel(item.status, options?.draftLabel ?? "草稿"),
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
