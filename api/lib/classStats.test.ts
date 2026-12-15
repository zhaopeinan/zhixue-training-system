import { describe, expect, it } from "vitest";
import { buildClassStats, type ClassStatsCaseRow, type ClassStatsMemberRow, type ClassStatsSubmissionRow } from "./classStats";

const NOW = new Date(2026, 11, 15, 10, 0, 0);

const members: ClassStatsMemberRow[] = [
  { userId: 1, name: "甲", username: "u1", phone: null, userStatus: "active", joinedAt: NOW, lastSeenAt: NOW },
  { userId: 2, name: "乙", username: "u2", phone: null, userStatus: "disabled", joinedAt: NOW, lastSeenAt: null },
];

const cases: ClassStatsCaseRow[] = [
  { id: 10, title: "案例一", caseType: "deep_research", status: "active", dueAt: new Date(2026, 11, 17, 23, 59) },
  { id: 11, title: "案例二", caseType: "ppt_generation", status: "active", dueAt: new Date(2026, 11, 10, 23, 59) },
  { id: 12, title: "案例三", caseType: "meeting_minutes", status: "archived", dueAt: null },
];

const submissions: ClassStatsSubmissionRow[] = [
  { userId: 1, caseId: 10, status: "reviewed", updatedAt: new Date(2026, 11, 14) },
  { userId: 2, caseId: 10, status: "submitted", updatedAt: new Date(2026, 11, 13) },
  { userId: 1, caseId: 11, status: "draft", updatedAt: new Date(2026, 11, 12) },
  { userId: 2, caseId: 11, status: "returned", updatedAt: new Date(2026, 11, 11) },
  { userId: 1, caseId: 12, status: "reviewed", updatedAt: new Date(2026, 11, 1) },
];

describe("buildClassStats", () => {
  it("summarizes active case completion and review states", () => {
    const result = buildClassStats({ members, cases, submissions, materialCount: 3, driveFileCount: 4, driveFolderCount: 1, now: NOW });
    expect(result.summary).toMatchObject({
      memberCount: 2,
      disabledMemberCount: 1,
      caseCount: 3,
      activeCaseCount: 2,
      archivedCaseCount: 1,
      materialCount: 3,
      driveFileCount: 4,
      driveFolderCount: 1,
      submissionCount: 4,
      submittedCount: 2,
      pendingReviewCount: 1,
      reviewedCount: 1,
      returnedCount: 1,
      draftCount: 1,
      startedMemberCount: 2,
      completionRate: 50,
      overdueCaseCount: 1,
    });
  });

  it("calculates per-case rates against the member count", () => {
    const result = buildClassStats({ members, cases, submissions, materialCount: 0, driveFileCount: 0, driveFolderCount: 0, now: NOW });
    const first = result.cases.find((item) => item.id === 10);
    expect(first).toMatchObject({ memberCount: 2, submissionCount: 2, submittedCount: 2, completionRate: 100, notStartedCount: 0 });
    const second = result.cases.find((item) => item.id === 11);
    expect(second).toMatchObject({ submissionCount: 2, submittedCount: 0, completionRate: 0, notStartedCount: 0 });
    const archived = result.cases.find((item) => item.id === 12);
    expect(archived?.submissionCount).toBe(1);
  });

  it("calculates per-member progress against active cases only", () => {
    const result = buildClassStats({ members, cases, submissions, materialCount: 0, driveFileCount: 0, driveFolderCount: 0, now: NOW });
    const first = result.members.find((item) => item.userId === 1);
    expect(first).toMatchObject({ submissionCount: 2, submittedCount: 1, reviewedCount: 1, draftCount: 1, notStartedCount: 0, completionRate: 50 });
    const second = result.members.find((item) => item.userId === 2);
    expect(second).toMatchObject({ submissionCount: 2, submittedCount: 1, pendingReviewCount: 1, returnedCount: 1, completionRate: 50 });
  });

  it("handles a class without members", () => {
    const result = buildClassStats({ members: [], cases: [cases[0]], submissions: [], materialCount: 0, driveFileCount: 0, driveFolderCount: 0, now: NOW });
    expect(result.summary.completionRate).toBe(0);
    expect(result.cases[0]?.completionRate).toBe(0);
  });
});
