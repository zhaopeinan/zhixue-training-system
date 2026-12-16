import { describe, expect, it } from "vitest";
import { buildSubmissionsCsv, filterSubmissions, submissionCounts, submissionStatusLabel, type SubmissionFilterItem } from "./submissionFilters";

const rows: Array<SubmissionFilterItem & { id: string }> = [
  { id: "submitted", name: "林小满", username: "13800138000", phone: "13800138000", status: "submitted", progress: 100, submittedAt: "2026-12-15T09:00:00.000Z", updatedAt: "2026-12-15T09:00:00.000Z" },
  { id: "draft", name: "王五,测试", username: "wangwu", phone: "13900139000", status: "draft", progress: 40, updatedAt: "2026-12-15T08:30:00.000Z" },
  { id: "reviewed", name: "钱七", username: "qianqi", phone: "13600136000", status: "reviewed", progress: 100, submittedAt: "2026-12-15T07:00:00.000Z", updatedAt: "2026-12-15T08:00:00.000Z" },
  { id: "returned", name: "孙八", username: "sunba", phone: "13500135000", status: "returned", progress: 80, submittedAt: "2026-12-15T06:00:00.000Z", updatedAt: "2026-12-15T07:30:00.000Z" },
  { id: "none", name: "赵六", username: "zhaoliu", phone: null, status: null, progress: 0 },
];

describe("submissionCounts", () => {
  it("counts submitted and not submitted", () => {
    expect(submissionCounts(rows)).toEqual({ all: 5, submitted: 2, notSubmitted: 3 });
  });
});

describe("filterSubmissions", () => {
  it("filters by binary submission status", () => {
    expect(filterSubmissions(rows, { filter: "submitted", search: "" }).map((item) => item.id)).toEqual(["submitted", "reviewed"]);
    expect(filterSubmissions(rows, { filter: "notSubmitted", search: "" }).map((item) => item.id)).toEqual(["draft", "returned", "none"]);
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
  it("labels every stored status as submitted or not submitted", () => {
    expect(submissionStatusLabel("submitted")).toBe("已提交");
    expect(submissionStatusLabel("reviewed")).toBe("已提交");
    expect(submissionStatusLabel("returned")).toBe("未提交");
    expect(submissionStatusLabel("draft")).toBe("未提交");
    expect(submissionStatusLabel(null)).toBe("未提交");
  });
});

describe("buildSubmissionsCsv", () => {
  it("includes a BOM, header and binary status", () => {
    const csv = buildSubmissionsCsv(rows);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"姓名","账号","手机号","状态","进度","正式提交时间","最近保存时间"');
    expect(csv).toContain('"王五,测试"');
    expect(csv).toContain('"未提交"');
    expect(csv).toContain('"已提交"');
    expect(csv).toContain('"100%"');
  });

  it("leaves missing timestamps empty", () => {
    const none = rows.find((item) => item.id === "none")!;
    const csv = buildSubmissionsCsv([none]);
    expect(csv).toContain('"赵六","zhaoliu","","未提交","0%","",""');
  });
});
