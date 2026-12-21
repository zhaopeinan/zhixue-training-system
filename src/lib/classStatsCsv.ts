export type ClassCaseCsvRow = {
  title: string;
  status: "active" | "archived";
  dueAt: Date | string | null;
  completionRate: number;
  submittedCount: number;
  notSubmittedCount: number;
  memberCount: number;
};

export type ClassMemberCsvRow = {
  name: string;
  username: string;
  userStatus: "active" | "disabled";
  completionRate: number;
  submittedCount: number;
  notSubmittedCount: number;
  lastActivityAt: Date | string | null;
  missingSelectedCases?: string;
};

function csvCell(value: string | number) {
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : `"${text}"`;
}

function localDate(value: Date | string | null) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function localDateTime(value: Date | string | null) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${localDate(date)} ${hours}:${minutes}`;
}

export function buildClassCasesCsv(rows: ClassCaseCsvRow[]) {
  const header = ["案例", "状态", "截止日期", "提交率", "已提交", "未提交", "成员数"];
  const lines = [header.map(csvCell).join(",")];
  for (const row of rows) {
    lines.push([
      row.title,
      row.status === "archived" ? "已归档" : "开放中",
      localDate(row.dueAt),
      `${row.completionRate}%`,
      row.submittedCount,
      row.notSubmittedCount,
      row.memberCount,
    ].map(csvCell).join(","));
  }
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

export function buildClassMembersCsv(rows: ClassMemberCsvRow[]) {
  const includeMissing = rows.some((row) => row.missingSelectedCases !== undefined);
  const header = includeMissing
    ? ["姓名", "账号", "状态", "完成率", "已提交", "未提交", "未交所选案例", "最近活动"]
    : ["姓名", "账号", "状态", "完成率", "已提交", "未提交", "最近活动"];
  const lines = [header.map(csvCell).join(",")];
  for (const row of rows) {
    const values = [
      row.name,
      row.username,
      row.userStatus === "active" ? "正常" : "已停用",
      `${row.completionRate}%`,
      row.submittedCount,
      row.notSubmittedCount,
    ];
    if (includeMissing) values.push(row.missingSelectedCases ?? "");
    values.push(localDateTime(row.lastActivityAt));
    lines.push(values.map(csvCell).join(","));
  }
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

export function dateStamp(value = new Date()) {
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${value.getFullYear()}${month}${day}`;
}
