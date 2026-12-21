import { useCallback } from "react";
import { ArrowLeft, AudioLines, BookOpenCheck, CheckCircle2, Clapperboard, ClipboardList, Clock, Presentation, SearchCheck, ShieldAlert } from "lucide-react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router";
import { toast } from "sonner";
import { DeepResearchForm } from "@/components/deep-research/DeepResearchForm";
import { MeetingMinutesForm } from "@/components/meeting-minutes/MeetingMinutesForm";
import { WorkbuddyArtifactForm } from "@/components/workbuddy-artifact/WorkbuddyArtifactForm";
import { workbuddyGuides } from "@/components/workbuddy-artifact/config";
import { PptGenerationForm } from "@/components/ppt-generation/PptGenerationForm";
import { VideoAnimationForm } from "@/components/video-animation/VideoAnimationForm";
import { TitleEvaluationForm } from "@/components/title-evaluation/TitleEvaluationForm";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StudentPreviewBanner } from "@/components/StudentPreviewBanner";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { deadlineInfo } from "@/lib/deadlines";
import { errorMessage, formatDate } from "@/lib/format";
import { isStudentPreview, withStudentPreview, withoutStudentPreview } from "@/lib/studentPreview";
import { trpc } from "@/providers/trpc";
import type { DeepResearchData } from "@contracts/deepResearch";
import { formatCaseTitle, isSubmissionLocked } from "@contracts/cases";
import type { MeetingMinutesData } from "@contracts/meetingMinutes";
import { isWorkbuddyArtifactCase, type WorkbuddyArtifactData } from "@contracts/workbuddyArtifacts";
import type { PptGenerationData } from "@contracts/pptGeneration";
import type { VideoAnimationData } from "@contracts/videoAnimation";
import type { TitleEvaluationData } from "@contracts/titleEvaluation";

