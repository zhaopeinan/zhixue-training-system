import { z, ZodError } from "zod";
import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq, inArray, or } from "drizzle-orm";
import { caseSubmissions, caseTemplates, classAccess, trainingCases, users, type TrainingCase, type User } from "@db/schema";
import { emptyTitleEvaluationData, normalizeTitleEvaluationData, titleEvaluationProgress, titleEvaluationSchema, titleEvaluationSubmissionSchema } from "@contracts/titleEvaluation";
import { isSubmissionLocked, stripCaseNumber } from "@contracts/cases";
import {
  emptyVideoAnimationData,
  normalizeVideoAnimationData,
  videoAnimationProgress,
  videoAnimationSubmissionSchema,
  VIDEO_MAX_FILE_SIZE,
  VIDEO_MIME_TYPE,
  type VideoAnimationData,
} from "@contracts/videoAnimation";
import {
  emptyPptGenerationData,
  normalizePptGenerationData,
  pptGenerationProgress,
  pptGenerationSubmissionSchema,
  PPT_MAX_FILE_SIZE,
  PPT_MIME_TYPE,
  type PptGenerationData,
} from "@contracts/pptGeneration";
import {
  emptyWorkbuddyArtifactData,
  isWorkbuddyArtifactCase,
  normalizeWorkbuddyArtifactData,
  workbuddyArtifactCaseTypeSchema,
  workbuddyArtifactProgress,
  workbuddyArtifactRequirements,
  workbuddyArtifactSubmissionSchema,
  type WorkbuddyArtifactData,
} from "@contracts/workbuddyArtifacts";
import {
  emptyMeetingMinutesData,
  MEETING_MINUTES_MAX_FILE_SIZE,
  MEETING_MINUTES_MIME_TYPE,
  meetingMinutesProgress,
  meetingMinutesSubmissionSchema,
  normalizeMeetingMinutesData,
  type MeetingMinutesData,
} from "@contracts/meetingMinutes";
import {
  deepResearchProgress,
  deepResearchSubmissionSchema,
  DEFAULT_WORKBUDDY_DOWNLOAD_URL,
  emptyDeepResearchData,
  normalizeDeepResearchData,
  type DeepResearchData,
} from "@contracts/deepResearch";
import { createRouter } from "./middleware";
import { adminQuery, authedQuery } from "./auth/procedures";
import { getAccessibleClass, hasClassAccess } from "./classRouter";
import { writeAuditLog } from "./lib/audit";
import { getDb } from "./queries/connection";
import { storage } from "./lib/storage";

async function assertClassMember(classId: number, user: User) {
  await getAccessibleClass(classId, user.role, { userId: user.id });
  if (!(await hasClassAccess(user.id, classId, user.role))) {
    throw new TRPCError({ code: "FORBIDDEN", message: "请先验证培训班访问密码" });
  }
}

async function getCaseForUser(caseId: number, user: User) {
  const [item] = await getDb().select().from(trainingCases).where(eq(trainingCases.id, caseId)).limit(1);
  if (!item || (user.role !== "admin" && item.status !== "active")) {
    throw new TRPCError({ code: "NOT_FOUND", message: "案例不存在或已归档" });
  }
  await assertClassMember(item.classId, user);
  return item;
}

function requireStudent(user: User) {
  if (user.role !== "user") throw new TRPCError({ code: "FORBIDDEN", message: "案例填写仅面向学员账号" });
}

function requireCaseType(item: TrainingCase, caseType: TrainingCase["caseType"]) {
  if (item.caseType !== caseType) throw new TRPCError({ code: "BAD_REQUEST", message: "当前案例不支持此操作" });
}

// A resubmission keeps the previous comment so the student can still read the
// feedback, but the review timestamp/author belong to the new pending review.
const clearReview = { reviewedAt: null, reviewedBy: null };

function emptyCaseData(caseType: TrainingCase["caseType"]) {
  if (caseType === "deep_research") return emptyDeepResearchData();
  if (caseType === "ppt_generation") return emptyPptGenerationData();
  if (caseType === "video_animation") return emptyVideoAnimationData();
  if (caseType === "meeting_minutes") return emptyMeetingMinutesData();
  if (isWorkbuddyArtifactCase(caseType)) return emptyWorkbuddyArtifactData();
  return emptyTitleEvaluationData();
}

function resultFileKey(caseType: TrainingCase["caseType"], data: unknown) {
  try {
    if (caseType === "deep_research") return normalizeDeepResearchData(data).resultFile?.fileKey ?? null;
    if (caseType === "ppt_generation") return normalizePptGenerationData(data).resultFile?.fileKey ?? null;
    if (caseType === "video_animation") return normalizeVideoAnimationData(data).resultFile?.fileKey ?? null;
    if (caseType === "meeting_minutes") return normalizeMeetingMinutesData(data).resultFile?.fileKey ?? null;
    if (isWorkbuddyArtifactCase(caseType)) return normalizeWorkbuddyArtifactData(data).resultFile?.fileKey ?? null;
    return null;
  } catch {
    return null;
  }
}

function normalizeCaseData(caseType: TrainingCase["caseType"], data: unknown) {
  if (caseType === "deep_research") return normalizeDeepResearchData(data);
  if (caseType === "ppt_generation") return normalizePptGenerationData(data);
  if (caseType === "video_animation") return normalizeVideoAnimationData(data);
  if (caseType === "meeting_minutes") return normalizeMeetingMinutesData(data);
  if (isWorkbuddyArtifactCase(caseType)) return normalizeWorkbuddyArtifactData(data);
  return normalizeTitleEvaluationData(data);
}

async function getResearchRecord(caseId: number, user: User, allowSubmitted = false) {
  requireStudent(user);
  const item = await getCaseForUser(caseId, user);
  requireCaseType(item, "deep_research");
  const [record] = await getDb().select().from(caseSubmissions).where(and(eq(caseSubmissions.caseId, item.id), eq(caseSubmissions.userId, user.id))).limit(1);
  if (!allowSubmitted && record && isSubmissionLocked(record.status)) throw new TRPCError({ code: "CONFLICT", message: "调研成果已正式提交，不能再修改" });
  return { item, record, data: normalizeDeepResearchData(record?.data ?? emptyDeepResearchData()) };
}

