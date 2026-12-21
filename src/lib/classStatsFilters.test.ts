import { describe, expect, it } from "vitest";
import { buildAttentionItems, filterStatsCases, filterStatsMembers } from "./classStatsFilters";

const NOW = new Date(2026, 11, 16, 10, 0, 0);
const cases = [
  { title: "深度调研", status: "active" as const, dueAt: new Date(2026, 11, 15), completionRate: 40, memberCount: 4, notSubmittedCount: 2 },
  { title: "PPT 制作", status: "archived" as const, dueAt: null, completionRate: 80, memberCount: 4, notSubmittedCount: 1 },
  { title: "会议纪要", status: "active" as const, dueAt: new Date(2026, 11, 20), completionRate: 40, memberCount: 4, notSubmittedCount: 2 },
];
const members = [
  { userId: 1, name: "甲", username: "u1", userStatus: "active" as const, notSubmittedCount: 2, lastActivityAt: new Date(2026, 11, 15), submittedCaseIds: [11] },
  { userId: 2, name: "乙", username: "u2", userStatus: "disabled" as const, notSubmittedCount: 1, lastActivityAt: null, submittedCaseIds: [10, 11] },
  { userId: 3, name: "丙", username: "u3", userStatus: "active" as const, notSubmittedCount: 0, lastActivityAt: new Date(2026, 11, 16), submittedCaseIds: [10, 11, 12] },
];

describe("class stats filters", () => {
  it("filters cases by status and search", () => {
    expect(filterStatsCases(cases, { status: "active" })).toHaveLength(2);
    expect(filterStatsCases(cases, { status: "all", search: "ppt" })[0]?.title).toBe("PPT 制作");
    expect(filterStatsCases(cases, { status: "archived", search: "深度" })).toHaveLength(0);
  });

  it("filters members by attention state", () => {
    expect(filterStatsMembers(members, { filter: "notSubmitted" })).toHaveLength(2);
    expect(filterStatsMembers(members, { filter: "disabled" })[0]?.name).toBe("乙");
    expect(filterStatsMembers(members, { filter: "all", search: "u2" })[0]?.name).toBe("乙");
  });

  it("filters members who have not submitted selected cases", () => {
    expect(filterStatsMembers(members, { filter: "all", caseIds: [10] }).map((item) => item.name)).toEqual(["甲"]);
    expect(filterStatsMembers(members, { filter: "all", caseIds: [10, 12], caseMatch: "any" }).map((item) => item.name)).toEqual(["甲", "乙"]);
    expect(filterStatsMembers(members, { filter: "all", caseIds: [10, 12], caseMatch: "all" }).map((item) => item.name)).toEqual(["甲"]);
  });

  it("builds a prioritized attention list", () => {
    const items = buildAttentionItems(cases, members, 2, { now: NOW });
    expect(items.some((item) => item.kind === "case" && item.detail.includes("已过截止日期"))).toBe(true);
    expect(items.some((item) => item.kind === "case" && item.detail.includes("40%"))).toBe(true);
    expect(items.some((item) => item.kind === "member" && item.label === "甲" && item.detail.includes("尚未提交"))).toBe(true);
  });
});
