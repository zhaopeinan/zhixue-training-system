import { formatDate } from "@/lib/format";

export type DeadlineTone = "normal" | "soon" | "overdue" | "done";

export type DeadlineInfo = {
  due: Date;
  days: number;
  tone: DeadlineTone;
  label: string;
};

export function deadlineInfo(
  dueAt: Date | string | null | undefined,
  options?: { locked?: boolean; now?: Date },
): DeadlineInfo | null {
  if (!dueAt) return null;
  const due = dueAt instanceof Date ? dueAt : new Date(dueAt);
  if (Number.isNaN(due.getTime())) return null;
  const now = options?.now ?? new Date();
  const remainingMs = due.getTime() - now.getTime();
  const days = Math.ceil(remainingMs / (24 * 60 * 60 * 1000));
  if (options?.locked) return { due, days, tone: "done", label: "已完成" };
  if (remainingMs < 0) return { due, days, tone: "overdue", label: "已截止" };
  if (days <= 3) {
    const sameDay = due.toDateString() === now.toDateString();
    return { due, days, tone: "soon", label: sameDay ? "今天截止" : `剩 ${days} 天` };
  }
  return { due, days, tone: "normal", label: `截止 ${formatDate(due)}` };
}

export function toDateInputValue(value: Date | string | null | undefined) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function parseDateInput(value: string) {
  if (!value) return null;
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return null;
  const date = new Date(year, month - 1, day, 23, 59, 59, 999);
  return Number.isNaN(date.getTime()) ? null : date;
}