async function updateResearchRecord(recordId: number, data: DeepResearchData) {
  const now = new Date();
  const [result] = await getDb().update(caseSubmissions).set({
    data,
    progress: deepResearchProgress(data),
    updatedAt: now,
  }).where(and(eq(caseSubmissions.id, recordId), or(eq(caseSubmissions.status, "draft"), eq(caseSubmissions.status, "returned"))));
  if (!result.affectedRows) throw new TRPCError({ code: "CONFLICT", message: "调研成果已正式提交，不能再修改" });
  return { ok: true, data, progress: deepResearchProgress(data), savedAt: now };
}

async function getPptRecord(caseId: number, user: User, allowSubmitted = false) {
  requireStudent(user);
  const item = await getCaseForUser(caseId, user);
  requireCaseType(item, "ppt_generation");
  const [record] = await getDb().select().from(caseSubmissions).where(and(eq(caseSubmissions.caseId, item.id), eq(caseSubmissions.userId, user.id))).limit(1);
  if (!allowSubmitted && record && isSubmissionLocked(record.status)) throw new TRPCError({ code: "CONFLICT", message: "PPT 成果已正式提交，不能再修改" });
  return { item, record, data: normalizePptGenerationData(record?.data ?? emptyPptGenerationData()) };
}

async function updatePptRecord(recordId: number, data: PptGenerationData) {
  const now = new Date();
  const [result] = await getDb().update(caseSubmissions).set({
    data,
    progress: pptGenerationProgress(data),
    updatedAt: now,
  }).where(and(eq(caseSubmissions.id, recordId), or(eq(caseSubmissions.status, "draft"), eq(caseSubmissions.status, "returned"))));
  if (!result.affectedRows) throw new TRPCError({ code: "CONFLICT", message: "PPT 成果已正式提交，不能再修改" });
  return { ok: true, data, progress: pptGenerationProgress(data), savedAt: now };
}

async function getVideoRecord(caseId: number, user: User, allowSubmitted = false) {
  requireStudent(user);
  const item = await getCaseForUser(caseId, user);
  requireCaseType(item, "video_animation");
  const [record] = await getDb().select().from(caseSubmissions).where(and(eq(caseSubmissions.caseId, item.id), eq(caseSubmissions.userId, user.id))).limit(1);
  if (!allowSubmitted && record && isSubmissionLocked(record.status)) throw new TRPCError({ code: "CONFLICT", message: "视频成果已正式提交，不能再修改" });
  return { item, record, data: normalizeVideoAnimationData(record?.data ?? emptyVideoAnimationData()) };
}

async function updateVideoRecord(recordId: number, data: VideoAnimationData) {
  const now = new Date();
  const [result] = await getDb().update(caseSubmissions).set({
    data,
    progress: videoAnimationProgress(data),
    updatedAt: now,
  }).where(and(eq(caseSubmissions.id, recordId), or(eq(caseSubmissions.status, "draft"), eq(caseSubmissions.status, "returned"))));
  if (!result.affectedRows) throw new TRPCError({ code: "CONFLICT", message: "视频成果已正式提交，不能再修改" });
  return { ok: true, data, progress: videoAnimationProgress(data), savedAt: now };
}

async function getMeetingMinutesRecord(caseId: number, user: User, allowSubmitted = false) {
  requireStudent(user);
  const item = await getCaseForUser(caseId, user);
  requireCaseType(item, "meeting_minutes");
  const [record] = await getDb().select().from(caseSubmissions).where(and(eq(caseSubmissions.caseId, item.id), eq(caseSubmissions.userId, user.id))).limit(1);
  if (!allowSubmitted && record && isSubmissionLocked(record.status)) throw new TRPCError({ code: "CONFLICT", message: "会议纪要已正式提交，不能再修改" });
  return { item, record, data: normalizeMeetingMinutesData(record?.data ?? emptyMeetingMinutesData()) };
}

async function updateMeetingMinutesRecord(recordId: number, data: MeetingMinutesData) {
  const now = new Date();
  const [result] = await getDb().update(caseSubmissions).set({
    data,
    progress: meetingMinutesProgress(data),
    updatedAt: now,
  }).where(and(eq(caseSubmissions.id, recordId), or(eq(caseSubmissions.status, "draft"), eq(caseSubmissions.status, "returned"))));
  if (!result.affectedRows) throw new TRPCError({ code: "CONFLICT", message: "会议纪要已正式提交，不能再修改" });
  return { ok: true, data, progress: meetingMinutesProgress(data), savedAt: now };
}

async function getWorkbuddyArtifactRecord(caseId: number, user: User, allowSubmitted = false) {
  requireStudent(user);
  const item = await getCaseForUser(caseId, user);
  if (!isWorkbuddyArtifactCase(item.caseType)) throw new TRPCError({ code: "BAD_REQUEST", message: "当前案例不支持此操作" });
  const [record] = await getDb().select().from(caseSubmissions).where(and(eq(caseSubmissions.caseId, item.id), eq(caseSubmissions.userId, user.id))).limit(1);
  if (!allowSubmitted && record && isSubmissionLocked(record.status)) throw new TRPCError({ code: "CONFLICT", message: "成果已正式提交，不能再修改" });
  return { item, record, data: normalizeWorkbuddyArtifactData(record?.data ?? emptyWorkbuddyArtifactData()) };
}

async function updateWorkbuddyArtifactRecord(recordId: number, data: WorkbuddyArtifactData) {
  const now = new Date();
  const [result] = await getDb().update(caseSubmissions).set({ data, progress: workbuddyArtifactProgress(data), updatedAt: now }).where(and(eq(caseSubmissions.id, recordId), or(eq(caseSubmissions.status, "draft"), eq(caseSubmissions.status, "returned"))));
  if (!result.affectedRows) throw new TRPCError({ code: "CONFLICT", message: "成果已正式提交，不能再修改" });
  return { ok: true, data, progress: workbuddyArtifactProgress(data), savedAt: now };
}

function parseSubmission(data: unknown) {
  try {
    return titleEvaluationSubmissionSchema.parse(data);
  } catch (error) {
    if (error instanceof ZodError) {
      const first = error.issues[0];
      throw new TRPCError({ code: "BAD_REQUEST", message: `表单还有 ${error.issues.length} 项需要补全。${first ? `${first.path.join(" / ")}：${first.message}` : ""}` });
    }
    throw error;
  }
}

