import { useMemo, useState } from "react";
import { Activity, ArrowRight, AudioLines, BookOpenCheck, BookOpenText, CheckCircle2, Clapperboard, ClipboardList, FileText, Layers3, Plus, SearchCheck, UsersRound } from "lucide-react";
import { Link } from "react-router";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { errorMessage, formatDate } from "@/lib/format";
import { trpc } from "@/providers/trpc";

const caseTypeLabels = {
  title_evaluation: "职称评聘",
  deep_research: "深度调研",
  ppt_generation: "PPT 制作",
  video_animation: "讲解动画视频",
  meeting_minutes: "会议纪要",
  official_document: "正式公文",
  onboarding_plan: "入职培训",
  recruitment_poster: "招聘海报",
  resume_screening: "简历初筛",
  portfolio_website: "作品集网站",
  visual_explainer: "信息图",
  custom_skill_expert: "Skill 综合项目",
};

const compareSortOptions = [
  { key: "completion", label: "提交率" },
  { key: "pending", label: "待复核" },
  { key: "members", label: "成员数" },
  { key: "name", label: "名称" },
] as const;

export default function AdminOverviewPage() {
  const query = trpc.admin.overview.useQuery(undefined, { refetchInterval: 30_000 });
  const [compareSort, setCompareSort] = useState<(typeof compareSortOptions)[number]["key"]>("completion");
  const classesData = useMemo(() => query.data?.classes ?? [], [query.data?.classes]);
  const sortedClasses = useMemo(() => [...classesData].sort((first, second) => {
    if (compareSort === "pending") return second.pendingReviewCount - first.pendingReviewCount || second.completionRate - first.completionRate;
    if (compareSort === "members") return second.memberCount - first.memberCount || second.completionRate - first.completionRate;
    if (compareSort === "name") return first.name.localeCompare(second.name, "zh-CN");
    return second.completionRate - first.completionRate || second.memberCount - first.memberCount;
  }), [classesData, compareSort]);

  if (query.isLoading) return <div className="page-container"><div className="h-10 w-56 animate-pulse bg-muted" /><div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[1, 2, 3, 4].map((item) => <div key={item} className="h-36 animate-pulse rounded-lg border bg-card" />)}</div></div>;
  if (query.isError || !query.data) return <div className="page-container"><div className="mt-10 rounded-lg border border-dashed py-20 text-center"><p className="font-semibold">数据概览加载失败</p><p className="mt-2 text-sm text-muted-foreground">{query.error ? errorMessage(query.error) : "暂无数据"}</p><Button className="mt-5" variant="outline" onClick={() => query.refetch()}>重新加载</Button></div></div>;

  const { stats, caseTypes, classes, recentSubmissions } = query.data;
  const submissionRate = stats.submissionCount ? Math.round(stats.submittedCount / stats.submissionCount * 100) : 0;
  const cards = [
    { label: "开放班次", value: stats.activeClassCount, note: `共 ${stats.classCount} 个班次`, icon: BookOpenText, to: "/classes" },
    { label: "正常用户", value: stats.userCount, note: `${stats.activeSessionCount} 个有效会话`, icon: UsersRound, to: "/admin/users" },
    { label: "开放案例", value: stats.activeCaseCount, note: `共 ${stats.caseCount} 个案例`, icon: Layers3, to: "/admin/cases" },
    { label: "正式提交", value: stats.submittedCount, note: `共 ${stats.submissionCount} 条填写记录`, icon: CheckCircle2, to: "/admin/cases" },
  ];

  return (
    <div className="page-container">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-sm font-semibold text-primary">管理工作台</p><h1 className="mt-1 text-3xl font-bold tracking-tight">数据概览</h1><p className="mt-2 text-sm text-muted-foreground">集中查看班次、案例、用户和学员提交情况。</p></div>
        <div className="flex flex-wrap gap-2"><Button asChild variant="outline"><Link to="/admin/monitoring"><Activity />系统监控</Link></Button><Button asChild><Link to="/admin/cases"><Plus />添加案例</Link></Button></div>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => <Link key={card.label} to={card.to} className="group rounded-xl border bg-card p-5 transition-colors hover:border-primary/45">
          <div className="flex items-center justify-between"><span className="text-sm font-medium text-muted-foreground">{card.label}</span><card.icon className="size-5 text-primary" /></div>
          <p className="mt-4 text-3xl font-bold tracking-tight">{card.value}</p>
          <p className="mt-2 flex items-center justify-between text-xs text-muted-foreground">{card.note}<ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" /></p>
        </Link>)}
      </div>

      <div className="mt-7 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <section className="rounded-xl border bg-card p-5 sm:p-6" aria-labelledby="class-overview-heading">
          <div className="flex items-center justify-between"><div><h2 id="class-overview-heading" className="text-lg font-bold">班次进度</h2><p className="mt-1 text-xs text-muted-foreground">按班次查看成员、案例、提交率与复核状态。</p></div><Button asChild variant="ghost" size="sm"><Link to="/classes">全部班次<ArrowRight /></Link></Button></div>
          <div className="mt-5 divide-y">
            {classes.length ? classes.map((item) => {
              const slots = item.activeCaseCount * item.memberCount;
              const notStarted = Math.max(0, slots - item.submissionCount);
              return (
                <article key={item.id} className="py-5 first:pt-0 last:pb-0">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link to={`/classes/${item.id}`} className="truncate text-sm font-semibold hover:text-primary">{item.name}</Link>
                        {item.status === "archived" && <Badge variant="outline">已归档</Badge>}
                        {item.overdueCaseCount > 0 && <Badge variant="destructive">{item.overdueCaseCount} 个案例已截止</Badge>}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">{item.memberCount} 名成员 · {item.activeCaseCount} 个开放案例 · {item.materialCount + item.driveFileCount} 个资源 · {item.lastActivityAt ? `最近活动 ${formatDate(item.lastActivityAt)}` : "暂无案例活动"}</p>
                    </div>
                    <Button asChild variant="outline" size="sm"><Link to={`/classes/${item.id}?tab=stats`}>查看班级统计<ArrowRight /></Link></Button>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <div className="rounded-lg bg-secondary/40 p-3">
                      <p className="text-[11px] text-muted-foreground">正式提交率</p>
                      <p className="mt-1 text-xl font-bold text-primary">{item.completionRate}%</p>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${item.completionRate}%` }} /></div>
                      <p className="mt-1.5 text-[11px] text-muted-foreground">{item.submittedCount} / {slots} 个成员-案例</p>
                    </div>
                    <div className="rounded-lg bg-secondary/40 p-3"><p className="text-[11px] text-muted-foreground">待复核</p><p className="mt-1 text-xl font-bold">{item.pendingReviewCount}</p><p className="mt-1.5 text-[11px] text-muted-foreground">已提交等待复核</p></div>
                    <div className="rounded-lg bg-secondary/40 p-3"><p className="text-[11px] text-muted-foreground">已通过</p><p className="mt-1 text-xl font-bold">{item.reviewedCount}</p><p className="mt-1.5 text-[11px] text-muted-foreground">管理员复核通过</p></div>
                    <div className="rounded-lg bg-secondary/40 p-3"><p className="text-[11px] text-muted-foreground">已退回</p><p className="mt-1 text-xl font-bold">{item.returnedCount}</p><p className="mt-1.5 text-[11px] text-muted-foreground">待学员修改重提</p></div>
                  </div>
                  <p className="mt-2 text-[11px] text-muted-foreground">草稿 {item.draftCount} · 未开始 {notStarted} · {item.startedMemberCount} 名成员已开始</p>
                </article>
              );
            }) : <p className="py-10 text-center text-sm text-muted-foreground">还没有班次，先创建一个班次。</p>}
          </div>
        </section>

        <section className="rounded-xl border bg-card p-5 sm:p-6" aria-labelledby="case-overview-heading">
          <h2 id="case-overview-heading" className="text-lg font-bold">案例与提交</h2>
          <p className="mt-1 text-xs text-muted-foreground">当前案例类型分布和正式提交率。</p>
          <div className="mt-6 flex items-end justify-between"><div><p className="text-3xl font-bold">{submissionRate}%</p><p className="mt-1 text-xs text-muted-foreground">正式提交率</p></div><ClipboardList className="size-9 text-primary" /></div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary" style={{ width: `${submissionRate}%` }} /></div>
          <div className="mt-6 space-y-3">
            {Object.entries(caseTypes).map(([type, count]) => <div key={type} className="flex items-center justify-between rounded-lg bg-secondary/40 px-4 py-3 text-sm"><span className="flex items-center gap-2">{type === "meeting_minutes" ? <AudioLines className="size-4 text-primary" /> : type === "deep_research" ? <SearchCheck className="size-4 text-primary" /> : type === "ppt_generation" ? <FileText className="size-4 text-primary" /> : type === "video_animation" ? <Clapperboard className="size-4 text-primary" /> : type === "title_evaluation" ? <ClipboardList className="size-4 text-primary" /> : <BookOpenCheck className="size-4 text-primary" />}{caseTypeLabels[type as keyof typeof caseTypeLabels]}</span><strong>{count}</strong></div>)}
          </div>
          <div className="mt-5 flex items-center gap-2 border-t pt-4 text-xs text-muted-foreground"><FileText className="size-4" />课件与网盘文件共 {stats.materialCount} 份</div>
        </section>
      </div>

      <section className="mt-7 rounded-xl border bg-card p-5 sm:p-6" aria-labelledby="class-compare-heading">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div><h2 id="class-compare-heading" className="text-lg font-bold">班级对比</h2><p className="mt-1 text-xs text-muted-foreground">按提交率、待复核、成员数并排比较所有班级。</p></div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"><span>排序</span>{compareSortOptions.map((option) => <button key={option.key} type="button" aria-pressed={compareSort === option.key} onClick={() => setCompareSort(option.key)} className={`min-h-8 rounded-full border px-2.5 font-medium transition-colors ${compareSort === option.key ? "border-primary bg-secondary text-primary" : "bg-card hover:border-primary/45 hover:text-foreground"}`}>{option.label}</button>)}</div>
        </div>
        {classes.length ? <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-sm">
            <thead className="border-b bg-secondary/25 text-xs text-muted-foreground"><tr><th className="px-4 py-3 font-medium">班级</th><th className="px-3 py-3 text-right font-medium">成员</th><th className="px-3 py-3 text-right font-medium">开放案例</th><th className="px-3 py-3 font-medium">正式提交率</th><th className="px-3 py-3 text-right font-medium">待复核</th><th className="px-3 py-3 text-right font-medium">已通过</th><th className="px-3 py-3 text-right font-medium">已退回</th><th className="px-3 py-3 text-right font-medium">草稿</th><th className="px-4 py-3 font-medium">最近活动</th><th className="px-4 py-3 font-medium"></th></tr></thead>
            <tbody className="divide-y">
              {sortedClasses.map((item) => <tr key={item.id} className="align-middle">
                <td className="max-w-[240px] px-4 py-3"><div className="flex flex-wrap items-center gap-2"><Link to={`/classes/${item.id}`} className="truncate font-semibold hover:text-primary">{item.name}</Link>{item.status === "archived" && <Badge variant="outline">已归档</Badge>}{item.overdueCaseCount > 0 && <Badge variant="destructive">{item.overdueCaseCount} 已截止</Badge>}</div></td>
                <td className="px-3 py-3 text-right">{item.memberCount}</td>
                <td className="px-3 py-3 text-right">{item.activeCaseCount}</td>
                <td className="px-3 py-3"><div className="flex items-center gap-2"><div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${item.completionRate}%` }} /></div><span className="w-10 text-right text-xs font-semibold text-primary">{item.completionRate}%</span></div></td>
                <td className="px-3 py-3 text-right">{item.pendingReviewCount}</td>
                <td className="px-3 py-3 text-right">{item.reviewedCount}</td>
                <td className="px-3 py-3 text-right">{item.returnedCount}</td>
                <td className="px-3 py-3 text-right">{item.draftCount}</td>
                <td className="px-4 py-3 text-xs text-muted-foreground">{item.lastActivityAt ? formatDate(item.lastActivityAt) : "暂无活动"}</td>
                <td className="px-4 py-3"><Button asChild variant="ghost" size="sm"><Link to={`/classes/${item.id}?tab=stats`}>统计<ArrowRight /></Link></Button></td>
              </tr>)}
            </tbody>
          </table>
        </div> : <p className="py-10 text-center text-sm text-muted-foreground">还没有班次，先创建一个班次。</p>}
      </section>

      <section className="mt-7 rounded-xl border bg-card p-5 sm:p-6" aria-labelledby="recent-submissions-heading">
        <div className="flex items-center justify-between"><div><h2 id="recent-submissions-heading" className="text-lg font-bold">最近正式提交</h2><p className="mt-1 text-xs text-muted-foreground">点击记录可进入对应案例复核。</p></div><Badge variant="outline">最近 {recentSubmissions.length} 条</Badge></div>
        {recentSubmissions.length ? <div className="mt-4 divide-y">{recentSubmissions.map((item) => <Link key={item.submissionId} to={`/classes/${item.classId}?tab=cases&review=${item.caseId}`} className="flex flex-col gap-2 py-4 first:pt-2 last:pb-0 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1"><p className="text-sm font-semibold">{item.userName}<span className="ml-2 font-normal text-muted-foreground">{item.caseTitle}</span></p><p className="mt-1 text-xs text-muted-foreground">{item.className} · {caseTypeLabels[item.caseType]}</p></div><span className="text-xs text-muted-foreground">{item.submittedAt ? formatDate(item.submittedAt) : "已提交"}</span>
        </Link>)}</div> : <p className="py-10 text-center text-sm text-muted-foreground">暂无正式提交记录。</p>}
      </section>
    </div>
  );
}
