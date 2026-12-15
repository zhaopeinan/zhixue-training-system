import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { AlertCircle, Check, CheckCircle2, ChevronLeft, ChevronRight, Download, LoaderCircle, Plus, Save, Send, Trash2 } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SubmissionReviewBanner } from "@/components/SubmissionReviewBanner";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { errorMessage } from "@/lib/format";
import {
  emptyAcademicService, emptyAchievement, emptyAnnualReview, emptyAward, emptyBook, emptyContinuingEducation,
  emptyEducation, emptyMentoring, emptyPaper, emptyPatent, emptyRecommender, emptyResearchProject, emptyTeachingCourse,
  emptyTeachingProject, emptyTitleEvaluationData, emptyWorkHistory, normalizeTitleEvaluationData, titleEvaluationProgress,
  titleEvaluationSubmissionSchema, type TitleEvaluationData,
} from "@contracts/titleEvaluation";
import { isSubmissionLocked, type SubmissionStatus } from "@contracts/cases";

type CollectionKey = Exclude<keyof TitleEvaluationData, "personal" | "summary" | "declaration">;
type FieldType = "text" | "date" | "number" | "textarea" | "select";
type FieldSpec = { name: string; label: string; type?: FieldType; required?: boolean; options?: string[]; full?: boolean; placeholder?: string; maxLength?: number; minLength?: number };
type RowSpec = { key: CollectionKey; title: string; description: string; min: number; max: number; fields: FieldSpec[] };
type ErrorMap = Record<string, string>;

const sections = [
  { id: "personal", label: "申报与个人信息" }, { id: "history", label: "教育与工作经历" },
  { id: "teaching", label: "教学工作" }, { id: "research", label: "科研与成果" },
  { id: "achievements", label: "代表性成果与荣誉" }, { id: "development", label: "考核与培养" },
  { id: "service", label: "社会服务与推荐" }, { id: "summary", label: "综合总结" }, { id: "declaration", label: "承诺与提交" },
] as const;

const sectionForKey: Record<string, string> = {
  personal: "personal", education: "history", workHistory: "history", teachingCourses: "teaching", teachingProjects: "teaching",
  researchProjects: "research", papers: "research", books: "research", patents: "research", representativeAchievements: "achievements",
  awards: "achievements", annualReviews: "development", continuingEducation: "development", mentoring: "development",
  academicServices: "service", recommenders: "service", summary: "summary", declaration: "declaration",
};

const factories: Record<CollectionKey, () => Record<string, string>> = {
  education: emptyEducation, workHistory: emptyWorkHistory, teachingCourses: emptyTeachingCourse, teachingProjects: emptyTeachingProject,
  researchProjects: emptyResearchProject, papers: emptyPaper, books: emptyBook, patents: emptyPatent, awards: emptyAward,
  annualReviews: emptyAnnualReview, continuingEducation: emptyContinuingEducation, academicServices: emptyAcademicService,
  mentoring: emptyMentoring, representativeAchievements: emptyAchievement, recommenders: emptyRecommender,
};

const educationOptions = ["博士研究生", "硕士研究生", "大学本科", "大学专科", "其他"];
const degreeOptions = ["博士", "硕士", "学士", "无"];
const levelOptions = ["国家级", "省部级", "市厅级", "校级", "其他"];
const roleOptions = ["主持", "第一参与人", "核心参与人", "一般参与人"];

