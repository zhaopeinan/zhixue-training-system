import { z } from "zod";
import { researchResultFileSchema } from "./deepResearch";

export const PPT_MAX_FILE_SIZE = 30 * 1024 * 1024;
export const PPT_MIME_TYPE = "application/vnd.openxmlformats-officedocument.presentationml.presentation";

export const pptGenerationDataSchema = z.object({
  resultFile: researchResultFileSchema.extend({
    fileSize: z.number().int().positive().max(PPT_MAX_FILE_SIZE),
  }).nullable().default(null),
});

export type PptGenerationData = z.infer<typeof pptGenerationDataSchema>;

export function emptyPptGenerationData(): PptGenerationData {
  return { resultFile: null };
}

export function normalizePptGenerationData(value: unknown): PptGenerationData {
  const parsed = pptGenerationDataSchema.safeParse(value);
  return parsed.success ? parsed.data : emptyPptGenerationData();
}

export function pptGenerationProgress(data: PptGenerationData) {
  return data.resultFile ? 90 : 0;
}

export const pptGenerationSubmissionSchema = pptGenerationDataSchema.superRefine((value, ctx) => {
  if (!value.resultFile) ctx.addIssue({ code: "custom", path: ["resultFile"], message: "请先上传 WorkBuddy 生成的 PPT 成果" });
});
