export type ClassCaseFilter = "all" | "active" | "archived";
export type ClassMemberFilter = "all" | "notSubmitted" | "inactive" | "disabled";

type CaseLike = {
  title: string;
  status: "active" | "archived";
  dueAt: Date | string | null;
  completionRate: number;
  memberCount: number;
  notSubmittedCount: number;
};

type MemberLike = {
  userId: number;
  name: string;
  username: string;
  userStatus: "active" | "disabled";
  notSubmittedCount: number;
  lastActivityAt: Date | string | null;
  submittedCaseIds?: number[];
};

export type MissingCaseMatch = "any" | "all";

export type AttentionItem = {
  key: string;
  kind: "member" | "case";
  label: string;
  detail: string;
  severity: "warning" | "danger";
};

function dateValue(value: Date | string | null) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function filterStatsCases<T extends CaseLike>(
  rows: T[],
  options: { status: ClassCaseFilter; search?: string },
) {
  const search = options.search?.trim().toLowerCase() ?? "";
  return rows.filter((row) => {
    if (options.status !== "all" && row.status !== options.status) return false;
    return !search || row.title.toLowerCase().includes(search);
  });
}

export function missingSelectedCaseIds(submittedCaseIds: number[] | undefined, selectedCaseIds: number[]) {
  const submitted = new Set(submittedCaseIds ?? []);
  return selectedCaseIds.filter((caseId) => !submitted.has(caseId));
}

export function memberMissesSelectedCases(
  submittedCaseIds: number[] | undefined,
  selectedCaseIds: number[],
  match: MissingCaseMatch = "any",
) {
  if (!selectedCaseIds.length) return true;
  const missing = missingSelectedCaseIds(submittedCaseIds, selectedCaseIds);
  return match === "all" ? missing.length === selectedCaseIds.length : missing.length > 0;
}

export function filterStatsMembers<T extends MemberLike>(
  rows: T[],
  options: { filter: ClassMemberFilter; search?: string; now?: Date; caseIds?: number[]; caseMatch?: MissingCaseMatch },
) {
  const search = options.search?.trim().toLowerCase() ?? "";
  const now = options.now ?? new Date();
  const caseIds = options.caseIds ?? [];
  return rows.filter((row) => {
    if (search && !`${row.name} ${row.username}`.toLowerCase().includes(search)) return false;
    if (options.filter === "disabled") return row.userStatus !== "active";
    if (options.filter === "notSubmitted") return row.notSubmittedCount > 0;
    if (options.filter === "inactive") {
      const activity = dateValue(row.lastActivityAt);
      if (activity && now.getTime() - activity.getTime() <= 7 * 24 * 60 * 60 * 1000) return false;
    }
    return memberMissesSelectedCases(row.submittedCaseIds, caseIds, options.caseMatch ?? "any");
  });
}

export function buildAttentionItems(
  cases: CaseLike[],
  members: MemberLike[],
  activeCaseCount: number,
  options?: { now?: Date; limit?: number },
): AttentionItem[] {
  const now = options?.now ?? new Date();
  const limit = options?.limit ?? 8;
  const items: AttentionItem[] = [];

  for (const item of cases) {
    if (item.status !== "active") continue;
    const due = dateValue(item.dueAt);
    if (due && due.getTime() < now.getTime()) {
      items.push({ key: `case-overdue-${item.title}`, kind: "case", label: item.title, detail: "已过截止日期", severity: "danger" });
    } else if (item.memberCount > 0 && item.completionRate < 50) {
      items.push({ key: `case-rate-${item.title}`, kind: "case", label: item.title, detail: `提交率 ${item.completionRate}%`, severity: "warning" });
    }
  }

  const seen = new Set<number>();
  for (const member of members) {
    if (activeCaseCount > 0 && member.notSubmittedCount >= activeCaseCount) {
      items.push({ key: `member-not-submitted-${member.userId}`, kind: "member", label: member.name, detail: "全部案例尚未提交", severity: "warning" });
      seen.add(member.userId);
    }
  }
  for (const member of members) {
    if (seen.has(member.userId) || member.userStatus !== "active") continue;
    const activity = dateValue(member.lastActivityAt);
    if (!activity || now.getTime() - activity.getTime() > 7 * 24 * 60 * 60 * 1000) {
      items.push({ key: `member-inactive-${member.userId}`, kind: "member", label: member.name, detail: activity ? "7 天以上无案例活动" : "暂无案例活动", severity: "warning" });
      seen.add(member.userId);
    }
  }

  return items.slice(0, limit);
}
