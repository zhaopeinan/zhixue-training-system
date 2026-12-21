import { useMemo, useState } from "react";
import { Archive, ArrowRight, BarChart3, BookOpenText, CalendarDays, ChevronRight, Eye, FileText, LoaderCircle, LockKeyhole, Pencil, Plus, RotateCcw, Search, Trash2 } from "lucide-react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ClassFormDialog, type EditableClass } from "@/components/ClassFormDialog";
import { Input } from "@/components/ui/input";
import { UnlockClassDialog } from "@/components/UnlockClassDialog";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { filterClasses, type ClassFilter } from "@/lib/classFilters";
import { withStudentPreview } from "@/lib/studentPreview";
import { errorMessage, formatDate } from "@/lib/format";
import { formatTrainingDates } from "@/lib/trainingDates";
import { trpc } from "@/providers/trpc";
import { setSessionToken } from "@/lib/session";

export default function ClassListPage() {
  const { user } = useCurrentUser();
  const navigate = useNavigate();
  const utils = trpc.useUtils();
  const classesQuery = trpc.classes.list.useQuery();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ClassFilter>("all");
  const [sortBy, setSortBy] = useState<"updated" | "completion" | "members">("updated");
  const [statusPendingId, setStatusPendingId] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<EditableClass | null>(null);
  const [unlockTarget, setUnlockTarget] = useState<{ id: number; name: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EditableClass | null>(null);
  const isAdmin = user?.role === "admin";
  const sessionExpired = classesQuery.error?.data?.code === "UNAUTHORIZED";

  const setStatus = trpc.classes.update.useMutation({
    onMutate: ({ classId }) => setStatusPendingId(classId),
    onSuccess: async (_result, input) => {
      toast.success(input.status === "archived" ? "培训班已结束：新学员不可再加入，已加入学员仍可查看历史" : "培训班已重新开班，学员可以继续进入");
      await Promise.all([utils.classes.list.invalidate(), utils.admin.overview.invalidate()]);
    },
    onError: (error) => toast.error(errorMessage(error)),
    onSettled: () => setStatusPendingId(null),
  });

  const remove = trpc.classes.remove.useMutation({
    onSuccess: async () => {
      toast.success("培训班及其材料已删除");
      await utils.classes.list.invalidate();
      setDeleteTarget(null);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const filtered = useMemo(() => {
    const list = filterClasses(classesQuery.data ?? [], { role: isAdmin ? "admin" : "user", filter, search });
    if (!isAdmin) return list;
    return [...list].sort((first, second) => {
      if (sortBy === "completion") return second.completionRate - first.completionRate || second.memberCount - first.memberCount;
      if (sortBy === "members") return second.memberCount - first.memberCount || second.caseCount - first.caseCount;
      return new Date(second.updatedAt).getTime() - new Date(first.updatedAt).getTime();
    });
  }, [classesQuery.data, filter, isAdmin, search, sortBy]);
  const filterOptions: Array<{ key: ClassFilter; label: string }> = isAdmin
    ? [
        { key: "all", label: "全部" },
        { key: "inProgress", label: "进行中" },
        { key: "archived", label: "已结束" },
      ]
    : [
        { key: "all", label: "全部" },
        { key: "inProgress", label: "进行中" },
        { key: "archived", label: "已结束" },
      ];
  const hasFilter = filter !== "all";
  const emptyTitle = search || hasFilter ? "没有找到匹配的培训班" : isAdmin ? "还没有培训班" : "暂无可用培训班";
  const emptyHint = search ? "试试其他关键词，或清除筛选条件。" : hasFilter ? "试试切换筛选条件，或查看全部班级。" : isAdmin ? "从新建第一个培训班开始。" : "请联系管理员创建培训班。";

  function openClass(item: { id: number; name: string; unlocked: boolean }) {
    if (item.unlocked) navigate(`/classes/${item.id}`);
    else setUnlockTarget(item);
  }

  return (
    <div className="page-container">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-primary">{isAdmin ? "培训运营" : "学习中心"}</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">{isAdmin ? "班次管理" : "我的培训"}</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{isAdmin ? "新建班级、设置访问密码，并维护班级下的 PDF 课件。" : "选择培训班，验证访问密码后即可在线阅读课件。"}</p>
        </div>
        {isAdmin && <Button size="lg" onClick={() => { setEditing(null); setFormOpen(true); }}><Plus />新建培训班</Button>}
      </div>

      <div className="relative mt-8 max-w-xl">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input className="form-input pl-10" placeholder="搜索培训班名称、分类或简介" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="搜索培训班" />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="筛选培训班">
        {filterOptions.map((option) => (
          <button
            key={option.key}
            type="button"
            aria-pressed={filter === option.key}
            onClick={() => setFilter(option.key)}
            className={`min-h-9 rounded-full border px-3.5 text-sm font-medium transition-colors ${filter === option.key ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:border-primary/45 hover:text-foreground"}`}
          >
            {option.label}
          </button>
        ))}
        {isAdmin && <div className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground"><span>排序</span>{([{ key: "updated", label: "最近更新" }, { key: "completion", label: "提交率" }, { key: "members", label: "成员数" }] as const).map((option) => <button key={option.key} type="button" aria-pressed={sortBy === option.key} onClick={() => setSortBy(option.key)} className={`min-h-8 rounded-full border px-2.5 font-medium transition-colors ${sortBy === option.key ? "border-primary bg-secondary text-primary" : "bg-card hover:border-primary/45 hover:text-foreground"}`}>{option.label}</button>)}</div>}
      </div>

      <div className="mt-8 flex items-center justify-between border-b pb-3">
        <h2 className="text-sm font-semibold">全部培训班</h2>
        <span className="text-sm text-muted-foreground">{classesQuery.data ? `${filtered.length} 个班级` : "班级数量待加载"}</span>
      </div>

      {classesQuery.isLoading ? (
        <div className="grid gap-4 pt-5 md:grid-cols-2" aria-label="正在加载培训班">
          {[1, 2, 3].map((item) => <div key={item} className="h-56 animate-pulse rounded-lg border bg-card" />)}
        </div>
      ) : classesQuery.isError ? (
        <div className="py-20 text-center">
          <p className="font-semibold">{sessionExpired ? "登录状态需要重新验证" : "培训班加载失败"}</p>
          <p className="mt-2 text-sm text-muted-foreground">{sessionExpired ? "培训班数据仍然保留。请重新登录后再查看。" : errorMessage(classesQuery.error)}</p>
          <Button className="mt-5" variant="outline" onClick={() => {
            if (sessionExpired) {
              setSessionToken("");
              utils.auth.me.setData(undefined, null);
              navigate("/login", { replace: true });
            } else {
              void classesQuery.refetch();
            }
          }}>{sessionExpired ? "重新登录" : "重新加载"}</Button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center border-b py-20 text-center">
          <BookOpenText className="size-9 text-muted-foreground" aria-hidden="true" />
          <p className="mt-4 font-semibold">{emptyTitle}</p>
          <p className="mt-2 text-sm text-muted-foreground">{emptyHint}</p>
          {hasFilter && <Button className="mt-5" variant="outline" onClick={() => setFilter("all")}>查看全部培训班</Button>}
          {isAdmin && !search && !hasFilter && <Button className="mt-5" onClick={() => { setEditing(null); setFormOpen(true); }}><Plus />新建培训班</Button>}
        </div>
      ) : (
        <div className="grid gap-4 pt-5 md:grid-cols-2 xl:gap-5">
          {filtered.map((item) => (
            <article key={item.id} className="group flex min-w-0 flex-col rounded-lg border bg-card transition-colors duration-150 hover:border-primary/45">
              <button type="button" onClick={() => openClass(item)} className="flex min-h-44 flex-1 cursor-pointer flex-col p-5 text-left sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <Badge variant="secondary">{item.category}</Badge>
                  <div className="flex items-center gap-2">
                    <span className={`flex items-center gap-1.5 text-xs ${item.status === "archived" ? "text-muted-foreground" : "text-[oklch(var(--success))]"}`}>
                      <span className="status-dot" />{item.status === "archived" ? "已结束" : "进行中"}
                    </span>
                  </div>
                </div>
                <h3 className="mt-5 text-xl font-bold leading-7 group-hover:text-primary">{item.name}</h3>
                <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted-foreground">{item.description || "暂无培训简介"}</p>
                <p className="mt-2 flex items-start gap-1.5 text-xs text-muted-foreground"><CalendarDays className="mt-0.5 size-3.5 shrink-0" />培训日期：{item.trainingDates.length ? formatTrainingDates(item.trainingDates) : "未设置"}</p>
                {isAdmin && (item.caseCount > 0 || item.memberCount > 0) && (
                  <div className="mt-4 rounded-lg border bg-secondary/30 p-3">
                    <div className="flex items-center justify-between gap-3 text-xs"><span className="font-semibold">正式提交率</span><span className="font-semibold text-primary">{item.completionRate}%</span></div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${item.completionRate}%` }} /></div>
                    <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                      <span>成员 {item.memberCount}</span>
                      <span>开放案例 {item.caseCount}</span>
                      <span>已提交 {item.submittedCaseCount}</span>
                      <span>未提交 {item.notSubmittedCount}</span>
                      <span>资源 {item.materialCount + item.driveFileCount}</span>
                      <span>完成率 {item.completionRate}%</span>
                    </div>
                  </div>
                )}
                {!isAdmin && item.unlocked && item.caseCount > 0 && (
                  <div className="mt-4 rounded-lg border bg-secondary/30 p-3">
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="font-semibold">案例进度</span>
                      <span className="font-semibold text-primary">{item.submittedCaseCount} / {item.caseCount}</span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={item.caseCount} aria-valuenow={item.submittedCaseCount} aria-label={`${item.name}案例进度`}>
                      <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${Math.round((item.submittedCaseCount / item.caseCount) * 100)}%` }} />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[11px] text-muted-foreground">
                      <span>{item.submittedCaseCount >= item.caseCount ? "全部案例已提交" : `待提交 ${item.caseCount - item.submittedCaseCount} 个案例`}</span>
                      {item.lastActivityAt && <span>最近活动 {formatDate(item.lastActivityAt)}</span>}
                    </div>
                  </div>
                )}
                <div className="mt-auto flex items-center justify-between gap-3 pt-5 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5"><FileText className="size-4" />{isAdmin || item.materialsEnabled ? `${item.materialCount} 份课件` : "课件未开放"}</span>
                  <span>更新于 {formatDate(item.updatedAt)}</span>
                </div>
              </button>
              <div className="flex min-h-14 items-center justify-between gap-2 border-t px-4">
                <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                  {item.unlocked ? <BookOpenText className="size-4 shrink-0" /> : <LockKeyhole className="size-4 shrink-0" />}
                  <span className="truncate">{item.unlocked ? (isAdmin ? "进入班级" : item.continueCaseId ? `继续：${item.continueCaseTitle ?? "上次案例"}` : "进入学习") : "输入密码解锁"}</span>
                </span>
                <div className="flex shrink-0 items-center gap-1">
                  {isAdmin && (
                    <>
                      <Button variant="ghost" size="icon" aria-label={`以学员身份查看${item.name}`} title="以学员身份查看" onClick={() => navigate(withStudentPreview(`/classes/${item.id}`, true))}><Eye /></Button>
                      <Button variant="ghost" size="icon" aria-label={`查看${item.name}统计`} onClick={() => navigate(`/classes/${item.id}?tab=stats`)}><BarChart3 /></Button>
                      <Button variant="ghost" size="icon" aria-label={item.status === "active" ? `结束${item.name}` : `重新开班${item.name}`} title={item.status === "active" ? "结束班级" : "重新开班"} disabled={statusPendingId === item.id} onClick={() => setStatus.mutate({ classId: item.id, name: item.name, category: item.category, description: item.description ?? "", status: item.status === "active" ? "archived" : "active" })}>{statusPendingId === item.id ? <LoaderCircle className="animate-spin" /> : item.status === "active" ? <Archive /> : <RotateCcw />}</Button>
                      <Button variant="ghost" size="icon" aria-label={`编辑${item.name}`} onClick={() => { setEditing(item); setFormOpen(true); }}><Pencil /></Button>
                      <Button variant="ghost" size="icon" aria-label={`删除${item.name}`} className="text-destructive hover:text-destructive" onClick={() => setDeleteTarget(item)}><Trash2 /></Button>
                    </>
                  )}
                  {!isAdmin && item.unlocked && item.continueCaseId ? (
                    <Button size="sm" onClick={() => navigate(`/classes/${item.id}/cases/${item.continueCaseId}`)} aria-label={`继续${item.continueCaseTitle ?? "上次案例"}`}>继续学习<ArrowRight /></Button>
                  ) : (
                    <Button variant="ghost" size="icon" aria-label={`打开${item.name}`} onClick={() => openClass(item)}><ChevronRight /></Button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <ClassFormDialog open={formOpen} onOpenChange={setFormOpen} trainingClass={editing} />
      {unlockTarget && <UnlockClassDialog key={unlockTarget.id} classId={unlockTarget.id} className={unlockTarget.name} open onOpenChange={(open) => { if (!open) setUnlockTarget(null); }} onUnlocked={(id) => navigate(`/classes/${id}`)} />}
      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除“{deleteTarget?.name}”？</AlertDialogTitle>
            <AlertDialogDescription>该培训班、全部 PDF 材料及学员访问记录都会被永久删除，此操作不可撤销。</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => deleteTarget && remove.mutate({ classId: deleteTarget.id })} disabled={remove.isPending}>{remove.isPending ? "正在删除…" : "确认删除"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