export default function CaseDetailPage() {
  const { user } = useCurrentUser();
  const { classId: rawClassId, caseId: rawCaseId } = useParams();
  const classId = Number(rawClassId);
  const caseId = Number(rawCaseId);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const validIds = Number.isInteger(classId) && classId > 0 && Number.isInteger(caseId) && caseId > 0;
  const isAdmin = user?.role === "admin";
  const previewAsStudent = isStudentPreview(searchParams, Boolean(isAdmin));
  const classCasesPath = withStudentPreview(`/classes/${classId}?tab=cases`, previewAsStudent);
  const query = trpc.cases.get.useQuery({ caseId, asStudent: previewAsStudent }, { enabled: validIds && Boolean(user), retry: false });
  const utils = trpc.useUtils();

  const { mutateAsync: saveDraft } = trpc.cases.saveDraft.useMutation();
  const handleSave = useCallback(async (data: TitleEvaluationData) => {
    await saveDraft({ caseId, data });
  }, [caseId, saveDraft]);

  const { mutateAsync: submitCase } = trpc.cases.submit.useMutation({
    onSuccess: async () => {
      toast.success("职称评聘表单已正式提交并锁定");
      await Promise.all([query.refetch(), utils.cases.list.invalidate({ classId })]);
    },
    onError: (error) => toast.error(errorMessage(error), { duration: 7000 }),
  });
  const handleSubmit = useCallback(async (data: TitleEvaluationData) => {
    await submitCase({ caseId, data });
  }, [caseId, submitCase]);

  const handleResearchChanged = useCallback(async () => {
    await Promise.all([query.refetch(), utils.cases.list.invalidate({ classId })]);
  }, [classId, query, utils]);

  if (!validIds) return <div className="page-container"><Link to="/classes" className="inline-flex min-h-11 items-center gap-2 text-primary"><ArrowLeft />返回培训班</Link><p className="mt-10 text-center text-sm text-muted-foreground">案例地址无效</p></div>;
  // 有旧缓存时也必须等本次读取完成，避免空草稿先挂载、真实草稿返回后却无法初始化。
  if (query.isLoading || (query.isFetching && !query.isFetchedAfterMount) || !user) return <div className="page-container"><div className="h-8 w-40 animate-pulse bg-muted" /><div className="mt-10 h-32 animate-pulse rounded-lg border bg-card" /><div className="mt-6 h-96 animate-pulse rounded-lg border bg-card" /></div>;
  if (query.isError || !query.data) return <div className="page-container"><Link to={classCasesPath} className="inline-flex min-h-11 items-center gap-2 text-primary"><ArrowLeft />返回班级案例</Link><div className="py-20 text-center"><p className="font-semibold">无法打开案例</p><p className="mt-2 text-sm text-muted-foreground">{query.error ? errorMessage(query.error) : "案例不存在或已归档"}</p><Button className="mt-5" variant="outline" onClick={() => query.refetch()}>重新加载</Button></div></div>;

  const trainingCase = query.data;
  if (isAdmin && !previewAsStudent) return <Navigate to={`/classes/${classId}/cases/${caseId}/submissions`} replace />;

  const ownSubmission = trainingCase.submission;
  const deadline = deadlineInfo(trainingCase.dueAt, { locked: isSubmissionLocked(ownSubmission?.status) });
  const isResearch = trainingCase.caseType === "deep_research";
  const isPpt = trainingCase.caseType === "ppt_generation";
  const isVideo = trainingCase.caseType === "video_animation";
  const isMeetingMinutes = trainingCase.caseType === "meeting_minutes";
  const artifactCaseType = isWorkbuddyArtifactCase(trainingCase.caseType) ? trainingCase.caseType : null;
  const isArtifact = artifactCaseType !== null;
  const CaseIcon = isResearch ? SearchCheck : isPpt ? Presentation : isVideo ? Clapperboard : isMeetingMinutes ? AudioLines : isArtifact ? BookOpenCheck : ClipboardList;

  return (
    <div className="page-container">
      <Link to={classCasesPath} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary"><ArrowLeft />返回班级案例</Link>
      {previewAsStudent && <div className="mt-5"><StudentPreviewBanner onExit={() => navigate(withoutStudentPreview(`/classes/${classId}/cases/${caseId}?preview=student`))} /></div>}
      <header className="mt-5 border-b pb-7">
        <div className="flex items-start gap-4"><span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary"><CaseIcon className="size-7" aria-hidden="true" /></span><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><Badge variant="secondary">{isResearch ? "WorkBuddy 深度调研" : isPpt ? "WorkBuddy PPT 制作" : isVideo ? "WorkBuddy 讲解动画视频" : isMeetingMinutes ? "WorkBuddy 会议纪要" : artifactCaseType ? `WorkBuddy ${workbuddyGuides[artifactCaseType].shortTitle}` : "内置实训案例"}</Badge>{trainingCase.status === "archived" && <Badge variant="outline">已归档</Badge>}{ownSubmission?.status === "submitted" && <Badge variant="secondary"><CheckCircle2 />已正式提交</Badge>}</div><h1 className="mt-3 break-words text-2xl font-bold tracking-tight sm:text-3xl">{formatCaseTitle(trainingCase.title, trainingCase.caseNumber)}</h1><p className="mt-3 max-w-4xl whitespace-pre-wrap text-sm leading-7 text-muted-foreground">{trainingCase.description}</p></div></div>
      </header>

      {deadline && <div className={`mt-5 flex items-start gap-3 rounded-lg border p-4 ${deadline.tone === "overdue" ? "border-red-200 bg-red-50 text-red-950" : deadline.tone === "soon" ? "border-amber-300 bg-amber-50 text-amber-950" : "border-slate-200 bg-slate-50 text-slate-900"}`}><Clock className="mt-0.5 size-5 shrink-0" aria-hidden="true" /><div><p className="text-sm font-bold">截止时间：{formatDate(deadline.due)} 23:59</p><p className="mt-1 text-xs leading-6">{deadline.tone === "done" ? "你已完成提交，截止时间仅作记录。" : deadline.tone === "overdue" ? "该案例已截止，仍可补交。建议尽快完成并正式提交。" : deadline.tone === "soon" ? "临近截止，请合理安排时间；截止当天 23:59 前仍可提交。" : "请在截止时间前完成并正式提交。"}</p></div></div>}

      {artifactCaseType && <div className="mt-5 flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4 text-blue-950"><BookOpenCheck className="mt-0.5 size-5 shrink-0" aria-hidden="true" /><div><p className="text-sm font-bold">请在 WorkBuddy 中完成{workbuddyGuides[artifactCaseType].shortTitle}</p><p className="mt-1 text-xs leading-6">按照下方专属图文步骤和手册提示词完成操作并回传成果。{workbuddyGuides[artifactCaseType].resultDescription}</p></div></div>}
      {isMeetingMinutes ? <div className="mt-5 flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4 text-blue-950"><AudioLines className="mt-0.5 size-5 shrink-0" aria-hidden="true" /><div><p className="text-sm font-bold">请在 WorkBuddy 中先转写录音，再整理结构化会议纪要</p><p className="mt-1 text-xs leading-6">下载练习录音，按照下方两段式图文步骤生成 .docx 会议纪要，再回到本页上传并正式提交。本系统只保存你回传的 Word 纪要。</p></div></div> : null}
      {isResearch ? <div className="mt-5 flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4 text-blue-950"><SearchCheck className="mt-0.5 size-5 shrink-0" aria-hidden="true" /><div><p className="text-sm font-bold">请在 WorkBuddy 中完成调研，重要结论请回到原始来源核验</p><p className="mt-1 text-xs leading-6">按照下方图文步骤生成 .docx 调研报告，再回到本页上传并正式提交。本系统不调用模型生成报告，只保存你回传的 Word 文件。</p></div></div> : isPpt ? <div className="mt-5 flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4 text-blue-950"><Presentation className="mt-0.5 size-5 shrink-0" aria-hidden="true" /><div><p className="text-sm font-bold">请根据案例一的调研报告，在 WorkBuddy 中制作 PPT</p><p className="mt-1 text-xs leading-6">按照下方图文步骤召唤 PPT 制作专家、添加调研报告并生成 .pptx 文件，再回到本页上传并正式提交。本系统只保存你回传的 PPT 成果。</p></div></div> : isVideo ? <div className="mt-5 flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4 text-blue-950"><Clapperboard className="mt-0.5 size-5 shrink-0" aria-hidden="true" /><div><p className="text-sm font-bold">请根据案例一的调研报告，在 WorkBuddy 中制作讲解动画视频</p><p className="mt-1 text-xs leading-6">安装并调用 video-shotcraft 技能，按照图文步骤生成 .mp4 视频，再回到本页上传并正式提交。本系统只保存你回传的视频成果。</p></div></div> : isMeetingMinutes || isArtifact ? null : <div className="mt-5 flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-950"><ShieldAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" /><div><p className="text-sm font-bold">培训模拟，请勿填写真实敏感信息</p><p className="mt-1 text-xs leading-5">建议使用完整、前后一致的虚构人物与虚构成果。身份证号、手机号、证书编号和联系方式均使用模拟数据。</p></div></div>}

      {isResearch ? <DeepResearchForm caseId={caseId} workbuddyDownloadUrl={trainingCase.workbuddyDownloadUrl} initialData={ownSubmission?.data as DeepResearchData | undefined} status={ownSubmission?.status} reviewComment={ownSubmission?.reviewComment} readOnly={previewAsStudent} onChanged={handleResearchChanged} /> : isPpt ? <PptGenerationForm caseId={caseId} workbuddyDownloadUrl={trainingCase.workbuddyDownloadUrl} initialData={ownSubmission?.data as PptGenerationData | undefined} status={ownSubmission?.status} reviewComment={ownSubmission?.reviewComment} readOnly={previewAsStudent} onChanged={handleResearchChanged} /> : isVideo ? <VideoAnimationForm caseId={caseId} workbuddyDownloadUrl={trainingCase.workbuddyDownloadUrl} initialData={ownSubmission?.data as VideoAnimationData | undefined} status={ownSubmission?.status} reviewComment={ownSubmission?.reviewComment} readOnly={previewAsStudent} onChanged={handleResearchChanged} /> : isMeetingMinutes ? <MeetingMinutesForm caseId={caseId} workbuddyDownloadUrl={trainingCase.workbuddyDownloadUrl} initialData={ownSubmission?.data as MeetingMinutesData | undefined} status={ownSubmission?.status} reviewComment={ownSubmission?.reviewComment} readOnly={previewAsStudent} onChanged={handleResearchChanged} /> : artifactCaseType ? <WorkbuddyArtifactForm caseId={caseId} caseType={artifactCaseType} workbuddyDownloadUrl={trainingCase.workbuddyDownloadUrl} initialData={ownSubmission?.data as WorkbuddyArtifactData | undefined} status={ownSubmission?.status} reviewComment={ownSubmission?.reviewComment} readOnly={previewAsStudent} onChanged={handleResearchChanged} /> : <TitleEvaluationForm initialData={ownSubmission?.data as TitleEvaluationData | undefined} status={ownSubmission?.status} reviewComment={ownSubmission?.reviewComment} readOnly={previewAsStudent} onSave={handleSave} onSubmit={handleSubmit} />}
    </div>
  );
}
