import { describe, expect, it } from "vitest";
import { buildSubmissionsCsv, filterSubmissions, submissionCounts, submissionStatusLabel, type SubmissionFilterItem } from "./submissionFilters";

const rows: Array<SubmissionFilterItem & { id: string }> = [
  { id: "submitted", name: "林小满", username: "13800138000", phone: "13800138000", status: "submitted", progress: 100, submittedAt: "2026-12-15T09:00:00.000Z", updatedAt: "2026-12-15T09:00:00.000Z" },
  { id: "draft", name: "王五,测试", username: "wangwu", phone: "13900139000", status: "draft", progress: 40, updatedAt: "2026-12-15T08:30:00.000Z" },
  { id: "none", name: "赵六", username: "zhaoliu", phone: null, status: null, progress: 0 },
];

describe("submissionCounts", () => {
  it("counts submitted, in-progress and not-started students", () => {
    expect(submissionCounts(rows)).toEqual({ all: 3, submitted: 1, inProgress: 1, notStarted: 1 });
  });
});

describe("filterSubmissions", () => {
  it("filters by status", () => {
    expect(filterSubmissions(rows, { filter: "submitted", search: "" }).map((item) => item.id)).toEqual(["submitted"]);
    expect(filterSubmissions(rows, { filter: "inProgress", search: "" }).map((item) => item.id)).toEqual(["draft"]);
    expect(filterSubmissions(rows, { filter: "notStarted", search: "" }).map((item) => item.id)).toEqual(["none"]);
  });

  it("searches name, username and phone", () => {
    expect(filterSubmissions(rows, { filter: "all", search: "林小满" }).map((item) => item.id)).toEqual(["submitted"]);
    expect(filterSubmissions(rows, { filter: "all", search: "wangwu" }).map((item) => item.id)).toEqual(["draft"]);
    expect(filterSubmissions(rows, { filter: "all", search: "13900139000" }).map((item) => item.id)).toEqual(["draft"]);
  });

  it("combines search and status", () => {
    expect(filterSubmissions(rows, { filter: "submitted", search: "赵六" })).toEqual([]);
  });
});

describe("submissionStatusLabel", () => {
  it("uses the caller's draft label", () => {
    expect(submissionStatusLabel("submitted")).toBe("已提交");
    expect(submissionStatusLabel("draft")).toBe("草稿");
    expect(submissionStatusLabel("draft", "进行中")).toBe("进行中");
    expect(submissionStatusLabel(null)).toBe("未开始");
  });
});

describe("buildSubmissionsCsv", () => {
  it("includes a BOM, header and escaped values", () => {
    const csv = buildSubmissionsCsv(rows, { draftLabel: "进行中" });
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"姓名","账号","手机号","状态","进度","正式提交时间","最近保存时间"');
    expect(csv).toContain('"王五,测试"');
    expect(csv).toContain('"进行中"');
    expect(csv).toContain('"100%"');
  });

  it("leaves missing timestamps empty", () => {
    const csv = buildSubmissionsCsv([rows[2]]);
    expect(csv).toContain('"赵六","zhaoliu","","未开始","0%","",""');
  });
});
