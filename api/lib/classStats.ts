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

function isSubmitted(status: SubmissionStatus) {
  return status === "submitted" || status === "reviewed";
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
  const allSubmissionsByUser = new Map<number, ClassStatsSubmissionRow[]>();
  const submissionsByCase = new Map<number, ClassStatsSubmissionRow[]>();
  for (const submission of activeSubmissions) {
    if (!submissionsByUser.has(submission.userId)) submissionsByUser.set(submission.userId, []);
    submissionsByUser.get(submission.userId)!.push(submission);
  }
  for (const submission of input.submissions) {
    if (!allSubmissionsByUser.has(submission.userId)) allSubmissionsByUser.set(submission.userId, []);
    allSubmissionsByUser.get(submission.userId)!.push(submission);
    if (!submissionsByCase.has(submission.caseId)) submissionsByCase.set(submission.caseId, []);
    submissionsByCase.get(submission.caseId)!.push(submission);
  }

  const members = input.members.map((member) => {
    const rows = submissionsByUser.get(member.userId) ?? [];
    const submittedCount = rows.filter((row) => isSubmitted(row.status)).length;
    const lastActivityAt = rows.reduce<Date | null>((latest, row) => !latest || row.updatedAt > latest ? row.updatedAt : latest, null);
    const submittedCaseIds = (allSubmissionsByUser.get(member.userId) ?? [])
      .filter((row) => isSubmitted(row.status))
      .map((row) => row.caseId);
    return {
      ...member,
      submittedCount,
      notSubmittedCount: Math.max(0, activeCases.length - submittedCount),
      completionRate: rate(submittedCount, activeCases.length),
      lastActivityAt,
      submittedCaseIds,
    };
  });

  const cases = input.cases.map((item) => {
    const rows = submissionsByCase.get(item.id) ?? [];
    const submittedCount = rows.filter((row) => isSubmitted(row.status)).length;
    return {
      ...item,
      memberCount: input.members.length,
      submittedCount,
      notSubmittedCount: Math.max(0, input.members.length - submittedCount),
      completionRate: rate(submittedCount, input.members.length),
    };
  });

  const submittedCount = activeSubmissions.filter((row) => isSubmitted(row.status)).length;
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
      submittedCount,
      notSubmittedCount: Math.max(0, memberCaseSlots - submittedCount),
      startedMemberCount: new Set(activeSubmissions.map((item) => item.userId)).size,
      completionRate: rate(submittedCount, memberCaseSlots),
      overdueCaseCount: activeCases.filter((item) => item.dueAt && item.dueAt.getTime() < now.getTime()).length,
    },
    cases,
    members,
  };
}
