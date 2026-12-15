import { z } from "zod";

const text = (max = 200) => z.string().trim().max(max);
const longText = text(3000);
const row = <T extends z.ZodRawShape>(shape: T) => z.object(shape);

export const educationSchema = row({
  startDate: text(20), endDate: text(20), school: text(120), major: text(100),
  education: text(30), degree: text(30), studyMode: text(30), certificateNo: text(80), overseas: text(20),
});
export const workHistorySchema = row({
  startDate: text(20), endDate: text(20), organization: text(120), department: text(100),
  position: text(80), professionalTitle: text(80), duties: text(1000), referenceName: text(50), referenceContact: text(80), employmentType: text(30),
});
export const teachingCourseSchema = row({
  academicYear: text(20), term: text(20), courseName: text(120), courseType: text(40),
  plannedHours: text(20), actualHours: text(20), studentCount: text(20), teachingRole: text(40), evaluationScore: text(20), studentEvaluation: text(20), remarks: text(500),
});
export const teachingProjectSchema = row({
  name: text(180), source: text(120), level: text(40), role: text(40), startDate: text(20), endDate: text(20),
  status: text(30), funding: text(30), certificateNo: text(80), outcomes: text(1000),
});
export const researchProjectSchema = row({
  name: text(180), category: text(80), level: text(40), role: text(40), startDate: text(20), endDate: text(20),
  projectStatus: text(30), funding: text(30), totalFunding: text(30), approvalNo: text(100), memberCount: text(20), contribution: text(1200),
});
export const paperSchema = row({
  title: text(240), journal: text(160), publishDate: text(20), authorOrder: text(20), totalAuthors: text(20),
  journalLevel: text(60), indexedBy: text(100), doi: text(160), issn: text(40), volumeIssue: text(60), pages: text(40), contribution: text(1000),
});
export const bookSchema = row({
  title: text(200), publisher: text(140), isbn: text(60), publishDate: text(20), role: text(40),
  writtenWords: text(30), totalWords: text(30), category: text(60), contribution: text(800),
});
export const patentSchema = row({
  name: text(200), patentType: text(40), patentNo: text(100), applicationNo: text(100), grantDate: text(20),
  inventorRank: text(20), legalStatus: text(40), conversionStatus: text(60), conversionAmount: text(30), contribution: text(800),
});
export const awardSchema = row({
  name: text(180), category: text(60), level: text(40), issuer: text(140), awardDate: text(20),
  rank: text(20), certificateNo: text(100), achievementRelation: text(800),
});
export const annualReviewSchema = row({ year: text(10), result: text(30), employer: text(120), assessmentNo: text(80), remarks: text(500) });
export const continuingEducationSchema = row({ year: text(10), hours: text(20), publicHours: text(20), professionalHours: text(20), qualified: text(20), certificateNo: text(80) });
export const academicServiceSchema = row({ organization: text(160), role: text(80), startDate: text(20), endDate: text(20), activityType: text(60), serviceHours: text(20), description: text(1000) });
export const mentoringSchema = row({ targetName: text(100), targetLevel: text(60), role: text(40), startDate: text(20), endDate: text(20), mentoringHours: text(20), achievements: text(1000) });
export const achievementSchema = row({ category: text(50), title: text(200), completionDate: text(20), level: text(40), ranking: text(30), evidenceNo: text(100), contribution: text(1200), impact: text(1200), relationToApplication: text(1200) });
export const recommenderSchema = row({ name: text(50), organization: text(140), professionalTitle: text(80), contact: text(100), recommendation: text(1500) });

export const titleEvaluationSchema = z.object({
  personal: z.object({
    name: text(50), gender: text(20), birthDate: text(20), politicalStatus: text(40), idNumber: text(30),
    phone: text(30), email: text(120), workUnit: text(140), department: text(120), currentPosition: text(100),
    employmentType: text(30), officeLocation: text(140), highestEducation: text(30), highestDegree: text(30),
    graduateSchool: text(140), graduateMajor: text(120), workStartDate: text(20), yearsOfService: text(20),
    currentTitle: text(100), currentTitleDate: text(20), targetTitle: text(100), targetSeries: text(80),
    targetMajor: text(100), applicationMode: text(30), exceptionReason: text(2000),
  }),
  education: z.array(educationSchema).max(10),
  workHistory: z.array(workHistorySchema).max(15),
  teachingCourses: z.array(teachingCourseSchema).max(30),
  teachingProjects: z.array(teachingProjectSchema).max(20),
  researchProjects: z.array(researchProjectSchema).max(30),
  papers: z.array(paperSchema).max(40),
  books: z.array(bookSchema).max(20),
  patents: z.array(patentSchema).max(20),
  awards: z.array(awardSchema).max(30),
  annualReviews: z.array(annualReviewSchema).max(10),
  continuingEducation: z.array(continuingEducationSchema).max(10),
  academicServices: z.array(academicServiceSchema).max(20),
  mentoring: z.array(mentoringSchema).max(20),
  representativeAchievements: z.array(achievementSchema).max(10),
  recommenders: z.array(recommenderSchema).max(5),
  summary: z.object({
    teachingSummary: longText, researchSummary: longText, professionalHighlights: longText,
    socialServiceSummary: longText, futurePlan: longText, selfEvaluation: longText,
  }),
  declaration: z.object({ truthful: z.boolean(), originalWork: z.boolean(), applicantSignature: text(50), declarationDate: text(20) }),
});