const rowSpecs: Record<CollectionKey, RowSpec> = {
  education: { key: "education", title: "教育经历", description: "从最高学历开始倒序填写，每段经历均需注明学习形式和证书编号。", min: 1, max: 10, fields: [
    { name: "startDate", label: "入学日期", type: "date", required: true }, { name: "endDate", label: "毕业日期", type: "date", required: true },
    { name: "school", label: "毕业院校", required: true }, { name: "major", label: "所学专业", required: true },
    { name: "education", label: "学历层次", type: "select", options: educationOptions, required: true }, { name: "degree", label: "获得学位", type: "select", options: degreeOptions, required: true },
    { name: "studyMode", label: "学习形式", type: "select", options: ["全日制", "非全日制", "在职", "其他"], required: true }, { name: "certificateNo", label: "毕业证书编号", required: true },
    { name: "overseas", label: "境外学历认证编号", placeholder: "没有可留空" },
  ] },
  workHistory: { key: "workHistory", title: "工作经历", description: "填写与申报专业相关的主要工作变动、岗位职责和证明人。", min: 1, max: 15, fields: [
    { name: "startDate", label: "开始日期", type: "date", required: true }, { name: "endDate", label: "结束日期", type: "date", placeholder: "至今可留空" },
    { name: "organization", label: "工作单位", required: true }, { name: "department", label: "部门", required: false },
    { name: "position", label: "职务", required: true }, { name: "professionalTitle", label: "当时专业技术职称" },
    { name: "employmentType", label: "任职形式", type: "select", options: ["专任", "兼任", "挂职", "借调", "其他"] },
    { name: "referenceName", label: "证明人姓名", required: true }, { name: "referenceContact", label: "证明人联系方式", required: true },
    { name: "duties", label: "主要工作职责", type: "textarea", full: true, required: true, maxLength: 1000 },
  ] },
  teachingCourses: { key: "teachingCourses", title: "课程与教学工作量", description: "至少填写两门课程，课时、学生人数、教学角色和评价结果必须相互对应。", min: 2, max: 30, fields: [
    { name: "academicYear", label: "学年", placeholder: "如 2025—2026", required: true }, { name: "term", label: "学期", type: "select", options: ["第一学期", "第二学期", "全年"], required: true },
    { name: "courseName", label: "课程名称", required: true }, { name: "courseType", label: "课程性质", type: "select", options: ["专业必修", "专业选修", "公共必修", "公共选修", "实践课程"], required: true },
    { name: "plannedHours", label: "计划学时", type: "number", required: true }, { name: "actualHours", label: "实际完成学时", type: "number", required: true },
    { name: "studentCount", label: "授课人数", type: "number", required: true }, { name: "teachingRole", label: "教学角色", type: "select", options: ["独立主讲", "联合主讲", "实验指导", "实践指导", "助教"], required: true },
    { name: "evaluationScore", label: "教学评价分数", type: "number", required: true }, { name: "studentEvaluation", label: "学生评教分数", type: "number" },
    { name: "remarks", label: "课程建设或教学说明", type: "textarea", full: true, maxLength: 500 },
  ] },
  teachingProjects: { key: "teachingProjects", title: "教改与课程建设项目", description: "填写主持或参与的教学改革、课程建设、教材建设等项目。", min: 1, max: 20, fields: [
    { name: "name", label: "项目名称", required: true, full: true }, { name: "source", label: "项目来源", required: true }, { name: "level", label: "项目级别", type: "select", options: levelOptions, required: true },
    { name: "role", label: "本人角色", type: "select", options: roleOptions, required: true }, { name: "startDate", label: "立项日期", type: "date", required: true },
    { name: "endDate", label: "结项日期", type: "date" }, { name: "status", label: "项目状态", type: "select", options: ["在研", "已结项", "已验收", "延期"], required: true },
    { name: "funding", label: "经费（万元）", type: "number" }, { name: "certificateNo", label: "立项或结项证书编号" },
    { name: "outcomes", label: "建设成果与本人贡献", type: "textarea", required: true, full: true, maxLength: 1000 },
  ] },
  researchProjects: { key: "researchProjects", title: "科研项目", description: "按项目逐项说明级别、经费、本人排序、项目编号和实际贡献。", min: 1, max: 30, fields: [
    { name: "name", label: "项目名称", required: true, full: true }, { name: "category", label: "项目类别", required: true }, { name: "level", label: "项目级别", type: "select", options: levelOptions, required: true },
    { name: "role", label: "本人角色", type: "select", options: roleOptions, required: true }, { name: "startDate", label: "开始日期", type: "date", required: true }, { name: "endDate", label: "结束日期", type: "date" },
    { name: "projectStatus", label: "项目状态", type: "select", options: ["在研", "已结题", "已验收", "已转化"], required: true }, { name: "funding", label: "本人到账经费（万元）", type: "number", required: true },
    { name: "totalFunding", label: "项目总经费（万元）", type: "number" }, { name: "approvalNo", label: "立项编号", required: true }, { name: "memberCount", label: "项目组人数", type: "number" },
    { name: "contribution", label: "研究任务与本人贡献", type: "textarea", full: true, required: true, maxLength: 1200 },
  ] },
  papers: { key: "papers", title: "论文", description: "至少填写两篇论文，明确作者顺序、期刊层次和本人具体贡献。", min: 2, max: 40, fields: [
    { name: "title", label: "论文题目", required: true, full: true }, { name: "journal", label: "发表期刊", required: true }, { name: "publishDate", label: "发表日期", type: "date", required: true },
    { name: "authorOrder", label: "本人作者排序", type: "number", required: true }, { name: "totalAuthors", label: "作者总人数", type: "number", required: true },
    { name: "journalLevel", label: "期刊层次", type: "select", options: ["顶级期刊", "权威期刊", "核心期刊", "普通期刊", "会议论文"], required: true },
    { name: "indexedBy", label: "收录情况", placeholder: "如 CSSCI、北大核心" }, { name: "doi", label: "DOI" }, { name: "issn", label: "ISSN" },
    { name: "volumeIssue", label: "卷（期）" }, { name: "pages", label: "起止页码" },
    { name: "contribution", label: "本人研究贡献", type: "textarea", full: true, required: true, maxLength: 1000 },
  ] },
  books: { key: "books", title: "著作与教材（选填）", description: "填写正式出版的专著、编著或教材，并区分本人撰写字数。", min: 0, max: 20, fields: [
    { name: "title", label: "著作或教材名称", full: true }, { name: "publisher", label: "出版单位" }, { name: "isbn", label: "ISBN" }, { name: "publishDate", label: "出版日期", type: "date" },
    { name: "role", label: "本人角色", type: "select", options: ["独著", "主编", "副主编", "参编", "译者"] }, { name: "category", label: "成果类别" },
    { name: "writtenWords", label: "本人撰写（万字）", type: "number" }, { name: "totalWords", label: "全书总字数（万字）", type: "number" },
    { name: "contribution", label: "具体编写内容", type: "textarea", full: true, maxLength: 800 },
  ] },
  patents: { key: "patents", title: "专利与转化（选填）", description: "专利需注明法律状态；已转化的成果还需填写转化金额。", min: 0, max: 20, fields: [
    { name: "name", label: "专利名称", full: true }, { name: "patentType", label: "专利类型", type: "select", options: ["发明专利", "实用新型", "外观设计", "软件著作权"] },
    { name: "patentNo", label: "授权号" }, { name: "applicationNo", label: "申请号" }, { name: "grantDate", label: "授权日期", type: "date" },
    { name: "inventorRank", label: "发明人排序", type: "number" }, { name: "legalStatus", label: "法律状态", type: "select", options: ["有效", "审中", "失效", "已转让"] },
    { name: "conversionStatus", label: "转化状态", type: "select", options: ["未转化", "已许可", "已转让", "自行实施"] }, { name: "conversionAmount", label: "转化金额（万元）", type: "number" },
    { name: "contribution", label: "本人贡献及转化说明", type: "textarea", full: true, maxLength: 800 },
  ] },
  awards: { key: "awards", title: "奖励与荣誉", description: "填写与申报专业相关的教学、科研或综合荣誉，注明授奖单位和本人排名。", min: 1, max: 30, fields: [
    { name: "name", label: "奖励或荣誉名称", required: true, full: true }, { name: "category", label: "类别", type: "select", options: ["教学奖励", "科研奖励", "综合荣誉", "竞赛指导", "其他"], required: true },
    { name: "level", label: "级别", type: "select", options: levelOptions, required: true }, { name: "issuer", label: "授予单位", required: true },
    { name: "awardDate", label: "获奖日期", type: "date", required: true }, { name: "rank", label: "本人排名", required: true }, { name: "certificateNo", label: "证书编号", required: true },
    { name: "achievementRelation", label: "与申报成果的关系", type: "textarea", full: true, maxLength: 800 },
  ] },
  annualReviews: { key: "annualReviews", title: "近五年年度考核", description: "按年度完整填写，不得跳过中间年份。", min: 5, max: 10, fields: [
    { name: "year", label: "考核年度", type: "number", required: true }, { name: "result", label: "考核结论", type: "select", options: ["优秀", "合格", "基本合格", "不合格", "不定等次"], required: true },
    { name: "employer", label: "考核单位", required: true }, { name: "assessmentNo", label: "考核表或备案编号" },
    { name: "remarks", label: "补充说明", type: "textarea", full: true, maxLength: 500 },
  ] },
  continuingEducation: { key: "continuingEducation", title: "近三年继续教育", description: "分别填写公需科目和专业科目学时，并注明是否达到年度要求。", min: 3, max: 10, fields: [
    { name: "year", label: "年度", type: "number", required: true }, { name: "hours", label: "总学时", type: "number", required: true },
    { name: "publicHours", label: "公需科目", type: "number", required: true }, { name: "professionalHours", label: "专业科目", type: "number", required: true },
    { name: "qualified", label: "是否达标", type: "select", options: ["达标", "未达标"], required: true }, { name: "certificateNo", label: "培训证书编号", required: true },
  ] },
  academicServices: { key: "academicServices", title: "学术兼职与社会服务", description: "填写学术组织任职、评审、咨询、技术服务或公益服务经历。", min: 1, max: 20, fields: [
    { name: "organization", label: "组织或服务对象", required: true, full: true }, { name: "role", label: "担任角色", required: true },
    { name: "startDate", label: "开始日期", type: "date", required: true }, { name: "endDate", label: "结束日期", type: "date" },
    { name: "activityType", label: "服务类型", type: "select", options: ["学术兼职", "评审专家", "技术咨询", "社会培训", "公益服务"], required: true },
    { name: "serviceHours", label: "服务时数", type: "number" }, { name: "description", label: "服务内容与实际成效", type: "textarea", full: true, required: true, maxLength: 1000 },
  ] },
  mentoring: { key: "mentoring", title: "指导教师、学生或团队", description: "填写指导青年教师、学生竞赛、科研团队或实践项目的经历。", min: 1, max: 20, fields: [
    { name: "targetName", label: "指导对象", required: true }, { name: "targetLevel", label: "对象层次", type: "select", options: ["青年教师", "本科生", "研究生", "学生团队", "科研团队"], required: true },
    { name: "role", label: "指导角色", type: "select", options: ["第一指导教师", "联合指导教师", "导师组成员", "团队负责人"], required: true },
    { name: "startDate", label: "开始日期", type: "date", required: true }, { name: "endDate", label: "结束日期", type: "date" }, { name: "mentoringHours", label: "指导时数", type: "number", required: true },
    { name: "achievements", label: "指导过程与取得成果", type: "textarea", full: true, required: true, maxLength: 1000 },
  ] },
  representativeAchievements: { key: "representativeAchievements", title: "三项代表性成果", description: "从上述成果中选取三项重点说明，不得只重复成果名称，需解释贡献、影响和申报关联。", min: 3, max: 10, fields: [
    { name: "category", label: "成果类别", type: "select", options: ["教学成果", "科研项目", "论文", "著作教材", "专利转化", "社会服务"], required: true },
    { name: "title", label: "成果名称", required: true, full: true }, { name: "completionDate", label: "完成日期", type: "date", required: true },
    { name: "level", label: "成果级别", type: "select", options: levelOptions, required: true }, { name: "ranking", label: "本人排序", required: true }, { name: "evidenceNo", label: "证明材料编号", required: true },
    { name: "contribution", label: "本人独立贡献", type: "textarea", full: true, required: true, maxLength: 1200 },
    { name: "impact", label: "学术、教学或社会影响", type: "textarea", full: true, required: true, maxLength: 1200 },
    { name: "relationToApplication", label: "与申报职称的关联", type: "textarea", full: true, required: true, maxLength: 1200 },
  ] },
  recommenders: { key: "recommenders", title: "破格申报推荐人", description: "仅破格申报需要，至少两名同行专家分别填写推荐意见。", min: 0, max: 5, fields: [
    { name: "name", label: "推荐人姓名" }, { name: "organization", label: "工作单位" }, { name: "professionalTitle", label: "专业技术职称" },
    { name: "contact", label: "联系方式" }, { name: "recommendation", label: "推荐意见", type: "textarea", full: true, maxLength: 1500 },
  ] },
};