const caseFields = {
  title: z.string().trim().transform(stripCaseNumber).pipe(z.string().min(2, "案例名称至少 2 个字").max(100)),
  description: z.string().trim().max(1000).optional(),
  workbuddyDownloadUrl: z.string().trim().url("请输入完整的下载链接").max(2048).refine((value) => ["http:", "https:"].includes(new URL(value).protocol), "下载链接仅支持 http 或 https").optional(),
  dueAt: z.coerce.date().nullable().optional(),
};

export const caseRouter = createRouter({
  list: authedQuery.input(z.object({ classId: z.number().int().positive() })).query(async ({ ctx, input }) => {
    await assertClassMember(input.classId, ctx.user);
    const db = getDb();
    const rows = await db.select().from(trainingCases).where(eq(trainingCases.classId, input.classId)).orderBy(asc(trainingCases.sortOrder), asc(trainingCases.id));
    const caseNumbers = new Map(rows.map((item, index) => [item.id, index + 1]));
    const visible = ctx.user.role === "admin" ? rows : rows.filter((item) => item.status === "active");
    if (!visible.length) return [];
    const ids = visible.map((item) => item.id);
    const submissions = await db.select().from(caseSubmissions).where(ctx.user.role === "admin" ? inArray(caseSubmissions.caseId, ids) : and(inArray(caseSubmissions.caseId, ids), eq(caseSubmissions.userId, ctx.user.id)));
    return visible.map((item) => {
      const related = submissions.filter((submission) => submission.caseId === item.id);
      const own = related.find((submission) => submission.userId === ctx.user.id);
      return {
        id: item.id, classId: item.classId, caseType: item.caseType, title: item.title, description: item.description,
        workbuddyDownloadUrl: item.workbuddyDownloadUrl, sortOrder: item.sortOrder, dueAt: item.dueAt, caseNumber: caseNumbers.get(item.id) ?? 0, status: item.status, createdAt: item.createdAt, updatedAt: item.updatedAt,
        submissionStatus: own?.status ?? null, progress: own?.progress ?? 0, submittedAt: own?.submittedAt ?? null,
        submissionCount: ctx.user.role === "admin" ? related.length : undefined,
        submittedCount: ctx.user.role === "admin" ? related.filter((submission) => submission.status === "submitted" || submission.status === "reviewed").length : undefined,
      };
    });
  }),

  createMany: adminQuery.input(z.object({
    classId: z.number().int().positive(),
    cases: z.array(z.object({ templateId: z.number().int().positive(), caseType: z.enum(["title_evaluation", "deep_research", "ppt_generation", "video_animation", "meeting_minutes"]).or(workbuddyArtifactCaseTypeSchema), ...caseFields })).min(1, "请至少选择一个案例").max(20),
  })).mutation(async ({ ctx, input }) => {
    await getAccessibleClass(input.classId, ctx.user.role);
    const titles = input.cases.map((item) => item.title);
    if (new Set(titles).size !== titles.length) throw new TRPCError({ code: "CONFLICT", message: "本次添加的案例中存在同名案例" });
    const db = getDb();
    const templateIds = input.cases.map((item) => item.templateId);
    const templates = await db.select().from(caseTemplates).where(inArray(caseTemplates.id, templateIds));
    const templateById = new Map(templates.map((item) => [item.id, item]));
    for (const item of input.cases) {
      const template = templateById.get(item.templateId);
      if (!template || template.caseType !== item.caseType) throw new TRPCError({ code: "BAD_REQUEST", message: "通用案例信息已变化，请刷新后重新选择" });
    }
    const duplicates = await db.select({ title: trainingCases.title }).from(trainingCases).where(and(eq(trainingCases.classId, input.classId), inArray(trainingCases.title, titles)));
    if (duplicates.length) throw new TRPCError({ code: "CONFLICT", message: `当前班级已有同名案例：${duplicates.map((item) => item.title).join("、")}` });
    const [last] = await db.select({ sortOrder: trainingCases.sortOrder }).from(trainingCases).where(eq(trainingCases.classId, input.classId)).orderBy(desc(trainingCases.sortOrder), desc(trainingCases.id)).limit(1);
    const firstSortOrder = (last?.sortOrder ?? 0) + 1;
    await db.insert(trainingCases).values(input.cases.map((item, index) => ({
      classId: input.classId,
      templateId: item.templateId,
      caseType: item.caseType,
      title: item.title,
      description: item.description ?? "",
      workbuddyDownloadUrl: item.workbuddyDownloadUrl ?? templateById.get(item.templateId)?.workbuddyDownloadUrl ?? DEFAULT_WORKBUDDY_DOWNLOAD_URL,
      dueAt: item.dueAt ?? null,
      sortOrder: firstSortOrder + index,
      createdBy: ctx.user.id,
    })));
    return { count: input.cases.length };
  }),

  reorder: adminQuery.input(z.object({
    classId: z.number().int().positive(),
    caseIds: z.array(z.number().int().positive()).min(1).max(200).refine((ids) => new Set(ids).size === ids.length, "案例顺序中存在重复项"),
  })).mutation(async ({ ctx, input }) => {
    await getAccessibleClass(input.classId, ctx.user.role);
    const db = getDb();
    const existing = await db.select({ id: trainingCases.id }).from(trainingCases).where(eq(trainingCases.classId, input.classId));
    const existingIds = new Set(existing.map((item) => item.id));
    if (existing.length !== input.caseIds.length || input.caseIds.some((id) => !existingIds.has(id))) {
      throw new TRPCError({ code: "CONFLICT", message: "案例列表已变化，请刷新后重新排序" });
    }
    await db.transaction(async (tx) => {
      for (const [index, caseId] of input.caseIds.entries()) {
        await tx.update(trainingCases).set({ sortOrder: index + 1 }).where(and(eq(trainingCases.id, caseId), eq(trainingCases.classId, input.classId)));
      }
    });
    return { ok: true };
  }),

  update: adminQuery.input(z.object({ caseId: z.number().int().positive(), ...caseFields })).mutation(async ({ ctx, input }) => {
    const item = await getCaseForUser(input.caseId, ctx.user);
    const db = getDb();
    const [duplicate] = await db.select({ id: trainingCases.id }).from(trainingCases).where(and(eq(trainingCases.classId, item.classId), eq(trainingCases.title, input.title))).limit(1);
    if (duplicate && duplicate.id !== item.id) throw new TRPCError({ code: "CONFLICT", message: "当前班级已有同名案例" });
    await db.update(trainingCases).set({ title: input.title, description: input.description ?? "", workbuddyDownloadUrl: input.workbuddyDownloadUrl ?? item.workbuddyDownloadUrl, dueAt: input.dueAt === undefined ? item.dueAt : input.dueAt }).where(eq(trainingCases.id, item.id));
    return { ok: true };
  }),

  setStatus: adminQuery.input(z.object({ caseId: z.number().int().positive(), status: z.enum(["active", "archived"]) })).mutation(async ({ ctx, input }) => {
    const item = await getCaseForUser(input.caseId, ctx.user);
    await getDb().update(trainingCases).set({ status: input.status }).where(eq(trainingCases.id, item.id));
    return { ok: true };
  }),

  get: authedQuery.input(z.object({ caseId: z.number().int().positive() })).query(async ({ ctx, input }) => {
    const item = await getCaseForUser(input.caseId, ctx.user);
    const db = getDb();
    const ordered = await db.select({ id: trainingCases.id }).from(trainingCases).where(eq(trainingCases.classId, item.classId)).orderBy(asc(trainingCases.sortOrder), asc(trainingCases.id));
    const caseNumber = ordered.findIndex((entry) => entry.id === item.id) + 1;
    if (ctx.user.role === "admin") return { ...item, caseNumber, submission: null };
    const [submission] = await db.select().from(caseSubmissions).where(and(eq(caseSubmissions.caseId, item.id), eq(caseSubmissions.userId, ctx.user.id))).limit(1);
    return { ...item, caseNumber, submission: submission ? { ...submission, data: normalizeCaseData(item.caseType, submission.data) } : null };
  }),

  saveDraft: authedQuery.input(z.object({ caseId: z.number().int().positive(), data: titleEvaluationSchema })).mutation(async ({ ctx, input }) => {
    requireStudent(ctx.user);
    const item = await getCaseForUser(input.caseId, ctx.user);
    requireCaseType(item, "title_evaluation");
    const db = getDb();
    const [existing] = await db.select().from(caseSubmissions).where(and(eq(caseSubmissions.caseId, item.id), eq(caseSubmissions.userId, ctx.user.id))).limit(1);
    if (existing && isSubmissionLocked(existing.status)) throw new TRPCError({ code: "CONFLICT", message: "表单已正式提交，不能再修改" });
    const data = normalizeTitleEvaluationData(input.data);
    const progress = titleEvaluationProgress(data).percent;
    if (existing) {
      const [result] = await db.update(caseSubmissions).set({ data, progress, updatedAt: new Date() }).where(and(eq(caseSubmissions.id, existing.id), or(eq(caseSubmissions.status, "draft"), eq(caseSubmissions.status, "returned"))));
      if (!result.affectedRows) {
        const [current] = await db.select({ status: caseSubmissions.status }).from(caseSubmissions).where(eq(caseSubmissions.id, existing.id)).limit(1);
        if (current?.status !== "draft") throw new TRPCError({ code: "CONFLICT", message: "表单已正式提交，不能再修改" });
      }
    } else {
      await db.insert(caseSubmissions).values({ caseId: item.id, userId: ctx.user.id, data, progress, status: "draft" });
    }
    return { ok: true, progress, savedAt: new Date() };
  }),

  submit: authedQuery.input(z.object({ caseId: z.number().int().positive(), data: titleEvaluationSchema })).mutation(async ({ ctx, input }) => {
    requireStudent(ctx.user);
    const item = await getCaseForUser(input.caseId, ctx.user);
    requireCaseType(item, "title_evaluation");
    const data = parseSubmission(input.data);
    const db = getDb();
    const [existing] = await db.select().from(caseSubmissions).where(and(eq(caseSubmissions.caseId, item.id), eq(caseSubmissions.userId, ctx.user.id))).limit(1);
    if (existing && isSubmissionLocked(existing.status)) throw new TRPCError({ code: "CONFLICT", message: "表单已正式提交，不能重复提交" });
    const now = new Date();
    if (existing) {
      const [result] = await db.update(caseSubmissions).set({ data, status: "submitted", progress: 100, submittedAt: now, ...clearReview, updatedAt: now }).where(and(eq(caseSubmissions.id, existing.id), or(eq(caseSubmissions.status, "draft"), eq(caseSubmissions.status, "returned"))));
      if (!result.affectedRows) throw new TRPCError({ code: "CONFLICT", message: "表单已正式提交，不能重复提交" });
    } else {
      await db.insert(caseSubmissions).values({ caseId: item.id, userId: ctx.user.id, data, status: "submitted", progress: 100, submittedAt: now });
    }
    return { ok: true, submittedAt: now };
  }),

  uploadResearchResult: authedQuery.input(z.object({
    caseId: z.number().int().positive(),
    fileName: z.string().min(1).max(255),
    contentBase64: z.string().min(1).max(28_000_000),
  })).mutation(async ({ ctx, input }) => {
    const { item, record, data: previous } = await getResearchRecord(input.caseId, ctx.user);
    if (!/\.docx$/i.test(input.fileName)) throw new TRPCError({ code: "BAD_REQUEST", message: "请上传 .docx 格式的 Word 调研报告" });
    const bytes = Buffer.from(input.contentBase64, "base64");
    if (!bytes.length || bytes.length > 20 * 1024 * 1024) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "Word 文件不能为空，且不能超过 20MB" });
    }
    if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b || bytes[2] !== 0x03 || bytes[3] !== 0x04) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "文件内容不是有效的 .docx 文档" });
    }
    // eslint-disable-next-line no-control-regex
    const safeName = (input.fileName.split(/[\\/]/).pop()?.replace(/[\x00-\x1f]/g, "").trim() || "调研报告.docx").slice(0, 180);
    const saved = await storage.uploadFile({
      fileContent: new Uint8Array(bytes),
      fileName: `case-results/${item.id}/${ctx.user.id}/${safeName}`,
      contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
    const resultFile = {
      fileKey: saved.key,
      fileName: safeName,
      fileSize: bytes.length,
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      uploadedAt: new Date().toISOString(),
    };
    const data: DeepResearchData = { ...previous, resultFile };
    try {
      if (record) await updateResearchRecord(record.id, data);
      else {
        await getDb().insert(caseSubmissions).values({
          caseId: item.id,
          userId: ctx.user.id,
          data,
          progress: deepResearchProgress(data),
          status: "draft",
        });
      }
    } catch (error) {
      await storage.deleteFile({ fileKey: saved.key }).catch(() => undefined);
      throw error;
    }
    if (previous.resultFile && previous.resultFile.fileKey !== saved.key) {
      await storage.deleteFile({ fileKey: previous.resultFile.fileKey }).catch(() => undefined);
    }
    return { ok: true, data, progress: deepResearchProgress(data), savedAt: new Date() };
  }),

  downloadResearchResult: authedQuery.input(z.object({
    caseId: z.number().int().positive(),
    submissionId: z.number().int().positive().optional(),
  })).query(async ({ ctx, input }) => {
    let data: DeepResearchData;
    if (ctx.user.role === "admin") {
      if (!input.submissionId) throw new TRPCError({ code: "BAD_REQUEST", message: "缺少学员提交记录编号" });
      const [record] = await getDb().select().from(caseSubmissions).where(eq(caseSubmissions.id, input.submissionId)).limit(1);
      if (!record || record.caseId !== input.caseId) throw new TRPCError({ code: "NOT_FOUND", message: "提交记录不存在" });
      await getCaseForUser(record.caseId, ctx.user);
      data = normalizeDeepResearchData(record.data);
    } else {
      data = (await getResearchRecord(input.caseId, ctx.user, true)).data;
    }
    if (!data.resultFile) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "尚未上传 Word 调研报告" });
    const result = await storage.getPresignedUrl({ key: data.resultFile.fileKey, download: true });
    return { url: result.url, fileName: data.resultFile.fileName };
  }),

  submitResearch: authedQuery.input(z.object({ caseId: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
    const { record, data } = await getResearchRecord(input.caseId, ctx.user);
    if (!record) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "尚未上传可提交的调研成果" });
    const valid = deepResearchSubmissionSchema.safeParse(data);
    if (!valid.success) throw new TRPCError({ code: "BAD_REQUEST", message: valid.error.issues[0]?.message ?? "请先上传 Word 调研报告" });
    const now = new Date();
    const [result] = await getDb().update(caseSubmissions).set({
      data: valid.data,
      progress: 100,
      status: "submitted",
      submittedAt: now,
      ...clearReview,
      updatedAt: now,
    }).where(and(eq(caseSubmissions.id, record.id), or(eq(caseSubmissions.status, "draft"), eq(caseSubmissions.status, "returned"))));
    if (!result.affectedRows) throw new TRPCError({ code: "CONFLICT", message: "调研成果已正式提交，不能重复提交" });
    return { ok: true, submittedAt: now };
  }),

  uploadPptResult: authedQuery.input(z.object({
    caseId: z.number().int().positive(),
    fileName: z.string().min(1).max(255),
    contentBase64: z.string().min(1).max(42_000_000),
  })).mutation(async ({ ctx, input }) => {
    const { item, record, data: previous } = await getPptRecord(input.caseId, ctx.user);
    if (!/\.pptx$/i.test(input.fileName)) throw new TRPCError({ code: "BAD_REQUEST", message: "请上传 .pptx 格式的 PPT 成果" });
    const bytes = Buffer.from(input.contentBase64, "base64");
    if (!bytes.length || bytes.length > PPT_MAX_FILE_SIZE) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "PPT 文件不能为空，且不能超过 30MB" });
    }
    if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b || bytes[2] !== 0x03 || bytes[3] !== 0x04) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "文件内容不是有效的 .pptx 演示文稿" });
    }
    // eslint-disable-next-line no-control-regex
    const safeName = (input.fileName.split(/[\\/]/).pop()?.replace(/[\x00-\x1f]/g, "").trim() || "调研报告汇报.pptx").slice(0, 180);
    const saved = await storage.uploadFile({
      fileContent: new Uint8Array(bytes),
      fileName: `case-results/${item.id}/${ctx.user.id}/${safeName}`,
      contentType: PPT_MIME_TYPE,
    });
    const resultFile = {
      fileKey: saved.key,
      fileName: safeName,
      fileSize: bytes.length,
      mimeType: PPT_MIME_TYPE,
      uploadedAt: new Date().toISOString(),
    };
    const data: PptGenerationData = { resultFile };
    try {
      if (record) await updatePptRecord(record.id, data);
      else {
        await getDb().insert(caseSubmissions).values({
          caseId: item.id,
          userId: ctx.user.id,
          data,
          progress: pptGenerationProgress(data),
          status: "draft",
        });
      }
    } catch (error) {
      await storage.deleteFile({ fileKey: saved.key }).catch(() => undefined);
      throw error;
    }
    if (previous.resultFile && previous.resultFile.fileKey !== saved.key) {
      await storage.deleteFile({ fileKey: previous.resultFile.fileKey }).catch(() => undefined);
    }
    return { ok: true, data, progress: pptGenerationProgress(data), savedAt: new Date() };
  }),

  downloadPptResult: authedQuery.input(z.object({
    caseId: z.number().int().positive(),
    submissionId: z.number().int().positive().optional(),
  })).query(async ({ ctx, input }) => {
    let data: PptGenerationData;
    if (ctx.user.role === "admin") {
      if (!input.submissionId) throw new TRPCError({ code: "BAD_REQUEST", message: "缺少学员提交记录编号" });
      const [record] = await getDb().select().from(caseSubmissions).where(eq(caseSubmissions.id, input.submissionId)).limit(1);
      if (!record || record.caseId !== input.caseId) throw new TRPCError({ code: "NOT_FOUND", message: "提交记录不存在" });
      await getCaseForUser(record.caseId, ctx.user);
      data = normalizePptGenerationData(record.data);
    } else {
      data = (await getPptRecord(input.caseId, ctx.user, true)).data;
    }
    if (!data.resultFile) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "尚未上传 PPT 成果" });
    const result = await storage.getPresignedUrl({ key: data.resultFile.fileKey, download: true });
    return { url: result.url, fileName: data.resultFile.fileName };
  }),

  submitPpt: authedQuery.input(z.object({ caseId: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
    const { record, data } = await getPptRecord(input.caseId, ctx.user);
    if (!record) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "尚未上传可提交的 PPT 成果" });
    const valid = pptGenerationSubmissionSchema.safeParse(data);
    if (!valid.success) throw new TRPCError({ code: "BAD_REQUEST", message: valid.error.issues[0]?.message ?? "请先上传 PPT 成果" });
    const now = new Date();
    const [result] = await getDb().update(caseSubmissions).set({
      data: valid.data,
      progress: 100,
      status: "submitted",
      submittedAt: now,
      ...clearReview,
      updatedAt: now,
    }).where(and(eq(caseSubmissions.id, record.id), or(eq(caseSubmissions.status, "draft"), eq(caseSubmissions.status, "returned"))));
    if (!result.affectedRows) throw new TRPCError({ code: "CONFLICT", message: "PPT 成果已正式提交，不能重复提交" });
    return { ok: true, submittedAt: now };
  }),

  uploadVideoResult: authedQuery.input(z.object({
    caseId: z.number().int().positive(),
    fileName: z.string().min(1).max(255),
    contentBase64: z.string().min(1).max(140_000_000),
  })).mutation(async ({ ctx, input }) => {
    const { item, record, data: previous } = await getVideoRecord(input.caseId, ctx.user);
    if (!/\.mp4$/i.test(input.fileName)) throw new TRPCError({ code: "BAD_REQUEST", message: "请上传 .mp4 格式的讲解动画视频" });
    const bytes = Buffer.from(input.contentBase64, "base64");
    if (!bytes.length || bytes.length > VIDEO_MAX_FILE_SIZE) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "视频文件不能为空，且不能超过 100MB" });
    }
    if (bytes.length < 12 || bytes.toString("ascii", 4, 8) !== "ftyp") {
      throw new TRPCError({ code: "BAD_REQUEST", message: "文件内容不是有效的 .mp4 视频" });
    }
    // eslint-disable-next-line no-control-regex
    const safeName = (input.fileName.split(/[\\/]/).pop()?.replace(/[\x00-\x1f]/g, "").trim() || "讲解动画视频.mp4").slice(0, 180);
    const saved = await storage.uploadFile({
      fileContent: new Uint8Array(bytes),
      fileName: `case-results/${item.id}/${ctx.user.id}/${safeName}`,
      contentType: VIDEO_MIME_TYPE,
    });
    const resultFile = {
      fileKey: saved.key,
      fileName: safeName,
      fileSize: bytes.length,
      mimeType: VIDEO_MIME_TYPE,
      uploadedAt: new Date().toISOString(),
    };
    const data: VideoAnimationData = { resultFile };
    try {
      if (record) await updateVideoRecord(record.id, data);
      else {
        await getDb().insert(caseSubmissions).values({
          caseId: item.id,
          userId: ctx.user.id,
          data,
          progress: videoAnimationProgress(data),
          status: "draft",
        });
      }
    } catch (error) {
      await storage.deleteFile({ fileKey: saved.key }).catch(() => undefined);
      throw error;
    }
    if (previous.resultFile && previous.resultFile.fileKey !== saved.key) {
      await storage.deleteFile({ fileKey: previous.resultFile.fileKey }).catch(() => undefined);
    }
    return { ok: true, data, progress: videoAnimationProgress(data), savedAt: new Date() };
  }),

  downloadVideoResult: authedQuery.input(z.object({
    caseId: z.number().int().positive(),
    submissionId: z.number().int().positive().optional(),
  })).query(async ({ ctx, input }) => {
    let data: VideoAnimationData;
    if (ctx.user.role === "admin") {
      if (!input.submissionId) throw new TRPCError({ code: "BAD_REQUEST", message: "缺少学员提交记录编号" });
      const [record] = await getDb().select().from(caseSubmissions).where(eq(caseSubmissions.id, input.submissionId)).limit(1);
      if (!record || record.caseId !== input.caseId) throw new TRPCError({ code: "NOT_FOUND", message: "提交记录不存在" });
      await getCaseForUser(record.caseId, ctx.user);
      data = normalizeVideoAnimationData(record.data);
    } else {
      data = (await getVideoRecord(input.caseId, ctx.user, true)).data;
    }
    if (!data.resultFile) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "尚未上传讲解动画视频" });
    const result = await storage.getPresignedUrl({ key: data.resultFile.fileKey, download: true });
    return { url: result.url, fileName: data.resultFile.fileName };
  }),

  submitVideo: authedQuery.input(z.object({ caseId: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
    const { record, data } = await getVideoRecord(input.caseId, ctx.user);
    if (!record) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "尚未上传可提交的视频成果" });
    const valid = videoAnimationSubmissionSchema.safeParse(data);
    if (!valid.success) throw new TRPCError({ code: "BAD_REQUEST", message: valid.error.issues[0]?.message ?? "请先上传视频成果" });
    const now = new Date();
    const [result] = await getDb().update(caseSubmissions).set({
      data: valid.data,
      progress: 100,
      status: "submitted",
      submittedAt: now,
      ...clearReview,
      updatedAt: now,
    }).where(and(eq(caseSubmissions.id, record.id), or(eq(caseSubmissions.status, "draft"), eq(caseSubmissions.status, "returned"))));
    if (!result.affectedRows) throw new TRPCError({ code: "CONFLICT", message: "视频成果已正式提交，不能重复提交" });
    return { ok: true, submittedAt: now };
  }),

  uploadMeetingMinutesResult: authedQuery.input(z.object({
    caseId: z.number().int().positive(),
    fileName: z.string().min(1).max(255),
    contentBase64: z.string().min(1).max(28_000_000),
  })).mutation(async ({ ctx, input }) => {
    const { item, record, data: previous } = await getMeetingMinutesRecord(input.caseId, ctx.user);
    if (!/\.docx$/i.test(input.fileName)) throw new TRPCError({ code: "BAD_REQUEST", message: "请上传 .docx 格式的 Word 会议纪要" });
    const bytes = Buffer.from(input.contentBase64, "base64");
    if (!bytes.length || bytes.length > MEETING_MINUTES_MAX_FILE_SIZE) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "Word 文件不能为空，且不能超过 20MB" });
    }
    if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b || bytes[2] !== 0x03 || bytes[3] !== 0x04) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "文件内容不是有效的 .docx 文档" });
    }
    // eslint-disable-next-line no-control-regex
    const safeName = (input.fileName.split(/[\\/]/).pop()?.replace(/[\x00-\x1f]/g, "").trim() || "会议纪要.docx").slice(0, 180);
    const saved = await storage.uploadFile({
      fileContent: new Uint8Array(bytes),
      fileName: `case-results/${item.id}/${ctx.user.id}/${safeName}`,
      contentType: MEETING_MINUTES_MIME_TYPE,
    });
    const resultFile = {
      fileKey: saved.key,
      fileName: safeName,
      fileSize: bytes.length,
      mimeType: MEETING_MINUTES_MIME_TYPE,
      uploadedAt: new Date().toISOString(),
    };
    const data: MeetingMinutesData = { resultFile };
    try {
      if (record) await updateMeetingMinutesRecord(record.id, data);
      else {
        await getDb().insert(caseSubmissions).values({
          caseId: item.id,
          userId: ctx.user.id,
          data,
          progress: meetingMinutesProgress(data),
          status: "draft",
        });
      }
    } catch (error) {
      await storage.deleteFile({ fileKey: saved.key }).catch(() => undefined);
      throw error;
    }
    if (previous.resultFile && previous.resultFile.fileKey !== saved.key) {
      await storage.deleteFile({ fileKey: previous.resultFile.fileKey }).catch(() => undefined);
    }
    return { ok: true, data, progress: meetingMinutesProgress(data), savedAt: new Date() };
  }),

  downloadMeetingMinutesResult: authedQuery.input(z.object({
    caseId: z.number().int().positive(),
    submissionId: z.number().int().positive().optional(),
  })).query(async ({ ctx, input }) => {
    let data: MeetingMinutesData;
    if (ctx.user.role === "admin") {
      if (!input.submissionId) throw new TRPCError({ code: "BAD_REQUEST", message: "缺少学员提交记录编号" });
      const [record] = await getDb().select().from(caseSubmissions).where(eq(caseSubmissions.id, input.submissionId)).limit(1);
      if (!record || record.caseId !== input.caseId) throw new TRPCError({ code: "NOT_FOUND", message: "提交记录不存在" });
      await getCaseForUser(record.caseId, ctx.user);
      data = normalizeMeetingMinutesData(record.data);
    } else {
      data = (await getMeetingMinutesRecord(input.caseId, ctx.user, true)).data;
    }
    if (!data.resultFile) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "尚未上传 Word 会议纪要" });
    const result = await storage.getPresignedUrl({ key: data.resultFile.fileKey, download: true });
    return { url: result.url, fileName: data.resultFile.fileName };
  }),

  submitMeetingMinutes: authedQuery.input(z.object({ caseId: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
    const { record, data } = await getMeetingMinutesRecord(input.caseId, ctx.user);
    if (!record) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "尚未上传可提交的会议纪要" });
    const valid = meetingMinutesSubmissionSchema.safeParse(data);
    if (!valid.success) throw new TRPCError({ code: "BAD_REQUEST", message: valid.error.issues[0]?.message ?? "请先上传 Word 会议纪要" });
    const now = new Date();
    const [result] = await getDb().update(caseSubmissions).set({
      data: valid.data,
      progress: 100,
      status: "submitted",
      submittedAt: now,
      ...clearReview,
      updatedAt: now,
    }).where(and(eq(caseSubmissions.id, record.id), or(eq(caseSubmissions.status, "draft"), eq(caseSubmissions.status, "returned"))));
    if (!result.affectedRows) throw new TRPCError({ code: "CONFLICT", message: "会议纪要已正式提交，不能重复提交" });
    return { ok: true, submittedAt: now };
  }),

  uploadWorkbuddyArtifact: authedQuery.input(z.object({
    caseId: z.number().int().positive(),
    caseType: workbuddyArtifactCaseTypeSchema,
    fileName: z.string().min(1).max(255),
    contentBase64: z.string().min(1).max(70_000_000),
  })).mutation(async ({ ctx, input }) => {
    const { item, record, data: previous } = await getWorkbuddyArtifactRecord(input.caseId, ctx.user);
    if (input.caseType !== item.caseType) throw new TRPCError({ code: "BAD_REQUEST", message: "成果类型与当前案例不一致" });
    const requirements = workbuddyArtifactRequirements[item.caseType];
    const extension = requirements.extensions.find((value) => input.fileName.toLowerCase().endsWith(value));
    if (!extension) throw new TRPCError({ code: "BAD_REQUEST", message: `请上传 ${requirements.extensions.join("、")} 格式的成果文件` });
    const bytes = Buffer.from(input.contentBase64, "base64");
    if (!bytes.length || bytes.length > requirements.maxFileSize) throw new TRPCError({ code: "BAD_REQUEST", message: `成果文件不能为空，且不能超过 ${Math.round(requirements.maxFileSize / 1024 / 1024)}MB` });
    const isZip = bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
    const isPng = bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
    const isJpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    if (([".docx", ".zip"].includes(extension) && !isZip) || (extension === ".png" && !isPng) || ([".jpg", ".jpeg"].includes(extension) && !isJpeg)) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "文件内容与所选格式不一致，请重新导出后再上传" });
    }
    // eslint-disable-next-line no-control-regex
    const safeName = (input.fileName.split(/[\\/]/).pop()?.replace(/[\x00-\x1f]/g, "").trim() || `WorkBuddy成果${extension}`).slice(0, 180);
    const contentType = requirements.mimeTypes[requirements.extensions.indexOf(extension)];
    const saved = await storage.uploadFile({ fileContent: new Uint8Array(bytes), fileName: `case-results/${item.id}/${ctx.user.id}/${safeName}`, contentType });
    const resultFile = { fileKey: saved.key, fileName: safeName, fileSize: bytes.length, mimeType: contentType, uploadedAt: new Date().toISOString() };
    const data: WorkbuddyArtifactData = { resultFile };
    try {
      if (record) await updateWorkbuddyArtifactRecord(record.id, data);
      else await getDb().insert(caseSubmissions).values({ caseId: item.id, userId: ctx.user.id, data, progress: workbuddyArtifactProgress(data), status: "draft" });
    } catch (error) {
      await storage.deleteFile({ fileKey: saved.key }).catch(() => undefined);
      throw error;
    }
    if (previous.resultFile && previous.resultFile.fileKey !== saved.key) await storage.deleteFile({ fileKey: previous.resultFile.fileKey }).catch(() => undefined);
    return { ok: true, data, progress: workbuddyArtifactProgress(data), savedAt: new Date() };
  }),

  downloadWorkbuddyArtifact: authedQuery.input(z.object({
    caseId: z.number().int().positive(),
    submissionId: z.number().int().positive().optional(),
  })).query(async ({ ctx, input }) => {
    let data: WorkbuddyArtifactData;
    if (ctx.user.role === "admin") {
      if (!input.submissionId) throw new TRPCError({ code: "BAD_REQUEST", message: "缺少学员提交记录编号" });
      const [record] = await getDb().select().from(caseSubmissions).where(eq(caseSubmissions.id, input.submissionId)).limit(1);
      if (!record || record.caseId !== input.caseId) throw new TRPCError({ code: "NOT_FOUND", message: "提交记录不存在" });
      await getCaseForUser(record.caseId, ctx.user);
      data = normalizeWorkbuddyArtifactData(record.data);
    } else data = (await getWorkbuddyArtifactRecord(input.caseId, ctx.user, true)).data;
    if (!data.resultFile) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "尚未上传成果文件" });
    const result = await storage.getPresignedUrl({ key: data.resultFile.fileKey, download: true });
    return { url: result.url, fileName: data.resultFile.fileName };
  }),

  submitWorkbuddyArtifact: authedQuery.input(z.object({ caseId: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
    const { record, data } = await getWorkbuddyArtifactRecord(input.caseId, ctx.user);
    if (!record) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "尚未上传可提交的成果" });
    const valid = workbuddyArtifactSubmissionSchema.safeParse(data);
    if (!valid.success) throw new TRPCError({ code: "BAD_REQUEST", message: valid.error.issues[0]?.message ?? "请先上传成果文件" });
    const now = new Date();
    const [result] = await getDb().update(caseSubmissions).set({ data: valid.data, progress: 100, status: "submitted", submittedAt: now, ...clearReview, updatedAt: now }).where(and(eq(caseSubmissions.id, record.id), or(eq(caseSubmissions.status, "draft"), eq(caseSubmissions.status, "returned"))));
    if (!result.affectedRows) throw new TRPCError({ code: "CONFLICT", message: "成果已正式提交，不能重复提交" });
    return { ok: true, submittedAt: now };
  }),

  submissions: adminQuery.input(z.object({ caseId: z.number().int().positive() })).query(async ({ ctx, input }) => {
    const item = await getCaseForUser(input.caseId, ctx.user);
    const rows = await getDb().select({
      userId: users.id, name: users.name, username: users.username, phone: users.phone, userStatus: users.status,
      submissionId: caseSubmissions.id, status: caseSubmissions.status, progress: caseSubmissions.progress,
      submittedAt: caseSubmissions.submittedAt, updatedAt: caseSubmissions.updatedAt,
      reviewComment: caseSubmissions.reviewComment, reviewedAt: caseSubmissions.reviewedAt,
    }).from(classAccess)
      .innerJoin(users, eq(classAccess.userId, users.id))
      .leftJoin(caseSubmissions, and(eq(caseSubmissions.caseId, item.id), eq(caseSubmissions.userId, users.id)))
      .where(and(eq(classAccess.classId, item.classId), eq(users.role, "user")))
      .orderBy(desc(caseSubmissions.submittedAt), asc(users.id));
    return rows;
  }),

  reviewSubmission: adminQuery
    .input(z.object({
      submissionId: z.number().int().positive(),
      decision: z.enum(["approved", "returned", "cleared"]),
      comment: z.string().trim().max(2000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const [row] = await db
        .select({ submission: caseSubmissions, classId: trainingCases.classId, caseType: trainingCases.caseType })
        .from(caseSubmissions)
        .innerJoin(trainingCases, eq(caseSubmissions.caseId, trainingCases.id))
        .where(eq(caseSubmissions.id, input.submissionId))
        .limit(1);
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "提交记录不存在" });
      await getAccessibleClass(row.classId, "admin");
      if (row.submission.status !== "submitted") {
        throw new TRPCError({ code: "CONFLICT", message: "该提交当前不在待复核状态" });
      }
      const comment = input.comment?.trim() ?? "";
      if (input.decision !== "approved" && !comment) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "驳回或清空时请填写修改意见" });
      }
      const clearing = input.decision === "cleared";
      const nextStatus = input.decision === "approved" ? "reviewed" : "returned";
      const now = new Date();
      const fileKey = clearing ? resultFileKey(row.caseType, row.submission.data) : null;
      const [result] = await db.update(caseSubmissions).set({
        status: nextStatus,
        reviewComment: comment || null,
        reviewedAt: now,
        reviewedBy: ctx.user.id,
        updatedAt: now,
        ...(clearing ? { data: emptyCaseData(row.caseType), progress: 0, submittedAt: null } : {}),
      }).where(and(eq(caseSubmissions.id, input.submissionId), eq(caseSubmissions.status, "submitted")));
      if (!result.affectedRows) throw new TRPCError({ code: "CONFLICT", message: "提交记录已变化，请刷新后重试" });
      if (fileKey) await storage.deleteFile({ fileKey }).catch(() => undefined);
      await writeAuditLog({
        actorId: ctx.user.id,
        action: "submission.review",
        targetType: "submission",
        targetId: input.submissionId,
        detail: nextStatus === "reviewed" ? "复核通过" : clearing ? `清空并驳回：${comment.slice(0, 300)}` : `驳回（保留内容）：${comment.slice(0, 300)}`,
      });
      return { ok: true, status: nextStatus, reviewedAt: now, cleared: clearing };
    }),

  submissionDetail: adminQuery.input(z.object({ submissionId: z.number().int().positive() })).query(async ({ input }) => {
    const [submission] = await getDb().select({ submission: caseSubmissions, trainingCase: trainingCases, user: users }).from(caseSubmissions)
      .innerJoin(trainingCases, eq(caseSubmissions.caseId, trainingCases.id))
      .innerJoin(users, eq(caseSubmissions.userId, users.id))
      .where(eq(caseSubmissions.id, input.submissionId)).limit(1);
    if (!submission) throw new TRPCError({ code: "NOT_FOUND", message: "填写记录不存在" });
    return {
      id: submission.submission.id, caseId: submission.submission.caseId, classId: submission.trainingCase.classId,
      caseType: submission.trainingCase.caseType,
      status: submission.submission.status, progress: submission.submission.progress, data: normalizeCaseData(submission.trainingCase.caseType, submission.submission.data),
      submittedAt: submission.submission.submittedAt, updatedAt: submission.submission.updatedAt,
      reviewComment: submission.submission.reviewComment, reviewedAt: submission.submission.reviewedAt, reviewedBy: submission.submission.reviewedBy,
      userName: submission.user.name, username: submission.user.username,
    };
  }),
});
