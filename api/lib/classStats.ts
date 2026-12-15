import type { SubmissionStatus } from "@contracts/cases";

export type ClassStatsMemberRow = {
  userId: number;
  name: string;
  username: string;
  phone: string | null;
  userStatus: "active" | "disabled";
  joinedAt: Date;
  lastSeenAt: Date | null;
};

export type ClassStatsCaseRow = {
  id: number;
  title: string;
  caseType: string;
  status: "active" | "archived";
  dueAt: Date | null;
};

export type ClassStatsSubmissionRow = {
  userId: number;
  caseId: number;
  status: SubmissionStatus;
  updatedAt: Date;
};

function rate(value: number, total: number) {
  return total > 0 ? Math.round(value / total * 100) : 0;
}

function countStatuses(rows: ClassStatsSubmissionRow[]) {
  let pendingReviewCount = 0;
  let reviewedCount = 0;
  let returnedCount = 0;
  let draftCount = 0;
  for (const row of rows) {
    if (row.status === "submitted") pendingReviewCount += 1;
    else if (row.status === "reviewed") reviewedCount += 1;
    else if (row.status === "returned") returnedCount += 1;
    else if (row.status === "draft") draftCount += 1;
  }
  return {
    submissionCount: rows.length,
    submittedCount: pendingReviewCount + reviewedCount,
    pendingReviewCount,
    reviewedCount,
    returnedCount,
    draftCount,
  };
}

export function buildClassStats(input: {
  members: ClassStatsMemberRow[];
  cases: ClassStatsCaseRow[];
  submissions: ClassStatsSubmissionRow[];
  materialCount: number;
  driveFileCount: number;
  driveFolderCount: number;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const activeCases = input.cases.filter((item) => item.status === "active");
  const activeCaseIds = new Set(activeCases.map((item) => item.id));
  const activeSubmissions = input.submissions.filter((item) => activeCaseIds.has(item.caseId));
  const submissionsByUser = new Map<number, ClassStatsSubmissionRow[]>();
  const submissionsByCase = new Map<number, ClassStatsSubmissionRow[]>();
  for (const submission of activeSubmissions) {
    if (!submissionsByUser.has(submission.userId)) submissionsByUser.set(submission.userId, []);
    submissionsByUser.get(submission.userId)!.push(submission);
  }
  for (const submission of input.submissions) {
    if (!submissionsByCase.has(submission.caseId)) submissionsByCase.set(submission.caseId, []);
    submissionsByCase.get(submission.caseId)!.push(submission);
  }

  const members = input.members.map((member) => {
    const rows = submissionsByUser.get(member.userId) ?? [];
    const counts = countStatuses(rows);
    const lastActivityAt = rows.reduce<Date | null>((latest, row) => !latest || row.updatedAt > latest ? row.updatedAt : latest, null);
    return {
      ...member,
      ...counts,
      notStartedCount: Math.max(0, activeCases.length - rows.length),
      completionRate: rate(counts.submittedCount, activeCases.length),
      lastActivityAt,
    };
  });

  const cases = input.cases.map((item) => {
    const rows = submissionsByCase.get(item.id) ?? [];
    const counts = countStatuses(rows);
    return {
      ...item,
      memberCount: input.members.length,
      ...counts,
      notStartedCount: Math.max(0, input.members.length - rows.length),
      completionRate: rate(counts.submittedCount, input.members.length),
    };
  });

  const summaryCounts = countStatuses(activeSubmissions);
  const memberCaseSlots = activeCases.length * input.members.length;
  return {
    summary: {
      memberCount: input.members.length,
      disabledMemberCount: input.members.filter((item) => item.userStatus !== "active").length,
      caseCount: input.cases.length,
      activeCaseCount: activeCases.length,
      archivedCaseCount: input.cases.length - activeCases.length,
      materialCount: input.materialCount,
      driveFileCount: input.driveFileCount,
      driveFolderCount: input.driveFolderCount,
      ...summaryCounts,
      startedMemberCount: new Set(activeSubmissions.map((item) => item.userId)).size,
      completionRate: rate(summaryCounts.submittedCount, memberCaseSlots),
      overdueCaseCount: activeCases.filter((item) => item.dueAt && item.dueAt.getTime() < now.getTime()).length,
    },
    cases,
    members,
  };
}
