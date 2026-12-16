import { useEffect, useRef, useState } from "react";
import { Archive, ArrowDown, ArrowRight, ArrowUp, AudioLines, BookOpenCheck, CheckCircle2, Clapperboard, ClipboardList, Clock, Pencil, Plus, Presentation, RotateCcw, SearchCheck } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CaseCreateDialog, type CaseForEdit } from "@/components/CaseCreateDialog";
import { CaseSubmissionsPanel } from "@/components/CaseSubmissionsPanel";
import { deadlineInfo } from "@/lib/deadlines";
import { errorMessage, formatDate } from "@/lib/format";
import { trpc } from "@/providers/trpc";
import { formatCaseTitle, isSubmissionSubmitted } from "@contracts/cases";

const caseMeta = {
  title_evaluation: { icon: ClipboardList, started: "填写", manage: "管理填写情况", start: "开始填写", draft: "草稿已保存，可继续填写", continue: "继续填写", submitted: "查看已提交表单" },
  deep_research: { icon: SearchCheck, started: "开始", manage: "管理调研情况", start: "开始调研", draft: "已上传报告，可继续提交", continue: "继续上传", submitted: "查看已提交成果" },
  ppt_generation: { icon: Presentation, started: "开始", manage: "管理 PPT 提交", start: "开始制作", draft: "已上传 PPT，可继续提交", continue: "继续上传", submitted: "查看已提交 PPT" },
  video_animation: { icon: Clapperboard, started: "开始", manage: "管理视频提交", start: "开始制作", draft: "已上传视频，可继续提交", continue: "继续上传", submitted: "查看已提交视频" },
  meeting_minutes: { icon: AudioLines, started: "开始", manage: "管理纪要提交", start: "开始整理", draft: "已上传纪要，可继续提交", continue: "继续上传", submitted: "查看已提交纪要" },
  official_document: { icon: BookOpenCheck, started: "开始", manage: "管理公文提交", start: "开始起草", draft: "已上传公文，可继续提交", continue: "继续上传", submitted: "查看已提交公文" },
  onboarding_plan: { icon: BookOpenCheck, started: "开始", manage: "管理培训计划提交", start: "开始制定", draft: "已上传成果，可继续提交", continue: "继续上传", submitted: "查看已提交成果" },
  recruitment_poster: { icon: BookOpenCheck, started: "开始", manage: "管理海报提交", start: "开始设计", draft: "已上传海报，可继续提交", continue: "继续上传", submitted: "查看已提交海报" },
  resume_screening: { icon: BookOpenCheck, started: "开始", manage: "管理筛选成果", start: "开始筛选", draft: "已上传成果，可继续提交", continue: "继续上传", submitted: "查看已提交成果" },
  portfolio_website: { icon: BookOpenCheck, started: "开始", manage: "管理网站提交", start: "开始搭建", draft: "已上传网站，可继续提交", continue: "继续上传", submitted: "查看已提交网站" },
  visual_explainer: { icon: BookOpenCheck, started: "开始", manage: "管理信息图提交", start: "开始制作", draft: "已上传信息图，可继续提交", continue: "继续上传", submitted: "查看已提交信息图" },
  custom_skill_expert: { icon: BookOpenCheck, started: "开始", manage: "管理项目提交", start: "开始项目", draft: "已上传项目，可继续提交", continue: "继续上传", submitted: "查看已提交项目" },
};

