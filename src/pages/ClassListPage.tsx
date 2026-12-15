import { useMemo, useState } from "react";
import { BookOpenText, ChevronRight, FileText, LockKeyhole, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ClassFormDialog, type EditableClass } from "@/components/ClassFormDialog";
import { Input } from "@/components/ui/input";
import { UnlockClassDialog } from "@/components/UnlockClassDialog";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { errorMessage, formatDate } from "@/lib/format";
import { trpc } from "@/providers/trpc";
import { setSessionToken } from "@/lib/session";

export default function ClassListPage() {
  const { user } = useCurrentUser();
  const navigate = useNavigate();
  const utils = trpc.useUtils();
  const classesQuery = trpc.classes.list.useQuery();
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<EditableClass | null>(null);
  const [unlockTarget, setUnlockTarget] = useState<{ id: number; name: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EditableClass | null>(null);
  const isAdmin = user?.role === "admin";
  const sessionExpired = classesQuery.error?.data?.code === "UNAUTHORIZED";

  const remove = trpc.classes.remove.useMutation({
    onSuccess: async () => {
      toast.success("培训班及其材料已删除");
      await utils.classes.list.invalidate();
      setDeleteTarget(null);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const filtered = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return (classesQuery.data ?? []).filter((item) => !keyword || `${item.name} ${item.category} ${item.description ?? ""}`.toLowerCase().includes(keyword));
  }, [classesQuery.data, search]);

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
          <p className="mt-4 font-semibold">{search ? "没有找到匹配的培训班" : isAdmin ? "还没有培训班" : "暂无可用培训班"}</p>
          <p className="mt-2 text-sm text-muted-foreground">{search ? "试试其他关键词。" : isAdmin ? "从新建第一个培训班开始。" : "请联系管理员创建培训班。"}</p>
          {isAdmin && !search && <Button className="mt-5" onClick={() => { setEditing(null); setFormOpen(true); }}><Plus />新建培训班</Button>}
        </div>
      ) : (
        <div className="grid gap-4 pt-5 md:grid-cols-2 xl:gap-5">
          {filtered.map((item) => (
            <article key={item.id} className="group flex min-w-0 flex-col rounded-lg border bg-card transition-colors duration-150 hover:border-primary/45">
              <button type="button" onClick={() => openClass(item)} className="flex min-h-44 flex-1 cursor-pointer flex-col p-5 text-left sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <Badge variant="secondary">{item.category}</Badge>
                  <span className={`flex items-center gap-1.5 text-xs ${item.unlocked ? "text-[oklch(var(--success))]" : "text-muted-foreground"}`}>
                    <span className="status-dot" />{item.status === "archived" ? "已归档" : item.unlocked ? "可进入" : "待验证"}
                  </span>
                </div>
                <h3 className="mt-5 text-xl font-bold leading-7 group-hover:text-primary">{item.name}</h3>
                <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted-foreground">{item.description || "暂无培训简介"}</p>
                <div className="mt-auto flex items-center justify-between gap-3 pt-5 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5"><FileText className="size-4" />{item.materialCount} 份课件</span>
                  <span>更新于 {formatDate(item.updatedAt)}</span>
                </div>
              </button>
              <div className="flex min-h-14 items-center justify-between border-t px-4">
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">{item.unlocked ? <BookOpenText className="size-4" /> : <LockKeyhole className="size-4" />}{item.unlocked ? "进入学习" : "输入密码解锁"}</span>
                <div className="flex items-center">
                  {isAdmin && (
                    <>
                      <Button variant="ghost" size="icon" aria-label={`编辑${item.name}`} onClick={() => { setEditing(item); setFormOpen(true); }}><Pencil /></Button>
                      <Button variant="ghost" size="icon" aria-label={`删除${item.name}`} className="text-destructive hover:text-destructive" onClick={() => setDeleteTarget(item)}><Trash2 /></Button>
                    </>
                  )}
                  <Button variant="ghost" size="icon" aria-label={`打开${item.name}`} onClick={() => openClass(item)}><ChevronRight /></Button>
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
