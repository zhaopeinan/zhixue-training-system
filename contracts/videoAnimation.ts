import { z } from "zod";
import { researchResultFileSchema } from "./deepResearch";

export const VIDEO_MAX_FILE_SIZE = 100 * 1024 * 1024;
export const VIDEO_MIME_TYPE = "video/mp4";

export const videoAnimationDataSchema = z.object({
  resultFile: researchResultFileSchema.extend({
    fileSize: z.number().int().positive().max(VIDEO_MAX_FILE_SIZE),
  }).nullable().default(null),
});

export type VideoAnimationData = z.infer<typeof videoAnimationDataSchema>;

export function emptyVideoAnimationData(): VideoAnimationData {
  return { resultFile: null };
}

export function normalizeVideoAnimationData(value: unknown): VideoAnimationData {
  const parsed = videoAnimationDataSchema.safeParse(value);
  return parsed.success ? parsed.data : emptyVideoAnimationData();
}

export function videoAnimationProgress(data: VideoAnimationData) {
  return data.resultFile ? 90 : 0;
}

export const videoAnimationSubmissionSchema = videoAnimationDataSchema.superRefine((value, ctx) => {
  if (!value.resultFile) ctx.addIssue({ code: "custom", path: ["resultFile"], message: "请先上传 WorkBuddy 生成的讲解动画视频" });
});