export function ClassCases({ classId, isAdmin, newCaseIds = [] }: { classId: number; isAdmin: boolean; newCaseIds?: number[] }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [reviewCaseId, setReviewCaseId] = useState<number | null>(() => Number(searchParams.get("review")) || null);
  const reviewPanelRef = useRef<HTMLDivElement>(null);
  const utils = trpc.useUtils();
  const query = trpc.cases.list.useQuery({ classId }, { retry: false });
  const [createOpen, setCreateOpen] = useState(false);
  const [editingCase, setEditingCase] = useState<CaseForEdit | null>(null);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const reviewCase = query.data?.find((item) => item.id === reviewCaseId);

  useEffect(() => {
    if (!reviewCaseId) return;
    const frame = window.requestAnimationFrame(() => reviewPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    return () => window.cancelAnimationFrame(frame);
  }, [reviewCaseId]);

  function openReview(caseId: number) {
    setReviewCaseId(caseId);
    setSearchParams({ tab: "cases", review: String(caseId) });
  }

  function closeReview() {
    setReviewCaseId(null);
    setSearchParams({ tab: "cases" });
  }

  const setStatus = trpc.cases.setStatus.useMutation({
    onMutate: ({ caseId }) => setPendingId(caseId),
    onSuccess: async (_result, input) => {
      toast.success(input.status === "archived" ? "案例已归档，学员入口已关闭" : "案例已恢复，学员可以继续填写");
      await utils.cases.list.invalidate({ classId });
      await utils.admin.overview.invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
    onSettled: () => setPendingId(null),
  });

  const reorder = trpc.cases.reorder.useMutation({
    onMutate: () => setPendingId(-1),
    onSuccess: async () => {
      toast.success("案例顺序已更新，序号已重新生成");
      await utils.cases.list.invalidate({ classId });
      await utils.admin.overview.invalidate();
      await utils.cases.get.invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
    onSettled: () => setPendingId(null),
  });

  function moveCase(index: number, direction: -1 | 1) {
    if (!query.data) return;
    const target = index + direction;
    if (target < 0 || target >= query.data.length) return;
    const caseIds = query.data.map((item) => item.id);
    [caseIds[index], caseIds[target]] = [caseIds[target], caseIds[index]];
    reorder.mutate({ classId, caseIds });
  }

  return (
    <section aria-labelledby="cases-heading">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div><h2 id="cases-heading" className="text-lg font-bold">班级案例</h2><p className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground">{isAdmin ? "批量添加案例，通过上移、下移控制序号，并配置截止日期与 WorkBuddy 下载链接。" : "在系统内完成案例任务。表单内容、Word 报告、PPT、视频和会议纪要均保存在账号中，刷新或更换设备后仍可继续。"}</p></div>
        {isAdmin && <Button onClick={() => setCreateOpen(true)}><Plus />添加案例</Button>}
      </div>

      {query.isLoading ? (
        <div className="mt-5 space-y-3">{[1, 2].map((item) => <div key={item} className="h-40 animate-pulse rounded-lg border bg-card" />)}</div>
      ) : query.isError ? (
        <div className="mt-5 rounded-lg border border-dashed py-16 text-center"><p className="font-semibold">案例加载失败</p><p className="mt-2 text-sm text-muted-foreground">{errorMessage(query.error)}</p><Button className="mt-5" variant="outline" onClick={() => query.refetch()}>重新加载</Button></div>
      ) : !query.data?.length ? (
        <div className="mt-5 flex flex-col items-center rounded-lg border border-dashed py-20 text-center">
          <ClipboardList className="size-10 text-muted-foreground" aria-hidden="true" />
          <p className="mt-4 font-semibold">{isAdmin ? "这个班级还没有案例" : "暂无开放的案例"}</p>
          <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">{isAdmin ? "可一次添加多个案例，再通过上移、下移调整案例序号。" : "请等待管理员添加并开放案例。"}</p>
          {isAdmin && <Button className="mt-5" onClick={() => setCreateOpen(true)}><Plus />添加第一个案例</Button>}
        </div>
      ) : (
        <div className="mt-5 grid gap-4 xl:grid-cols-2">
          {query.data.map((item, index) => {
            const meta = caseMeta[item.caseType];
            const CaseIcon = meta.icon;
            const deadline = deadlineInfo(item.dueAt, { locked: isSubmissionSubmitted(item.submissionStatus) });
            return (
            <article key={item.id} className="flex min-w-0 flex-col rounded-lg border bg-card p-5 sm:p-6">
              <div className="flex items-start gap-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary"><CaseIcon className="size-6" aria-hidden="true" /></span>
                <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="break-words text-base font-bold">{formatCaseTitle(item.title, item.caseNumber)}</h3>{newCaseIds.includes(item.id) && <Badge variant="secondary">新</Badge>}{deadline?.tone === "overdue" && !isSubmissionSubmitted(item.submissionStatus) && <Badge variant="destructive"><Clock />已截止</Badge>}{deadline?.tone === "soon" && !isSubmissionSubmitted(item.submissionStatus) && <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800"><Clock />{deadline.label}</Badge>}{item.status === "archived" && <Badge variant="outline">已归档</Badge>}{!isAdmin && <Badge variant={isSubmissionSubmitted(item.submissionStatus) ? "secondary" : "outline"}><CheckCircle2 />{isSubmissionSubmitted(item.submissionStatus) ? "已提交" : "未提交"}</Badge>}</div><p className="mt-2 line-clamp-3 text-xs leading-5 text-muted-foreground">{item.description || "暂无案例说明"}</p>{deadline && <p className={`mt-2 flex items-center gap-1.5 text-xs ${deadline.tone === "overdue" ? "text-destructive" : deadline.tone === "soon" ? "text-amber-700" : "text-muted-foreground"}`}><Clock className="size-3.5" />截止 {formatDate(deadline.due)}{deadline.tone === "done" ? " · 已完成" : deadline.tone === "overdue" ? " · 已截止，可补交" : deadline.tone === "soon" ? ` · ${deadline.label}` : ""}</p>}</div>
              </div>

              {isAdmin ? (
                <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 border-t pt-4 text-xs text-muted-foreground"><span className="flex items-center gap-1.5"><CheckCircle2 className="size-4" />{item.submittedCount ?? 0} 人已提交</span><span>共 {item.submissionCount ?? 0} 条填写记录</span><span>更新于 {formatDate(item.updatedAt)}</span></div>
              ) : (
                <div className="mt-5 border-t pt-4"><div className="flex items-center justify-between gap-3 text-xs"><span className="text-muted-foreground">{isSubmissionSubmitted(item.submissionStatus) ? `提交于 ${item.submittedAt ? formatDate(item.submittedAt) : "已完成"}` : "尚未提交"}</span><span className="font-semibold text-primary">{item.progress}%</span></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${item.progress}%` }} /></div></div>
              )}

              <div className="mt-5 flex flex-wrap justify-end gap-2">
                {isAdmin && <div className="mr-auto flex gap-2" aria-label={`调整${formatCaseTitle(item.title, item.caseNumber)}的顺序`}>
                  <Button type="button" variant="outline" size="sm" disabled={index === 0 || pendingId !== null} onClick={() => moveCase(index, -1)}><ArrowUp />上移</Button>
                  <Button type="button" variant="outline" size="sm" disabled={index === query.data.length - 1 || pendingId !== null} onClick={() => moveCase(index, 1)}><ArrowDown />下移</Button>
                </div>}
                {isAdmin && <Button type="button" variant="ghost" disabled={pendingId !== null} onClick={() => setEditingCase(item)}><Pencil />配置案例</Button>}
                {isAdmin && <Button type="button" variant="ghost" disabled={pendingId !== null} onClick={() => setStatus.mutate({ caseId: item.id, status: item.status === "active" ? "archived" : "active" })}>{item.status === "active" ? <Archive /> : <RotateCcw />}{pendingId === item.id ? "处理中…" : item.status === "active" ? "归档案例" : "恢复案例"}</Button>}
                <Button type="button" onClick={() => { if (isAdmin) openReview(item.id); else navigate(`/classes/${classId}/cases/${item.id}`); }}>{isAdmin ? "查看提交" : isSubmissionSubmitted(item.submissionStatus) ? meta.submitted : item.submissionStatus === "draft" || item.submissionStatus === "returned" ? meta.continue : meta.start}<ArrowRight /></Button>
              </div>
            </article>
            );
          })}
        </div>
      )}
      {isAdmin && reviewCase && <div ref={reviewPanelRef} className="scroll-mt-20"><CaseSubmissionsPanel key={reviewCase.id} caseId={reviewCase.id} caseType={reviewCase.caseType} caseTitle={formatCaseTitle(reviewCase.title, reviewCase.caseNumber)} workbuddyDownloadUrl={reviewCase.workbuddyDownloadUrl} onClose={closeReview} /></div>}
      {isAdmin && createOpen && <CaseCreateDialog classId={classId} open onOpenChange={setCreateOpen} />}
      {isAdmin && editingCase && <CaseCreateDialog key={editingCase.id} classId={classId} open trainingCase={editingCase} onOpenChange={(open) => { if (!open) setEditingCase(null); }} />}
    </section>
  );
}
