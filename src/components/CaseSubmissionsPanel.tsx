import { useState } from "react";
import { Eye, FileClock, Users } from "lucide-react";
import { DeepResearchForm } from "@/components/deep-research/DeepResearchForm";
import { MeetingMinutesForm } from "@/components/meeting-minutes/MeetingMinutesForm";
import { WorkbuddyArtifactForm } from "@/components/workbuddy-artifact/WorkbuddyArtifactForm";
import { PptGenerationForm } from "@/components/ppt-generation/PptGenerationForm";
import { TitleEvaluationForm } from "@/components/title-evaluation/TitleEvaluationForm";
import { VideoAnimationForm } from "@/components/video-animation/VideoAnimationForm";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { errorMessage, formatDate } from "@/lib/format";
import { trpc } from "@/providers/trpc";
import type { DeepResearchData } from "@contracts/deepResearch";
import type { MeetingMinutesData } from "@contracts/meetingMinutes";
import { isWorkbuddyArtifactCase, type WorkbuddyArtifactCaseType, type WorkbuddyArtifactData } from "@contracts/workbuddyArtifacts";
import { workbuddyGuides } from "@/components/workbuddy-artifact/config";
import type { PptGenerationData } from "@contracts/pptGeneration";
import type { TitleEvaluationData } from "@contracts/titleEvaluation";
import type { VideoAnimationData } from "@contracts/videoAnimation";

type CaseType = "title_evaluation" | "deep_research" | "ppt_generation" | "video_animation" | "meeting_minutes" | WorkbuddyArtifactCaseType;

