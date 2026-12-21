import { useMemo, useState } from "react";
import { Download, Eye, FileClock, Search, Users, ClipboardCheck } from "lucide-react";
import { toast } from "sonner";
import { DeepResearchForm } from "@/components/deep-research/DeepResearchForm";
import { MeetingMinutesForm } from "@/components/meeting-minutes/MeetingMinutesForm";
import { ReviewSubmissionDialog } from "@/components/ReviewSubmissionDialog";
import { WorkbuddyArtifactForm } from "@/components/workbuddy-artifact/WorkbuddyArtifactForm";
import { PptGenerationForm } from "@/components/ppt-generation/PptGenerationForm";
import { TitleEvaluationForm } from "@/components/title-evaluation/TitleEvaluationForm";
import { VideoAnimationForm } from "@/components/video-animation/VideoAnimationForm";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { downloadCaseSubmissionPack } from "@/lib/downloadCasePack";
import { errorMessage, formatDate } from "@/lib/format";
import { buildSubmissionsCsv, filterSubmissions, isSubmittedStatus, submissionCounts, submissionStatusLabel, type SubmissionFilter } from "@/lib/submissionFilters";
import { trpc } from "@/providers/trpc";
import type { DeepResearchData } from "@contracts/deepResearch";
import type { MeetingMinutesData } from "@contracts/meetingMinutes";
import { isWorkbuddyArtifactCase, type WorkbuddyArtifactCaseType, type WorkbuddyArtifactData } from "@contracts/workbuddyArtifacts";
import { workbuddyGuides } from "@/components/workbuddy-artifact/config";
import type { PptGenerationData } from "@contracts/pptGeneration";
import type { TitleEvaluationData } from "@contracts/titleEvaluation";
import type { VideoAnimationData } from "@contracts/videoAnimation";

type CaseType = "title_evaluation" | "deep_research" | "ppt_generation" | "video_animation" | "meeting_minutes" | WorkbuddyArtifactCaseType;

