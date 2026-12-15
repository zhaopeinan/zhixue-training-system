import { z } from "zod";

export const DEFAULT_WORKBUDDY_DOWNLOAD_URL = "https://www.workbuddy.cn/events/invite?inviteCode=8q42va432qe2461";

export const researchResultFileSchema = z.object({
  fileKey: z.string().min(1).max(512),
  fileName: z.string().min(1).max(255),
  fileSize: z.number().int().positive().max(20 * 1024 * 1024),
  mimeType: z.string().min(1).max(150),
  uploadedAt: z.string().datetime(),
});
export type ResearchResultFile = z.infer<typeof researchResultFileSchema>;

export const deepResearchDataSchema = z.object({
  resultFile: researchResultFileSchema.nullable().default(null),
});

export type DeepResearchData = z.infer<typeof deepResearchDataSchema>;

export function emptyDeepResearchData(): DeepResearchData {
  return {
    resultFile: null,
  };
}

export function normalizeDeepResearchData(value: unknown): DeepResearchData {
  const parsed = deepResearchDataSchema.safeParse(value);
  return parsed.success ? parsed.data : emptyDeepResearchData();
}

export function deepResearchProgress(data: DeepResearchData) {
  return data.resultFile ? 90 : 0;
}

export const deepResearchSubmissionSchema = deepResearchDataSchema.superRefine((value, ctx) => {
  if (!value.resultFile) ctx.addIssue({ code: "custom", path: ["resultFile"], message: "请先上传 WorkBuddy 生成的 Word 调研报告" });
});