export function CaseSubmissionsPanel({ caseId, caseType, workbuddyDownloadUrl, onClose }: {
  caseId: number;
  caseType: CaseType;
  workbuddyDownloadUrl: string;
  onClose: () => void;
}) {
  const [selectedSubmissionId, setSelectedSubmissionId] = useState<number | null>(null);
  const submissionsQuery = trpc.cases.submissions.useQuery({ caseId }, { retry: false });
  const detailQuery = trpc.cases.submissionDetail.useQuery({ submissionId: selectedSubmissionId ?? 0 }, { enabled: Boolean(selectedSubmissionId), retry: false });
  const isResearch = caseType === "deep_research";
  const isPpt = caseType === "ppt_generation";
  const isVideo = caseType === "video_animation";
  const isMeetingMinutes = caseType === "meeting_minutes";
  const isArtifact = isWorkbuddyArtifactCase(caseType);
  const activityLabel = isArtifact ? workbuddyGuides[caseType].shortTitle : isResearch ? "调研" : isPpt ? "PPT 制作" : isVideo ? "视频制作" : isMeetingMinutes ? "纪要整理" : "填写";
  const resultLabel = isArtifact ? workbuddyGuides[caseType].resultNoun : isResearch ? "调研成果" : isPpt ? "PPT 成果" : isVideo ? "视频成果" : isMeetingMinutes ? "会议纪要" : "表单";
  const fileCase = isResearch || isPpt || isVideo || isMeetingMinutes || isArtifact;

  return (
    <section className="mt-8 border-t pt-7" aria-labelledby="submission-list-heading">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div><h2 id="submission-list-heading" className="flex items-center gap-2 text-lg font-bold"><Users className="size-5 text-primary" />学员{activityLabel}情况</h2><p className="mt-1 text-xs text-muted-foreground">仅统计当前已解锁本班的在册学员。点击“查看{resultLabel}”可只读检查具体内容。</p></div>
        <div className="flex items-center gap-2">{submissionsQuery.data && <Badge variant="outline">共 {submissionsQuery.data.length} 名学员</Badge>}<Button variant="ghost" size="sm" onClick={onClose}>收起提交</Button></div>
      </div>

      {submissionsQuery.isLoading ? <div className="mt-5 h-52 animate-pulse rounded-lg border bg-card" /> : submissionsQuery.isError ? <div className="mt-5 rounded-lg border border-dashed py-14 text-center"><p className="text-sm font-semibold">学员进度加载失败</p><p className="mt-2 text-xs text-muted-foreground">{errorMessage(submissionsQuery.error)}</p><Button className="mt-4" variant="outline" onClick={() => submissionsQuery.refetch()}>重试</Button></div> : !submissionsQuery.data?.length ? <div className="mt-5 rounded-lg border border-dashed py-14 text-center text-sm text-muted-foreground">当前没有已解锁本班的学员</div> : <div className="mt-5 divide-y rounded-lg border bg-card px-4 sm:px-5">
        {submissionsQuery.data.map((item) => <article key={item.userId} className="flex min-w-0 flex-col gap-4 py-5 md:flex-row md:items-center">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-bold">{item.name}</h3><span className="text-xs text-muted-foreground">@{item.username}</span>{item.userStatus !== "active" && <Badge variant="outline">已停用</Badge>}{item.status === "submitted" ? <Badge variant="secondary">已提交</Badge> : item.status === "draft" ? <Badge variant="outline">{fileCase ? "进行中" : "草稿"}</Badge> : <Badge variant="outline">未开始</Badge>}</div>
            <div className="mt-3 flex items-center gap-3"><div className="h-1.5 max-w-52 flex-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${item.progress ?? 0}%` }} /></div><span className="text-xs font-semibold text-primary">{item.progress ?? 0}%</span></div>
            <p className="mt-2 text-xs text-muted-foreground">{item.submittedAt ? `正式提交：${formatDate(item.submittedAt)}` : item.updatedAt ? `最近保存：${formatDate(item.updatedAt)}` : "尚无填写记录"}</p>
          </div>
          {item.submissionId ? <Button variant="outline" className="shrink-0" onClick={() => setSelectedSubmissionId(item.submissionId)}><Eye />查看{resultLabel}</Button> : <span className="inline-flex min-h-11 items-center gap-2 text-xs text-muted-foreground"><FileClock className="size-4" />等待学员开始</span>}
        </article>)}
      </div>}

      {selectedSubmissionId && <div className="mt-10 border-t pt-7">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h3 className="text-lg font-bold">学员{resultLabel}详情</h3><p className="mt-1 text-xs text-muted-foreground">管理员只读视图，不可代学员修改、运行或提交。</p></div><Button variant="ghost" onClick={() => setSelectedSubmissionId(null)}>收起详情</Button></div>
        {detailQuery.isLoading ? <div className="mt-5 h-96 animate-pulse rounded-lg border bg-card" /> : detailQuery.isError || !detailQuery.data ? <div className="mt-5 rounded-lg border border-dashed py-12 text-center"><p className="text-sm font-semibold">学员详情加载失败</p><p className="mt-2 text-xs text-muted-foreground">{detailQuery.error ? errorMessage(detailQuery.error) : "记录不存在"}</p><Button className="mt-4" variant="outline" onClick={() => detailQuery.refetch()}>重试</Button></div> : <div className="mt-4">
          <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-4 text-sm"><span className="font-bold">{detailQuery.data.userName}</span><span className="text-xs text-muted-foreground">@{detailQuery.data.username}</span><Badge variant={detailQuery.data.status === "submitted" ? "secondary" : "outline"}>{detailQuery.data.status === "submitted" ? "已正式提交" : fileCase ? "进行中" : "草稿"}</Badge></div>
          {detailQuery.data.caseType === "deep_research" ? <DeepResearchForm key={detailQuery.data.id} caseId={detailQuery.data.caseId} workbuddyDownloadUrl={workbuddyDownloadUrl} submissionId={detailQuery.data.id} initialData={detailQuery.data.data as DeepResearchData} status={detailQuery.data.status} readOnly /> : detailQuery.data.caseType === "ppt_generation" ? <PptGenerationForm key={detailQuery.data.id} caseId={detailQuery.data.caseId} workbuddyDownloadUrl={workbuddyDownloadUrl} submissionId={detailQuery.data.id} initialData={detailQuery.data.data as PptGenerationData} status={detailQuery.data.status} readOnly /> : detailQuery.data.caseType === "video_animation" ? <VideoAnimationForm key={detailQuery.data.id} caseId={detailQuery.data.caseId} workbuddyDownloadUrl={workbuddyDownloadUrl} submissionId={detailQuery.data.id} initialData={detailQuery.data.data as VideoAnimationData} status={detailQuery.data.status} readOnly /> : detailQuery.data.caseType === "meeting_minutes" ? <MeetingMinutesForm key={detailQuery.data.id} caseId={detailQuery.data.caseId} workbuddyDownloadUrl={workbuddyDownloadUrl} submissionId={detailQuery.data.id} initialData={detailQuery.data.data as MeetingMinutesData} status={detailQuery.data.status} readOnly /> : isWorkbuddyArtifactCase(detailQuery.data.caseType) ? <WorkbuddyArtifactForm key={detailQuery.data.id} caseId={detailQuery.data.caseId} caseType={detailQuery.data.caseType} workbuddyDownloadUrl={workbuddyDownloadUrl} submissionId={detailQuery.data.id} initialData={detailQuery.data.data as WorkbuddyArtifactData} status={detailQuery.data.status} readOnly /> : <TitleEvaluationForm key={detailQuery.data.id} initialData={detailQuery.data.data as TitleEvaluationData} status={detailQuery.data.status} readOnly />}
        </div>}
      </div>}
    </section>
  );
}
