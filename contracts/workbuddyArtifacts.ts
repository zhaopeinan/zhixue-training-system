import { z } from "zod";
import { researchResultFileSchema } from "./deepResearch";

export const workbuddyArtifactCaseTypes = [
  "official_document",
  "onboarding_plan",
  "recruitment_poster",
  "resume_screening",
  "portfolio_website",
  "visual_explainer",
  "custom_skill_expert",
] as const;

export type WorkbuddyArtifactCaseType = typeof workbuddyArtifactCaseTypes[number];

export const workbuddyArtifactCaseTypeSchema = z.enum(workbuddyArtifactCaseTypes);

export function isWorkbuddyArtifactCase(value: string): value is WorkbuddyArtifactCaseType {
  return workbuddyArtifactCaseTypes.includes(value as WorkbuddyArtifactCaseType);
}

export const workbuddyArtifactRequirements: Record<WorkbuddyArtifactCaseType, {
  extensions: string[];
  maxFileSize: number;
  mimeTypes: string[];
}> = {
  official_document: { extensions: [".docx"], maxFileSize: 20 * 1024 * 1024, mimeTypes: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"] },
  onboarding_plan: { extensions: [".zip"], maxFileSize: 20 * 1024 * 1024, mimeTypes: ["application/zip", "application/x-zip-compressed"] },
  recruitment_poster: { extensions: [".zip"], maxFileSize: 30 * 1024 * 1024, mimeTypes: ["application/zip", "application/x-zip-compressed"] },
  resume_screening: { extensions: [".zip"], maxFileSize: 30 * 1024 * 1024, mimeTypes: ["application/zip", "application/x-zip-compressed"] },
  portfolio_website: { extensions: [".zip"], maxFileSize: 20 * 1024 * 1024, mimeTypes: ["application/zip", "application/x-zip-compressed"] },
  visual_explainer: { extensions: [".png", ".jpg", ".jpeg", ".zip"], maxFileSize: 20 * 1024 * 1024, mimeTypes: ["image/png", "image/jpeg", "application/zip", "application/x-zip-compressed"] },
  custom_skill_expert: { extensions: [".zip"], maxFileSize: 50 * 1024 * 1024, mimeTypes: ["application/zip", "application/x-zip-compressed"] },
};

export const workbuddyArtifactDataSchema = z.object({
  resultFile: researchResultFileSchema.extend({
    fileSize: z.number().int().positive().max(50 * 1024 * 1024),
  }).nullable().default(null),
});

export type WorkbuddyArtifactData = z.infer<typeof workbuddyArtifactDataSchema>;

export function emptyWorkbuddyArtifactData(): WorkbuddyArtifactData {
  return { resultFile: null };
}

export function normalizeWorkbuddyArtifactData(value: unknown): WorkbuddyArtifactData {
  const parsed = workbuddyArtifactDataSchema.safeParse(value);
  return parsed.success ? parsed.data : emptyWorkbuddyArtifactData();
}

export function workbuddyArtifactProgress(data: WorkbuddyArtifactData) {
  return data.resultFile ? 90 : 0;
}

export const workbuddyArtifactSubmissionSchema = workbuddyArtifactDataSchema.superRefine((value, ctx) => {
  if (!value.resultFile) ctx.addIssue({ code: "custom", path: ["resultFile"], message: "请先上传 WorkBuddy 生成的成果文件" });
});
