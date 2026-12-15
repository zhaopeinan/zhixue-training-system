import { describe, expect, it } from "vitest";
import {
  deepResearchSubmissionSchema,
  emptyDeepResearchData,
  normalizeDeepResearchData,
} from "@contracts/deepResearch";
import { formatCaseTitle, isSubmissionLocked, stripCaseNumber } from "@contracts/cases";

describe("deepResearch contract", () => {
  it("drops legacy AI research fields and keeps only the uploaded result", () => {
    expect(normalizeDeepResearchData({
      topic: "旧版调研主题",
      background: "旧版调研背景",
      plan: { queries: ["a", "b", "c"] },
      report: "旧版报告正文",
      slides: [{ title: "旧版幻灯片", bullets: ["a", "b"] }],
    })).toEqual({ resultFile: null });
  });

  it("requires an uploaded result file before submission", () => {
    expect(deepResearchSubmissionSchema.safeParse(emptyDeepResearchData()).success).toBe(false);
  });

  it("accepts a valid uploaded result file", () => {
    const resultFile = {
      fileKey: "case-results/1/2/调研报告.docx",
      fileName: "调研报告.docx",
      fileSize: 1024,
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      uploadedAt: new Date().toISOString(),
    };
    expect(deepResearchSubmissionSchema.safeParse({ resultFile }).success).toBe(true);
  });
});

describe("case title formatting", () => {
  it("strips an existing case number prefix", () => {
    expect(stripCaseNumber("案例三：深度调研")).toBe("深度调研");
  });

  it("formats Chinese ordinals", () => {
    expect(formatCaseTitle("深度调研", 3)).toBe("案例三：深度调研");
    expect(formatCaseTitle("深度调研", 12)).toBe("案例十二：深度调研");
  });
});

describe("submission lock rules", () => {
  it("locks submitted and reviewed submissions", () => {
    expect(isSubmissionLocked("submitted")).toBe(true);
    expect(isSubmissionLocked("reviewed")).toBe(true);
  });

  it("keeps drafts, returned submissions and missing records editable", () => {
    expect(isSubmissionLocked("draft")).toBe(false);
    expect(isSubmissionLocked("returned")).toBe(false);
    expect(isSubmissionLocked(null)).toBe(false);
    expect(isSubmissionLocked(undefined)).toBe(false);
  });
});
