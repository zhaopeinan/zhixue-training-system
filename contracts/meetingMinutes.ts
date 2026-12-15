import { z } from "zod";
import { researchResultFileSchema } from "./deepResearch";

export const MEETING_MINUTES_MAX_FILE_SIZE = 20 * 1024 * 1024;
export const MEETING_MINUTES_MIME_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export const meetingMinutesDataSchema = z.object({
  resultFile: researchResultFileSchema.extend({
    fileSize: z.number().int().positive().max(MEETING_MINUTES_MAX_FILE_SIZE),
  }).nullable().default(null),
});

export type MeetingMinutesData = z.infer<typeof meetingMinutesDataSchema>;

export function emptyMeetingMinutesData(): MeetingMinutesData {
  return { resultFile: null };
}

export function normalizeMeetingMinutesData(value: unknown): MeetingMinutesData {
  const parsed = meetingMinutesDataSchema.safeParse(value);
  return parsed.success ? parsed.data : emptyMeetingMinutesData();
}

export function meetingMinutesProgress(data: MeetingMinutesData) {
  return data.resultFile ? 90 : 0;
}

export const meetingMinutesSubmissionSchema = meetingMinutesDataSchema.superRefine((value, ctx) => {
  if (!value.resultFile) ctx.addIssue({ code: "custom", path: ["resultFile"], message: "请先上传 WorkBuddy 生成的 Word 会议纪要" });
});
