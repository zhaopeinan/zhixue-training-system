import { describe, expect, it } from "vitest";
import { buildClassCasesCsv, buildClassMembersCsv, dateStamp } from "./classStatsCsv";

describe("class stats CSV", () => {
  it("exports case rows with BOM, header and escaped values", () => {
    const csv = buildClassCasesCsv([
      {
        title: "深度调研, 最终版",
        status: "active",
        dueAt: new Date(2026, 11, 17, 23, 59),
        completionRate: 50,
        submittedCount: 2,
        pendingReviewCount: 1,
        reviewedCount: 1,
        returnedCount: 0,
        draftCount: 1,
        notStartedCount: 1,
        memberCount: 4,
      },
    ]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"案例","状态","截止日期","提交率"');
    expect(csv).toContain('"深度调研, 最终版"');
    expect(csv).toContain('"2026-12-17"');
    expect(csv).toContain('"50%"');
  });

  it("exports member rows with status and activity time", () => {
    const csv = buildClassMembersCsv([
      {
        name: "王五",
        username: "wangwu",
        userStatus: "disabled",
        completionRate: 100,
        submittedCount: 3,
        pendingReviewCount: 0,
        reviewedCount: 3,
        returnedCount: 0,
        draftCount: 0,
        notStartedCount: 0,
        lastActivityAt: new Date(2026, 11, 16, 9, 5),
      },
    ]);
    expect(csv).toContain('"姓名","账号","状态","完成率"');
    expect(csv).toContain('"王五","wangwu","已停用","100%"');
    expect(csv).toContain('"2026-12-16 09:05"');
  });

  it("formats the file date stamp", () => {
    expect(dateStamp(new Date(2026, 0, 2))).toBe("20260102");
  });
});