function Field({ spec, path, value, onChange, error, readOnly }: {
  spec: FieldSpec; path: string; value: string; onChange: (value: string) => void; error?: string; readOnly: boolean;
}) {
  const id = `field-${path.replaceAll(".", "-")}`;
  const describedBy = error ? `${id}-error` : undefined;
  const label = <label htmlFor={id} className="field-label">{spec.label}{spec.required && <span className="ml-1 text-destructive" aria-hidden="true">*</span>}</label>;
  return (
    <div className={cn("min-w-0", spec.full && "sm:col-span-2")}>
      {label}
      {spec.type === "textarea" ? (
        <Textarea id={id} className="form-input min-h-28 resize-y" value={value} disabled={readOnly} placeholder={spec.placeholder} maxLength={spec.maxLength} aria-invalid={Boolean(error)} aria-describedby={describedBy} onChange={(event) => onChange(event.target.value)} />
      ) : spec.type === "select" ? (
        <Select value={value} disabled={readOnly} onValueChange={onChange}>
          <SelectTrigger id={id} className="w-full" aria-label={spec.label} aria-invalid={Boolean(error)} aria-describedby={describedBy}>
            <SelectValue placeholder="请选择" />
          </SelectTrigger>
          <SelectContent>
            {spec.options?.map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}
          </SelectContent>
        </Select>
      ) : (
        <Input id={id} className="form-input" type={spec.type ?? "text"} min={spec.type === "number" ? 0 : undefined} step={spec.type === "number" ? "any" : undefined} value={value} disabled={readOnly} placeholder={spec.placeholder} maxLength={spec.maxLength} aria-invalid={Boolean(error)} aria-describedby={describedBy} onChange={(event) => onChange(event.target.value)} />
      )}
      <div className="mt-1 flex items-start justify-between gap-2">
        {error ? <p id={`${id}-error`} className="text-xs text-destructive">{error}</p> : <span />}
        {spec.type === "textarea" && <span className="shrink-0 text-xs text-muted-foreground">{value.length}{spec.maxLength ? ` / ${spec.maxLength}` : ""}{spec.minLength ? `，至少 ${spec.minLength} 字` : ""}</span>}
      </div>
    </div>
  );
}

