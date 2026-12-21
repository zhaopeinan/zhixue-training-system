import { describe, expect, it } from "vitest";
import { buildPackManifest, packDownloadName, planSubmissionPack, safePackName } from "./submissionPack";

describe("submission pack planning", () => {
  it("sanitizes download names and keeps only submitted works", () => {
    expect(safePackName('班次/案例:*?"')).toBe("班次_案例____");
    expect(packDownloadName("复核闭环测试班", "案例二：深度调研", new Date("2026-12-21T00:00:00Z"))).toBe("复核闭环测试班-案例二：深度调研-学员作品-2026-12-21.zip");

    const plan = planSubmissionPack({
      className: "复核闭环测试班",
      caseTitle: "案例二：深度调研",
      caseType: "deep_research",
      rows: [
        { userId: 1, name: "周复核", username: "13900139001", status: "reviewed", data: { resultFile: { fileKey: "cases/a.docx", fileName: "报告.docx", fileSize: 12 } } },
        { userId: 2, name: "草稿学员", username: "u2", status: "draft", data: { resultFile: { fileKey: "cases/b.docx", fileName: "草稿.docx", fileSize: 8 } } },
        { userId: 3, name: "缺文件", username: "u3", status: "submitted", data: { resultFile: null } },
      ],
    });

    expect(plan.submittedCount).toBe(2);
    expect(plan.entries).toEqual([
      {
        kind: "file",
        zipPath: "复核闭环测试班-案例二：深度调研/周复核_13900139001_报告.docx",
        fileKey: "cases/a.docx",
        studentName: "周复核",
        username: "13900139001",
        originalName: "报告.docx",
      },
      {
        kind: "missing",
        zipPath: "",
        studentName: "缺文件",
        username: "u3",
        reason: "提交记录中没有作品文件",
      },
    ]);
  });

  it("exports title evaluation forms as JSON and writes a manifest", () => {
    const plan = planSubmissionPack({
      className: "测试班",
      caseTitle: "职称申报",
      caseType: "title_evaluation",
      rows: [{ userId: 8, name: "甲", username: "u8", status: "submitted", data: { personal: { name: "甲" } } }],
    });
    expect(plan.entries[0]?.kind).toBe("json");
    expect(plan.entries[0]?.zipPath).toBe("测试班-职称申报/甲_u8_职称申报.json");
    expect(buildPackManifest([{ studentName: "甲", username: "u8", zipPath: "测试班-职称申报/甲_u8_职称申报.json", note: "已打包" }])).toContain("已打包");
  });
});