export type TitleEvaluationData = z.infer<typeof titleEvaluationSchema>;
export type TitleEvaluationKey = keyof TitleEvaluationData;

const empty = <T>(schema: z.ZodType<T>): T => schema.parse(Object.fromEntries(Object.keys((schema as z.ZodObject<z.ZodRawShape>).shape).map((key) => [key, ""])));

export function emptyTitleEvaluationData(): TitleEvaluationData {
  return {
    personal: Object.fromEntries(Object.keys(titleEvaluationSchema.shape.personal.shape).map((key) => [key, ""])) as TitleEvaluationData["personal"],
    education: [], workHistory: [], teachingCourses: [], teachingProjects: [], researchProjects: [], papers: [], books: [], patents: [], awards: [],
    annualReviews: [], continuingEducation: [], academicServices: [], mentoring: [], representativeAchievements: [], recommenders: [],
    summary: { teachingSummary: "", researchSummary: "", professionalHighlights: "", socialServiceSummary: "", futurePlan: "", selfEvaluation: "" },
    declaration: { truthful: false, originalWork: false, applicantSignature: "", declarationDate: "" },
  };
}

export const emptyEducation = () => empty(educationSchema);
export const emptyWorkHistory = () => empty(workHistorySchema);
export const emptyTeachingCourse = () => empty(teachingCourseSchema);
export const emptyTeachingProject = () => empty(teachingProjectSchema);
export const emptyResearchProject = () => empty(researchProjectSchema);
export const emptyPaper = () => empty(paperSchema);
export const emptyBook = () => empty(bookSchema);
export const emptyPatent = () => empty(patentSchema);
export const emptyAward = () => empty(awardSchema);
export const emptyAnnualReview = () => empty(annualReviewSchema);
export const emptyContinuingEducation = () => empty(continuingEducationSchema);
export const emptyAcademicService = () => empty(academicServiceSchema);
export const emptyMentoring = () => empty(mentoringSchema);
export const emptyAchievement = () => empty(achievementSchema);
export const emptyRecommender = () => empty(recommenderSchema);

const personalRequired = [
  "name", "gender", "birthDate", "politicalStatus", "idNumber", "phone", "email", "workUnit", "department", "currentPosition",
  "employmentType", "highestEducation", "highestDegree", "graduateSchool", "graduateMajor", "workStartDate", "yearsOfService",
  "currentTitle", "currentTitleDate", "targetTitle", "targetSeries", "targetMajor", "applicationMode",
] as const;

const rowRequirements: Array<{ key: keyof TitleEvaluationData; min: number; fields: string[]; label: string }> = [
  { key: "education", min: 1, fields: ["startDate", "endDate", "school", "major", "education", "degree", "studyMode", "certificateNo"], label: "教育经历" },
  { key: "workHistory", min: 1, fields: ["startDate", "organization", "position", "duties", "referenceName", "referenceContact"], label: "工作经历" },
  { key: "teachingCourses", min: 2, fields: ["academicYear", "term", "courseName", "courseType", "plannedHours", "actualHours", "studentCount", "teachingRole", "evaluationScore"], label: "教学课程" },
  { key: "teachingProjects", min: 1, fields: ["name", "source", "level", "role", "startDate", "status", "outcomes"], label: "教改项目" },
  { key: "researchProjects", min: 1, fields: ["name", "category", "level", "role", "startDate", "projectStatus", "funding", "approvalNo", "contribution"], label: "科研项目" },
  { key: "papers", min: 2, fields: ["title", "journal", "publishDate", "authorOrder", "totalAuthors", "journalLevel", "contribution"], label: "论文" },
  { key: "awards", min: 1, fields: ["name", "category", "level", "issuer", "awardDate", "rank", "certificateNo"], label: "奖励荣誉" },
  { key: "annualReviews", min: 5, fields: ["year", "result", "employer"], label: "年度考核" },
  { key: "continuingEducation", min: 3, fields: ["year", "hours", "publicHours", "professionalHours", "qualified", "certificateNo"], label: "继续教育" },
  { key: "academicServices", min: 1, fields: ["organization", "role", "startDate", "activityType", "description"], label: "学术与社会服务" },
  { key: "mentoring", min: 1, fields: ["targetName", "targetLevel", "role", "startDate", "mentoringHours", "achievements"], label: "指导培养" },
  { key: "representativeAchievements", min: 3, fields: ["category", "title", "completionDate", "level", "ranking", "evidenceNo", "contribution", "impact", "relationToApplication"], label: "代表性成果" },
];

