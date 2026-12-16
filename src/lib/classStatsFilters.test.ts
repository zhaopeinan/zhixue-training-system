import { describe, expect, it } from "vitest";
import { buildAttentionItems, filterStatsCases, filterStatsMembers } from "./classStatsFilters";

const NOW = new Date(2026, 11, 16, 10, 0, 0);
const cases = [
  { title: "深度调研", status: "active" as const, dueAt: new Date(2026, 11, 15), completionRate: 40, memberCount: 4, notStartedCount: 1 },
  { title: "PPT 制作", status: "archived" as const, dueAt: null, completionRate: 80, memberCount: 4, notStartedCount: 0 },
  { title: "会议纪要", status: "active" as const, dueAt: new Date(2026, 11, 20), completionRate: 40, memberCount: 4, notStartedCount: 1 },
];
const members = [
  { userId: 1, name: "甲", username: "u1", userStatus: "active" as const, notStartedCount: 2, returnedCount: 0, lastActivityAt: new Date(2026, 11, 15) },
  { userId: 2, name: "乙", username: "u2", userStatus: "disabled" as const, notStartedCount: 0, returnedCount: 1, lastActivityAt: null },
];

describe("class stats filters", () => {
  it("filters cases by status and search", () => {
    expect(filterStatsCases(cases, { status: "active" })).toHaveLength(2);
    expect(filterStatsCases(cases, { status: "all", search: "ppt" })[0]?.title).toBe("PPT 制作");
    expect(filterStatsCases(cases, { status: "archived", search: "深度" })).toHaveLength(0);
  });

  it("filters members by attention state", () => {
    expect(filterStatsMembers(members, { filter: "returned" })).toHaveLength(1);
    expect(filterStatsMembers(members, { filter: "disabled" })[0]?.name).toBe("乙");
    expect(filterStatsMembers(members, { filter: "notStarted" })[0]?.name).toBe("甲");
    expect(filterStatsMembers(members, { filter: "all", search: "u2" })[0]?.name).toBe("乙");
  });

  it("builds a prioritized attention list", () => {
    const items = buildAttentionItems(cases, members, 2, { now: NOW });
    expect(items.some((item) => item.kind === "case" && item.detail.includes("已过截止日期"))).toBe(true);
    expect(items.some((item) => item.kind === "case" && item.detail.includes("40%"))).toBe(true);
    expect(items.some((item) => item.kind === "member" && item.label === "乙" && item.detail.includes("待修改"))).toBe(true);
    expect(items.some((item) => item.kind === "member" && item.label === "甲" && item.detail.includes("尚未开始"))).toBe(true);
  });
});