function Section({ id, index, title, description, errorCount, children }: {
  id: string; index: number; title: string; description: string; errorCount: number; children: React.ReactNode;
}) {
  return (
    <section id={`case-section-${id}`} aria-labelledby={`case-heading-${id}`} className="scroll-mt-24 py-1">
      <div className="mb-6 flex items-start gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold text-primary">{String(index + 1).padStart(2, "0")}</span>
        <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 id={`case-heading-${id}`} className="text-lg font-bold">{title}</h2>{errorCount > 0 && <Badge variant="destructive">{errorCount} 项待补全</Badge>}</div><p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p></div>
      </div>
      {children}
    </section>
  );
}

function CollectionEditor({ spec, items, errors, readOnly, onAdd, onRemove, onChange }: {
  spec: RowSpec; items: Array<Record<string, string>>; errors: ErrorMap; readOnly: boolean;
  onAdd: () => void; onRemove: (index: number) => void; onChange: (index: number, field: string, value: string) => void;
}) {
  return (
    <div className="mb-8 last:mb-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div><h3 className="text-sm font-bold">{spec.title} <span className="font-normal text-muted-foreground">{items.length} / {spec.max} 条{spec.min ? `，至少 ${spec.min} 条` : ""}</span></h3><p className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground">{spec.description}</p></div>
        {!readOnly && <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={onAdd} disabled={items.length >= spec.max}><Plus />增加一条</Button>}
      </div>
      {errors[spec.key] && <p role="alert" className="mt-3 text-sm text-destructive">{errors[spec.key]}</p>}
      {items.length === 0 ? (
        <div className="mt-4 rounded-md border border-dashed px-4 py-7 text-center text-xs text-muted-foreground">暂无记录{!readOnly && "，点击“增加一条”开始填写"}</div>
      ) : (
        <div className="mt-4 divide-y rounded-lg border bg-card px-4 sm:px-5">
          {items.map((item, index) => (
            <div key={index} className="py-5">
              <div className="mb-4 flex min-h-11 items-center justify-between gap-3">
                <h4 className="text-sm font-semibold">{spec.title} {index + 1}</h4>
                {!readOnly && <Button type="button" variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => onRemove(index)} aria-label={`删除第 ${index + 1} 条${spec.title}`}><Trash2 />删除此条</Button>}
              </div>
              <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
                {spec.fields.map((field) => {
                  const path = `${spec.key}.${index}.${field.name}`;
                  return <Field key={field.name} spec={field} path={path} value={item[field.name] ?? ""} readOnly={readOnly} error={errors[path]} onChange={(value) => onChange(index, field.name, value)} />;
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const personalFields: FieldSpec[] = [
  { name: "name", label: "姓名", required: true }, { name: "gender", label: "性别", type: "select", options: ["男", "女", "其他"], required: true },
  { name: "birthDate", label: "出生日期", type: "date", required: true }, { name: "politicalStatus", label: "政治面貌", type: "select", options: ["群众", "中共党员", "民主党派", "共青团员", "其他"], required: true },
  { name: "idNumber", label: "模拟身份证号", required: true, placeholder: "18 位模拟号码，请勿填真实信息" }, { name: "phone", label: "模拟手机号", required: true, placeholder: "11 位模拟号码" },
  { name: "email", label: "联系邮箱", required: true }, { name: "workUnit", label: "工作单位", required: true },
  { name: "department", label: "所在部门或院系", required: true }, { name: "currentPosition", label: "现任行政或教学职务", required: true },
  { name: "employmentType", label: "聘用形式", type: "select", options: ["事业编制", "合同聘用", "人事代理", "劳务派遣", "其他"], required: true }, { name: "officeLocation", label: "办公地点" },
  { name: "highestEducation", label: "最高学历", type: "select", options: educationOptions, required: true }, { name: "highestDegree", label: "最高学位", type: "select", options: degreeOptions, required: true },
  { name: "graduateSchool", label: "最高学历毕业院校", required: true }, { name: "graduateMajor", label: "最高学历所学专业", required: true },
  { name: "workStartDate", label: "参加工作时间", type: "date", required: true }, { name: "yearsOfService", label: "累计工作年限", type: "number", required: true },
  { name: "currentTitle", label: "现聘专业技术职称", required: true }, { name: "currentTitleDate", label: "现职称聘任日期", type: "date", required: true },
  { name: "targetSeries", label: "申报系列", type: "select", options: ["高校教师", "中小学教师", "工程系列", "卫生系列", "研究系列"], required: true },
  { name: "targetTitle", label: "申报职称", required: true, placeholder: "如 副教授" }, { name: "targetMajor", label: "申报专业", required: true },
  { name: "applicationMode", label: "申报方式", type: "select", options: [{ value: "normal", label: "正常申报" }, { value: "exception", label: "破格申报" }] as unknown as string[], required: true },
];

export function TitleEvaluationForm({ initialData, status, reviewComment, readOnly = false, onSave, onSubmit }: {
  initialData?: unknown; status?: SubmissionStatus | null; reviewComment?: string | null; readOnly?: boolean;
  onSave?: (data: TitleEvaluationData) => Promise<void>; onSubmit?: (data: TitleEvaluationData) => Promise<void>;
}) {
  const [data, setData] = useState<TitleEvaluationData>(() => initialData ? normalizeTitleEvaluationData(initialData) : emptyTitleEvaluationData());
  const [activeSection, setActiveSection] = useState("personal");
  const [attempted, setAttempted] = useState(false);
  const [errors, setErrors] = useState<ErrorMap>({});
  const [dirty, setDirty] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "unsaved" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = useState("");
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const dataRef = useRef(data);
  const editVersionRef = useRef(0);
  const locked = readOnly || isSubmissionLocked(status);
  const progress = useMemo(() => titleEvaluationProgress(data), [data]);
  const activeIndex = Math.max(0, sections.findIndex((section) => section.id === activeSection));

  useEffect(() => { dataRef.current = data; }, [data]);

  function errorMapFor(value: TitleEvaluationData) {
    const result = titleEvaluationSubmissionSchema.safeParse(value);
    const next: ErrorMap = {};
    if (!result.success) result.error.issues.forEach((issue) => { const path = issue.path.join("."); if (!next[path]) next[path] = issue.message; });
    return next;
  }

  useEffect(() => { if (attempted) setErrors(errorMapFor(data)); }, [data, attempted]);

  const persist = useCallback(async (value: TitleEvaluationData, options?: { manual?: boolean }) => {
    if (!onSave || locked) return false;
    const savingVersion = editVersionRef.current;
    setSaveState("saving"); setSaveError("");
    try {
      await onSave(value);
      if (editVersionRef.current === savingVersion) setDirty(false);
      const savedAt = new Date();
      setSaveState("saved"); setLastSaved(savedAt);
      if (options?.manual) toast.success("草稿保存成功", {
        description: `所有已填写内容已保存到数据库 · ${savedAt.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`,
      });
      return true;
    } catch (error) {
      const message = errorMessage(error);
      setSaveState("error"); setSaveError(message);
      if (options?.manual) toast.error("草稿保存失败", { description: message, duration: 8000 });
      return false;
    }
  }, [locked, onSave]);

  useEffect(() => {
    if (!dirty || locked || !onSave) return;
    setSaveState("unsaved");
    const timer = window.setTimeout(() => { void persist(dataRef.current); }, 1800);
    return () => window.clearTimeout(timer);
  }, [data, dirty, locked, onSave, persist]);

  function changeData(next: TitleEvaluationData) { if (!locked) { editVersionRef.current += 1; setData(next); setDirty(true); } }
  function changePersonal(field: string, value: string) { changeData({ ...data, personal: { ...data.personal, [field]: value } }); }
  function changeSummary(field: string, value: string) { changeData({ ...data, summary: { ...data.summary, [field]: value } }); }
  function rows(key: CollectionKey) { return data[key] as unknown as Array<Record<string, string>>; }
  function addRow(key: CollectionKey) { changeData({ ...data, [key]: [...rows(key), factories[key]()] }); }
  function removeRow(key: CollectionKey, index: number) { changeData({ ...data, [key]: rows(key).filter((_, itemIndex) => itemIndex !== index) }); }
  function changeRow(key: CollectionKey, index: number, field: string, value: string) {
    changeData({ ...data, [key]: rows(key).map((item, itemIndex) => itemIndex === index ? { ...item, [field]: value } : item) });
  }
  function jumpTo(id: string) {
    setActiveSection(id);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const behavior: ScrollBehavior = reducedMotion ? "auto" : "smooth";
    const tab = document.getElementById(`case-tab-${id}`);
    const scroller = tab?.closest<HTMLElement>("[data-case-tab-scroller]");
    if (tab && scroller) {
      const tabRect = tab.getBoundingClientRect();
      const scrollerRect = scroller.getBoundingClientRect();
      const left = scroller.scrollLeft + tabRect.left - scrollerRect.left - (scroller.clientWidth - tabRect.width) / 2;
      scroller.scrollTo({ left: Math.max(0, left), behavior });
    }
    document.getElementById("case-form-tabs")?.scrollIntoView({ behavior, block: "start" });
  }
  function sectionErrors(id: string) { return Object.keys(errors).filter((path) => sectionForKey[path.split(".")[0]] === id).length; }
  function editor(key: CollectionKey) {
    return <CollectionEditor spec={rowSpecs[key]} items={rows(key)} errors={errors} readOnly={locked} onAdd={() => addRow(key)} onRemove={(index) => removeRow(key, index)} onChange={(index, field, value) => changeRow(key, index, field, value)} />;
  }
  function requestSubmit(event: FormEvent) {
    event.preventDefault();
    setAttempted(true);
    const nextErrors = errorMapFor(data); setErrors(nextErrors);
    const paths = Object.keys(nextErrors);
    if (paths.length) {
      jumpTo(sectionForKey[paths[0].split(".")[0]] ?? "personal");
      return;
    }
    setConfirmOpen(true);
  }
  async function confirmSubmit() {
    if (!onSubmit) return;
    setSubmitting(true);
    try { await onSubmit(data); setDirty(false); setConfirmOpen(false); } catch { /* 页面提示具体错误 */ } finally { setSubmitting(false); }
  }

  const summaryFields: Array<{ key: keyof TitleEvaluationData["summary"]; label: string; min?: boolean; placeholder: string }> = [
    { key: "teachingSummary", label: "教学工作总结", min: true, placeholder: "阐述课程体系、教学工作量、教学改革、质量评价与育人成效，至少 100 字。" },
    { key: "researchSummary", label: "科研工作总结", min: true, placeholder: "阐述研究方向、项目组织、成果产出、学术贡献与团队作用，至少 100 字。" },
    { key: "professionalHighlights", label: "专业工作亮点", min: true, placeholder: "概括最能体现专业水平的工作，说明难点、你的独立贡献和可核验成效，至少 100 字。" },
    { key: "socialServiceSummary", label: "社会服务总结", placeholder: "说明学术兼职、技术服务、咨询与社会公益工作。" },
    { key: "futurePlan", label: "获聘后工作计划", min: true, placeholder: "分别说明教学、科研、团队建设和社会服务目标，至少 100 字。" },
    { key: "selfEvaluation", label: "综合自我评价", min: true, placeholder: "对照申报条件说明优势、不足和改进计划，至少 100 字。" },
  ];

  function sectionContent(id: (typeof sections)[number]["id"]) {
    switch (id) {
      case "personal":
        return (
          <Section id="personal" index={0} title="申报与个人信息" description="本案例为培训模拟，请使用虚构信息；身份证号、手机号等字段不要填写真实敏感信息。" errorCount={sectionErrors("personal")}>
            <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">{personalFields.map((field) => {
              const actualField = field.name === "applicationMode" ? { ...field, options: ["normal", "exception"], placeholder: undefined } : field;
              return field.name === "applicationMode" ? (
                <div key={field.name}>
                  <label htmlFor="application-mode" className="field-label">申报方式<span className="ml-1 text-destructive" aria-hidden="true">*</span></label>
                  <Select value={data.personal.applicationMode} disabled={locked} onValueChange={(value) => changePersonal("applicationMode", value)}>
                    <SelectTrigger id="application-mode" className="w-full" aria-label="申报方式" aria-invalid={Boolean(errors["personal.applicationMode"])} aria-describedby={errors["personal.applicationMode"] ? "application-mode-error" : undefined}>
                      <SelectValue placeholder="请选择" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="normal">正常申报</SelectItem>
                      <SelectItem value="exception">破格申报</SelectItem>
                    </SelectContent>
                  </Select>
                  {errors["personal.applicationMode"] && <p id="application-mode-error" className="mt-1 text-xs text-destructive">{errors["personal.applicationMode"]}</p>}
                </div>
              ) : <Field key={field.name} spec={actualField} path={`personal.${field.name}`} value={data.personal[field.name as keyof TitleEvaluationData["personal"]]} readOnly={locked} error={errors[`personal.${field.name}`]} onChange={(value) => changePersonal(field.name, value)} />;
            })}</div>
            {data.personal.applicationMode === "exception" && <div className="mt-5"><Field spec={{ name: "exceptionReason", label: "破格申报理由", type: "textarea", full: true, required: true, maxLength: 2000, placeholder: "逐条说明破格依据、所缺常规条件及可替代的代表性成果。" }} path="personal.exceptionReason" value={data.personal.exceptionReason} readOnly={locked} error={errors["personal.exceptionReason"]} onChange={(value) => changePersonal("exceptionReason", value)} /></div>}
          </Section>
        );
      case "history":
        return <Section id="history" index={1} title="教育与工作经历" description="按时间顺序梳理完整履历。学习形式、证书编号、工作证明人和联系方式均需填写。" errorCount={sectionErrors("history")}>{editor("education")}{editor("workHistory")}</Section>;
      case "teaching":
        return <Section id="teaching" index={2} title="教学工作" description="至少两门课程和一项教改项目；工作量需细化到学年、学期、课时、授课人数和评价。" errorCount={sectionErrors("teaching")}>{editor("teachingCourses")}{editor("teachingProjects")}</Section>;
      case "research":
        return <Section id="research" index={3} title="科研与成果" description="至少一项科研项目、两篇论文；著作、教材和专利按实际情况选填。" errorCount={sectionErrors("research")}>{editor("researchProjects")}{editor("papers")}{editor("books")}{editor("patents")}</Section>;
      case "achievements":
        return <Section id="achievements" index={4} title="代表性成果与荣誉" description="选取三项代表性成果进行深入说明，并填写至少一项相关奖励或荣誉。" errorCount={sectionErrors("achievements")}>{editor("representativeAchievements")}{editor("awards")}</Section>;
      case "development":
        return <Section id="development" index={5} title="考核、继续教育与指导培养" description="近五年考核不得缺年，近三年继续教育分别核算公需与专业学时。" errorCount={sectionErrors("development")}>{editor("annualReviews")}{editor("continuingEducation")}{editor("mentoring")}</Section>;
      case "service":
        return <Section id="service" index={6} title="社会服务与专家推荐" description="填写学术兼职和社会服务。选择破格申报后，还需增加至少两名推荐人。" errorCount={sectionErrors("service")}>{editor("academicServices")}{data.personal.applicationMode === "exception" && editor("recommenders")}</Section>;
      case "summary":
        return <Section id="summary" index={7} title="综合总结" description="不能只罗列名称，应说明问题、行动、本人贡献和结果。标注必填的总结均不少于 100 字。" errorCount={sectionErrors("summary")}><div className="space-y-5">{summaryFields.map((field) => <Field key={field.key} spec={{ name: field.key, label: field.label, type: "textarea", full: true, required: field.min, minLength: field.min ? 100 : undefined, maxLength: 3000, placeholder: field.placeholder }} path={`summary.${field.key}`} value={data.summary[field.key]} readOnly={locked} error={errors[`summary.${field.key}`]} onChange={(value) => changeSummary(field.key, value)} />)}</div></Section>;
      case "declaration":
        return (
          <Section id="declaration" index={8} title="承诺与正式提交" description="提交前请完成所有校验。正式提交后内容将锁定，管理员可查看，学员不能自行撤回。" errorCount={sectionErrors("declaration")}>
            <div className="space-y-2 rounded-lg border bg-card p-4">
              <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2"><Checkbox checked={data.declaration.truthful} disabled={locked} onCheckedChange={(checked) => changeData({ ...data, declaration: { ...data.declaration, truthful: checked === true } })} /><span className="text-sm leading-6">本人确认所填模拟信息及各项成果记录在案例逻辑上完整、前后一致，并愿意接受核验。</span></label>{errors["declaration.truthful"] && <p className="text-xs text-destructive">{errors["declaration.truthful"]}</p>}
              <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2"><Checkbox checked={data.declaration.originalWork} disabled={locked} onCheckedChange={(checked) => changeData({ ...data, declaration: { ...data.declaration, originalWork: checked === true } })} /><span className="text-sm leading-6">本人确认已准确区分独立成果与合作成果，作者排序、项目角色和贡献说明不存在夸大。</span></label>{errors["declaration.originalWork"] && <p className="text-xs text-destructive">{errors["declaration.originalWork"]}</p>}
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2"><Field spec={{ name: "applicantSignature", label: "申请人签名（输入姓名）", required: true }} path="declaration.applicantSignature" value={data.declaration.applicantSignature} readOnly={locked} error={errors["declaration.applicantSignature"]} onChange={(value) => changeData({ ...data, declaration: { ...data.declaration, applicantSignature: value } })} /><Field spec={{ name: "declarationDate", label: "承诺日期", type: "date", required: true }} path="declaration.declarationDate" value={data.declaration.declarationDate} readOnly={locked} error={errors["declaration.declarationDate"]} onChange={(value) => changeData({ ...data, declaration: { ...data.declaration, declarationDate: value } })} /></div>
            {!locked && <div className="mt-7 flex flex-col gap-3 border-t pt-6 sm:flex-row sm:items-center sm:justify-between"><p className="text-xs leading-5 text-muted-foreground">当前完整度 {progress.percent}%。点击提交将重新检查全部字段。</p><Button type="submit" size="lg" disabled={submitting}><Send />{submitting ? "正在提交…" : "检查并正式提交"}</Button></div>}
            {isSubmissionLocked(status) && <div className="mt-6 flex items-center gap-2 rounded-md bg-secondary p-4 text-sm font-medium text-primary"><Check className="size-5" />该表单已正式提交，当前为只读状态。</div>}
          </Section>
        );
    }
  }

  return (
    <form onSubmit={requestSubmit} className="mt-6">
      <div className="mb-6 flex flex-col gap-4 rounded-xl border border-primary/20 bg-secondary/35 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0"><h2 className="text-base font-bold">林致远配套申报材料</h2><p className="mt-1 text-xs leading-5 text-muted-foreground">共 9 类材料，包含 Word、Excel、PDF、TXT 和 CSV 文件。下载后解压即可参考使用。</p></div>
        <Button type="button" asChild className="shrink-0"><a href="/downloads/linzhiyuan-title-evaluation-materials.zip" download="林致远_职称申报材料.zip"><Download />一键下载申报材料</a></Button>
      </div>
      <div className="mb-6"><SubmissionReviewBanner status={status} comment={reviewComment} resultLabel="职称评聘表单" /></div>
      <div className="rounded-lg border bg-card p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="text-sm font-bold">填写完整度 {progress.percent}%</span>{status === "reviewed" ? <Badge variant="secondary">已通过</Badge> : status === "returned" ? <Badge variant="destructive">已退回</Badge> : locked ? <Badge variant="secondary">只读</Badge> : status === "draft" ? <Badge variant="outline">草稿</Badge> : <Badge variant="outline">未提交</Badge>}</div><p className="mt-1 text-xs text-muted-foreground" role="status" aria-live="polite">{locked ? "当前内容仅供查看，不能修改。" : saveState === "saving" ? "正在保存全部草稿，请稍候…" : saveState === "error" ? `保存失败：${saveError}。修改仍保留在当前页面，请重试。` : saveState === "saved" && lastSaved ? `草稿已保存 ${lastSaved.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}` : saveState === "unsaved" ? "有尚未保存的修改，将在停止输入后自动保存。" : "修改后自动保存，也可手动保存。"}</p></div>
          {!locked && <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" onClick={() => void persist(data, { manual: true })} disabled={saveState === "saving" || submitting} aria-live="polite">{saveState === "saving" ? <LoaderCircle className="animate-spin" /> : saveState === "saved" ? <CheckCircle2 /> : saveState === "error" ? <AlertCircle /> : <Save />}{saveState === "saving" ? "正在保存…" : saveState === "saved" ? "已保存，重新保存" : saveState === "error" ? "重试保存" : "保存草稿"}</Button><Button type="submit" disabled={submitting || saveState === "saving"}><Send />检查并提交</Button></div>}
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100} aria-label="表单填写完整度"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progress.percent}%` }} /></div>
      </div>

      <Tabs value={activeSection} onValueChange={jumpTo} className="mt-6 gap-5">
        <div id="case-form-tabs" className="scroll-mt-4 rounded-xl border bg-card p-3 shadow-xs sm:p-4">
          <div className="mb-3 flex items-center justify-between gap-3 px-1">
            <div>
              <p className="text-sm font-bold">申报部分</p>
              <p className="mt-0.5 text-xs text-muted-foreground">可自由切换，已填内容会自动保留</p>
            </div>
            <span className="shrink-0 text-xs font-medium text-muted-foreground">第 {activeIndex + 1} / {sections.length} 部分</span>
          </div>
          <div data-case-tab-scroller className="overflow-x-auto pb-1 [scrollbar-width:thin]">
            <TabsList aria-label="职称申报表单部分" className="flex h-auto w-max min-w-full justify-start gap-1.5 bg-transparent p-0">
              {sections.map((section, index) => {
                const count = sectionErrors(section.id);
                return (
                  <TabsTrigger
                    key={section.id}
                    value={section.id}
                    id={`case-tab-${section.id}`}
                    aria-controls={`case-panel-${section.id}`}
                    aria-label={`${index + 1}. ${section.label}${count ? `，${count} 项待补全` : ""}`}
                    className="group min-h-12 min-w-32 flex-none cursor-pointer justify-start gap-2 rounded-lg border border-transparent px-3 py-2 text-left text-xs text-muted-foreground hover:bg-secondary/60 hover:text-foreground data-[state=active]:border-primary/15 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm sm:min-w-36"
                  >
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary text-[11px] font-bold text-primary group-data-[state=active]:bg-primary-foreground/15 group-data-[state=active]:text-primary-foreground">{String(index + 1).padStart(2, "0")}</span>
                    <span className="leading-4">{section.label}</span>
                    {count > 0 && <span className="ml-auto flex size-5 shrink-0 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground" aria-hidden="true">{count}</span>}
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </div>
        </div>

        {attempted && Object.keys(errors).length > 0 && <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4"><div className="flex items-start gap-3"><AlertCircle className="mt-0.5 size-5 shrink-0 text-destructive" /><div><p className="text-sm font-bold">还有 {Object.keys(errors).length} 项需要补全</p><p className="mt-1 text-xs leading-5 text-muted-foreground">已为你定位到第一个缺漏部分。草稿仍可保存，全部完成后才能正式提交。</p></div></div></div>}

        <div className="min-w-0">
          {sections.map((section) => (
            <TabsContent
              key={section.id}
              value={section.id}
              id={`case-panel-${section.id}`}
              aria-labelledby={`case-tab-${section.id}`}
              className="min-w-0 outline-none"
            >
              {sectionContent(section.id)}
            </TabsContent>
          ))}
        </div>

        <nav aria-label="前后部分切换" className="flex items-center justify-between gap-3 border-t pt-5">
          <Button type="button" variant="outline" disabled={activeIndex === 0} onClick={() => jumpTo(sections[activeIndex - 1]?.id ?? sections[0].id)}><ChevronLeft />上一部分</Button>
          <span className="hidden text-xs text-muted-foreground sm:inline">{sections[activeIndex].label}</span>
          <Button type="button" variant="outline" disabled={activeIndex === sections.length - 1} onClick={() => jumpTo(sections[activeIndex + 1]?.id ?? sections[sections.length - 1].id)}>下一部分<ChevronRight /></Button>
        </nav>
      </Tabs>

      <AlertDialog open={confirmOpen} onOpenChange={(open) => { if (!submitting) setConfirmOpen(open); }}>
        <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>确认正式提交职称评聘表单？</AlertDialogTitle><AlertDialogDescription>提交后所有内容将锁定，不能继续编辑。请确认成果数量、作者排序、项目角色和总结内容均已核对。</AlertDialogDescription></AlertDialogHeader><div className="rounded-md bg-secondary p-4 text-sm leading-6">当前填写 {progress.completed} 个校验项；共 {rows("education").length + rows("workHistory").length + rows("teachingCourses").length + rows("researchProjects").length + rows("papers").length + rows("representativeAchievements").length} 条主要经历与成果记录。</div><AlertDialogFooter><AlertDialogCancel disabled={submitting}>返回检查</AlertDialogCancel><AlertDialogAction onClick={(event) => { event.preventDefault(); void confirmSubmit(); }} disabled={submitting}>{submitting ? "正在提交…" : "确认提交并锁定"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
      </AlertDialog>
    </form>
  );
}