function addIssue(ctx: z.RefinementCtx, path: Array<string | number>, message: string) {
  ctx.addIssue({ code: "custom", path, message });
}

export const titleEvaluationSubmissionSchema = titleEvaluationSchema.superRefine((data, ctx) => {
  for (const key of personalRequired) {
    if (!data.personal[key]) addIssue(ctx, ["personal", key], "此项为必填项");
  }
  if (data.personal.idNumber && !/^[0-9Xx]{18}$/.test(data.personal.idNumber)) addIssue(ctx, ["personal", "idNumber"], "模拟身份证号应为 18 位数字或末位 X");
  if (data.personal.phone && !/^1[0-9]{10}$/.test(data.personal.phone)) addIssue(ctx, ["personal", "phone"], "手机号应为 11 位数字");
  if (data.personal.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.personal.email)) addIssue(ctx, ["personal", "email"], "邮箱格式不正确");
  if (data.personal.applicationMode === "exception" && !data.personal.exceptionReason) addIssue(ctx, ["personal", "exceptionReason"], "破格申报必须填写理由");
  if (data.personal.applicationMode === "exception" && data.recommenders.length < 2) addIssue(ctx, ["recommenders"], "破格申报至少需要两名推荐人");

  for (const requirement of rowRequirements) {
    const rows = data[requirement.key] as unknown as Array<Record<string, string>>;
    if (rows.length < requirement.min) addIssue(ctx, [requirement.key], `至少填写 ${requirement.min} 条${requirement.label}记录`);
    rows.forEach((item, index) => {
      for (const field of requirement.fields) {
        if (!item[field]) addIssue(ctx, [requirement.key, index, field], "此项为必填项");
      }
    });
  }
  if (data.personal.applicationMode === "exception") data.recommenders.forEach((item, index) => {
    for (const field of ["name", "organization", "professionalTitle", "contact", "recommendation"]) {
      if (!item[field as keyof typeof item]) addIssue(ctx, ["recommenders", index, field], "此项为必填项");
    }
  });
  for (const [key, label] of [["teachingSummary", "教学工作总结"], ["researchSummary", "科研工作总结"], ["professionalHighlights", "专业工作亮点"], ["futurePlan", "未来工作计划"], ["selfEvaluation", "自我评价"]] as const) {
    if (data.summary[key].length < 100) addIssue(ctx, ["summary", key], `${label}至少 100 字`);
  }
  if (!data.declaration.truthful) addIssue(ctx, ["declaration", "truthful"], "请确认信息真实");
  if (!data.declaration.originalWork) addIssue(ctx, ["declaration", "originalWork"], "请确认成果归属");
  if (!data.declaration.applicantSignature) addIssue(ctx, ["declaration", "applicantSignature"], "请填写签名");
  if (!data.declaration.declarationDate) addIssue(ctx, ["declaration", "declarationDate"], "请选择日期");
});

export function titleEvaluationProgress(data: TitleEvaluationData) {
  const checks: boolean[] = personalRequired.map((key) => Boolean(data.personal[key]));
  for (const requirement of rowRequirements) {
    const rows = data[requirement.key] as unknown as Array<Record<string, string>>;
    checks.push(rows.length >= requirement.min);
    rows.forEach((item) => requirement.fields.forEach((field) => checks.push(Boolean(item[field]))));
  }
  checks.push(data.summary.teachingSummary.length >= 100, data.summary.researchSummary.length >= 100, data.summary.professionalHighlights.length >= 100, data.summary.futurePlan.length >= 100, data.summary.selfEvaluation.length >= 100);
  checks.push(data.declaration.truthful, data.declaration.originalWork, Boolean(data.declaration.applicantSignature), Boolean(data.declaration.declarationDate));
  const completed = checks.filter(Boolean).length;
  return { completed, total: checks.length, percent: Math.round((completed / checks.length) * 100) };
}

export function normalizeTitleEvaluationData(value: unknown): TitleEvaluationData {
  const defaults = emptyTitleEvaluationData();
  if (!value || typeof value !== "object") return defaults;
  const source = value as Record<string, unknown>;
  const merged = {
    ...defaults,
    ...source,
    personal: { ...defaults.personal, ...(source.personal && typeof source.personal === "object" ? source.personal : {}) },
    summary: { ...defaults.summary, ...(source.summary && typeof source.summary === "object" ? source.summary : {}) },
    declaration: { ...defaults.declaration, ...(source.declaration && typeof source.declaration === "object" ? source.declaration : {}) },
  };
  return titleEvaluationSchema.parse(merged);
}