export function CaseSubmissionsPanel({ caseId, caseType, caseTitle, workbuddyDownloadUrl, onClose }: {
  caseId: number;
  caseType: CaseType;
  caseTitle?: string;
  workbuddyDownloadUrl: string;
  onClose: () => void;
}) {
  const [selectedSubmissionId, setSelectedSubmissionId] = useState<number | null>(null);
  const [filter, setFilter] = useState<SubmissionFilter>("all");
  const [search, setSearch] = useState("");
  const [reviewTarget, setReviewTarget] = useState<{ submissionId: number; name: string } | null>(null);
  const [packing, setPacking] = useState(false);
  const utils = trpc.useUtils();
  const submissionsQuery = trpc.cases.submissions.useQuery({ caseId }, { retry: false });
  const detailQuery = trpc.cases.submissionDetail.useQuery({ submissionId: selectedSubmissionId ?? 0 }, { enabled: Boolean(selectedSubmissionId), retry: false });
  const review = trpc.cases.reviewSubmission.useMutation({
    onSuccess: async (result, variables) => {
      toast.success(result.cleared ? "已清空内容并驳回" : variables.decision === "returned" ? "已驳回，内容已保留" : "复核通过");
      setReviewTarget(null);
      await Promise.all([
        utils.cases.submissions.invalidate({ caseId }),
        utils.cases.submissionDetail.invalidate(),
        utils.classes.list.invalidate(),
      ]);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const isResearch = caseType === "deep_research";
  const isPpt = caseType === "ppt_generation";
  const isVideo = caseType === "video_animation";
  const isMeetingMinutes = caseType === "meeting_minutes";
  const isArtifact = isWorkbuddyArtifactCase(caseType);
  const activityLabel = isArtifact ? workbuddyGuides[caseType].shortTitle : isResearch ? "调研" : isPpt ? "PPT 制作" : isVideo ? "视频制作" : isMeetingMinutes ? "纪要整理" : "填写";
  const resultLabel = isArtifact ? workbuddyGuides[caseType].resultNoun : isResearch ? "调研成果" : isPpt ? "PPT 成果" : isVideo ? "视频成果" : isMeetingMinutes ? "会议纪要" : "表单";
  const submissions = useMemo(() => submissionsQuery.data ?? [], [submissionsQuery.data]);
  const counts = useMemo(() => submissionCounts(submissions), [submissions]);
  const filtered = useMemo(() => filterSubmissions(submissions, { filter, search }), [submissions, filter, search]);
  const hasFilter = filter !== "all" || search.trim().length > 0;
  const filterOptions: Array<{ key: SubmissionFilter; label: string; count: number }> = [
    { key: "all", label: "全部", count: counts.all },
    { key: "submitted", label: "已提交", count: counts.submitted },
    { key: "notSubmitted", label: "未提交", count: counts.notSubmitted },
  ];

  function exportCsv() {
    if (!filtered.length) return;
    const csv = buildSubmissionsCsv(filtered);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    // The user-visible case title may contain characters Windows rejects in file names.
    // eslint-disable-next-line no-control-regex
    const baseName = (caseTitle || `学员${activityLabel}情况`).replace(/[\\/:*?"<>|\x00-\x1f]/g, "_").trim().slice(0, 80) || "学员提交情况";
    anchor.href = url;
    anchor.download = `${baseName}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    toast.success(`已导出 ${filtered.length} 名学员的提交情况`);
  }

  async function downloadPack() {
    setPacking(true);
    try {
      const fileName = await downloadCaseSubmissionPack(caseId);
      toast.success(`已打包下载 ${fileName}`);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setPacking(false);
    }
  }

  return (
    <section className="mt-8 border-t pt-7" aria-labelledby="submission-list-heading">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="submission-list-heading" className="flex items-center gap-2 text-lg font-bold"><Users className="size-5 text-primary" />学员{activityLabel}情况</h2>
          <p className="mt-1 text-xs text-muted-foreground">{caseTitle ? `${caseTitle} · ` : ""}仅统计当前已解锁本班的在册学员。点击“查看{resultLabel}”可只读检查具体内容。</p>
        </div>
        <div className="flex items-center gap-2">
          {submissionsQuery.data && <Badge variant="outline">共 {counts.all} 名学员{hasFilter ? ` · 显示 ${filtered.length}` : ""}</Badge>}
          <Button variant="ghost" size="sm" onClick={onClose}>收起提交</Button>
        </div>
      </div>

      {submissionsQuery.data && submissions.length > 0 && (
        <div className="mt-5 flex flex-col gap-3 rounded-lg border bg-card p-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2" role="group" aria-label="筛选学员提交状态">
            {filterOptions.map((option) => (
              <button key={option.key} type="button" aria-pressed={filter === option.key} onClick={() => setFilter(option.key)} className={`min-h-9 rounded-full border px-3 text-sm font-medium transition-colors ${filter === option.key ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:border-primary/45 hover:text-foreground"}`}>
                {option.label}<span className="ml-1 text-xs opacity-70">{option.count}</span>
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input className="form-input pl-9" placeholder="搜索姓名、账号或手机号" value={search} onChange={(event) => setSearch(event.target.value)} aria-label="搜索学员" />
            </div>
            <Button variant="outline" onClick={exportCsv} disabled={!filtered.length}><Download />导出 CSV</Button>
            <Button variant="outline" onClick={() => void downloadPack()} disabled={packing || counts.submitted === 0}><Download />{packing ? "打包中…" : "一键下载作品"}</Button>
          </div>
        </div>
      )}

      {submissionsQuery.isLoading ? <div className="mt-5 h-52 animate-pulse rounded-lg border bg-card" /> : submissionsQuery.isError ? <div className="mt-5 rounded-lg border border-dashed py-14 text-center"><p className="text-sm font-semibold">学员进度加载失败</p><p className="mt-2 text-xs text-muted-foreground">{errorMessage(submissionsQuery.error)}</p><Button className="mt-4" variant="outline" onClick={() => submissionsQuery.refetch()}>重试</Button></div> : !submissions.length ? <div className="mt-5 rounded-lg border border-dashed py-14 text-center text-sm text-muted-foreground">当前没有已解锁本班的学员</div> : !filtered.length ? <div className="mt-5 rounded-lg border border-dashed py-14 text-center"><p className="text-sm font-semibold">没有找到匹配的学员</p><p className="mt-2 text-xs text-muted-foreground">试试其他关键词，或清除筛选条件。</p><Button className="mt-4" variant="outline" onClick={() => { setFilter("all"); setSearch(""); }}>清除筛选</Button></div> : <div className="mt-5 divide-y rounded-lg border bg-card px-4 sm:px-5">
        {filtered.map((item) => <article key={item.userId} className="flex min-w-0 flex-col gap-4 py-5 md:flex-row md:items-center">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-bold">{item.name}</h3><span className="text-xs text-muted-foreground">@{item.username}</span>{item.userStatus !== "active" && <Badge variant="outline">已停用</Badge>}<Badge variant={isSubmittedStatus(item.status) ? "secondary" : "outline"}>{submissionStatusLabel(item.status)}</Badge></div>
            <div className="mt-3 flex items-center gap-3"><div className="h-1.5 max-w-52 flex-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${item.progress ?? 0}%` }} /></div><span className="text-xs font-semibold text-primary">{item.progress ?? 0}%</span></div>
            <p className="mt-2 text-xs text-muted-foreground">{item.submittedAt ? `正式提交：${formatDate(item.submittedAt)}` : item.updatedAt ? `最近保存：${formatDate(item.updatedAt)}` : "尚无填写记录"}</p>
            {item.reviewComment && <p className="mt-1 text-xs leading-5 text-muted-foreground">复核意见：{item.reviewComment}</p>}
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {item.status === "submitted" && item.submissionId && <Button size="sm" title="可选择通过、驳回保留内容或清空重填" onClick={() => setReviewTarget({ submissionId: item.submissionId!, name: item.name })}><ClipboardCheck />复核/驳回</Button>}
            {item.submissionId ? <Button variant="outline" className="shrink-0" onClick={() => setSelectedSubmissionId(item.submissionId)}><Eye />查看{resultLabel}</Button> : <span className="inline-flex min-h-11 items-center gap-2 text-xs text-muted-foreground"><FileClock className="size-4" />等待学员开始</span>}
          </div>
        </article>)}
      </div>}

      {selectedSubmissionId && <div className="mt-10 border-t pt-7">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h3 className="text-lg font-bold">学员{resultLabel}详情</h3><p className="mt-1 text-xs text-muted-foreground">管理员只读视图，不可代学员修改、运行或提交。</p></div><Button variant="ghost" onClick={() => setSelectedSubmissionId(null)}>收起详情</Button></div>
        {detailQuery.isLoading ? <div className="mt-5 h-96 animate-pulse rounded-lg border bg-card" /> : detailQuery.isError || !detailQuery.data ? <div className="mt-5 rounded-lg border border-dashed py-12 text-center"><p className="text-sm font-semibold">学员详情加载失败</p><p className="mt-2 text-xs text-muted-foreground">{detailQuery.error ? errorMessage(detailQuery.error) : "记录不存在"}</p><Button className="mt-4" variant="outline" onClick={() => detailQuery.refetch()}>重试</Button></div> : <div className="mt-4">
          <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-4 text-sm"><span className="font-bold">{detailQuery.data.userName}</span><span className="text-xs text-muted-foreground">@{detailQuery.data.username}</span><Badge variant={isSubmittedStatus(detailQuery.data.status) ? "secondary" : "outline"}>{submissionStatusLabel(detailQuery.data.status)}</Badge></div>
          {detailQuery.data.caseType === "deep_research" ? <DeepResearchForm key={detailQuery.data.id} caseId={detailQuery.data.caseId} workbuddyDownloadUrl={workbuddyDownloadUrl} submissionId={detailQuery.data.id} initialData={detailQuery.data.data as DeepResearchData} status={detailQuery.data.status} reviewComment={detailQuery.data.reviewComment} readOnly /> : detailQuery.data.caseType === "ppt_generation" ? <PptGenerationForm key={detailQuery.data.id} caseId={detailQuery.data.caseId} workbuddyDownloadUrl={workbuddyDownloadUrl} submissionId={detailQuery.data.id} initialData={detailQuery.data.data as PptGenerationData} status={detailQuery.data.status} reviewComment={detailQuery.data.reviewComment} readOnly /> : detailQuery.data.caseType === "video_animation" ? <VideoAnimationForm key={detailQuery.data.id} caseId={detailQuery.data.caseId} workbuddyDownloadUrl={workbuddyDownloadUrl} submissionId={detailQuery.data.id} initialData={detailQuery.data.data as VideoAnimationData} status={detailQuery.data.status} reviewComment={detailQuery.data.reviewComment} readOnly /> : detailQuery.data.caseType === "meeting_minutes" ? <MeetingMinutesForm key={detailQuery.data.id} caseId={detailQuery.data.caseId} workbuddyDownloadUrl={workbuddyDownloadUrl} submissionId={detailQuery.data.id} initialData={detailQuery.data.data as MeetingMinutesData} status={detailQuery.data.status} reviewComment={detailQuery.data.reviewComment} readOnly /> : isWorkbuddyArtifactCase(detailQuery.data.caseType) ? <WorkbuddyArtifactForm key={detailQuery.data.id} caseId={detailQuery.data.caseId} caseType={detailQuery.data.caseType} workbuddyDownloadUrl={workbuddyDownloadUrl} submissionId={detailQuery.data.id} initialData={detailQuery.data.data as WorkbuddyArtifactData} status={detailQuery.data.status} reviewComment={detailQuery.data.reviewComment} readOnly /> : <TitleEvaluationForm key={detailQuery.data.id} initialData={detailQuery.data.data as TitleEvaluationData} status={detailQuery.data.status} reviewComment={detailQuery.data.reviewComment} readOnly />}
        </div>}
      </div>}

      {reviewTarget && (
        <ReviewSubmissionDialog
          key={reviewTarget.submissionId}
          open
          onOpenChange={(open) => { if (!open) setReviewTarget(null); }}
          studentName={reviewTarget.name}
          resultLabel={resultLabel}
          pending={review.isPending}
          onConfirm={(decision, comment) => review.mutate({ submissionId: reviewTarget.submissionId, decision, comment })}
        />
      )}
    </section>
  );
}
