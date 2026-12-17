import { useMemo, useState, type FormEvent } from "react";
import { KeyRound, Search, Trash2, UserCheck, UserX, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { errorMessage, formatDate } from "@/lib/format";
import { trpc } from "@/providers/trpc";
import { PASSWORD_REQUIREMENTS, strongPasswordSchema } from "@contracts/auth";

type ManagedUser = { id: number; name: string; username: string; phone: string | null; role: "admin" | "user"; status: "active" | "disabled" };

export default function AdminUsersPage() {
  const { user: currentUser } = useCurrentUser();
  const usersQuery = trpc.users.list.useQuery();
  const utils = trpc.useUtils();
  const [search, setSearch] = useState("");
  const [resetTarget, setResetTarget] = useState<ManagedUser | null>(null);
  const [statusTarget, setStatusTarget] = useState<ManagedUser | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ManagedUser | null>(null);
  const [newPassword, setNewPassword] = useState("");

  const setStatus = trpc.users.setStatus.useMutation({
    onSuccess: async (_, variables) => {
      toast.success(variables.status === "active" ? "账号已启用" : "账号已停用并退出登录");
      await utils.users.list.invalidate();
      setStatusTarget(null);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const remove = trpc.users.remove.useMutation({
    onSuccess: async () => {
      toast.success("账号已删除");
      setDeleteTarget(null);
      await Promise.all([utils.users.list.invalidate(), utils.admin.overview.invalidate(), utils.classes.list.invalidate()]);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const reset = trpc.users.resetPassword.useMutation({
    onSuccess: async () => {
      toast.success("密码已重置，该用户需重新登录");
      setResetTarget(null);
      setNewPassword("");
      await utils.users.list.invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const filtered = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return (usersQuery.data ?? []).filter((item) => !keyword || `${item.name} ${item.phone ?? item.username}`.toLowerCase().includes(keyword));
  }, [usersQuery.data, search]);
  const activeCount = (usersQuery.data ?? []).filter((item) => item.status === "active").length;

  function submitReset(event: FormEvent) {
    event.preventDefault();
    const parsed = strongPasswordSchema.safeParse(newPassword);
    if (!parsed.success) return toast.error(parsed.error.issues[0]?.message ?? PASSWORD_REQUIREMENTS);
    if (resetTarget) reset.mutate({ userId: resetTarget.id, newPassword });
  }

  return (
    <div className="page-container">
      <p className="text-sm font-semibold text-primary">系统管理</p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight">用户管理</h1>
      <p className="mt-2 text-sm text-muted-foreground">查看注册账号、停用异常账号或协助用户重置密码。</p>

      <div className="mt-8 grid grid-cols-3 divide-x border-y py-5">
        <div className="px-3 first:pl-0 sm:px-6"><p className="text-2xl font-bold">{usersQuery.data?.length ?? "—"}</p><p className="mt-1 text-xs text-muted-foreground">全部用户</p></div>
        <div className="px-3 sm:px-6"><p className="text-2xl font-bold">{usersQuery.data ? activeCount : "—"}</p><p className="mt-1 text-xs text-muted-foreground">正常账号</p></div>
        <div className="px-3 sm:px-6"><p className="text-2xl font-bold">{usersQuery.data ? usersQuery.data.length - activeCount : "—"}</p><p className="mt-1 text-xs text-muted-foreground">已停用</p></div>
      </div>

      <div className="relative mt-7 max-w-xl">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
        <Input className="form-input pl-10" placeholder="搜索姓名或手机号" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="搜索用户" />
      </div>

      <section className="mt-8" aria-labelledby="user-list-title">
        <div className="flex items-center justify-between border-b pb-3">
          <h2 id="user-list-title" className="text-sm font-semibold">账号列表</h2>
          <span className="text-sm text-muted-foreground">{filtered.length} 人</span>
        </div>
        {usersQuery.isLoading ? (
          <div className="space-y-3 pt-5">{[1, 2, 3].map((item) => <div key={item} className="h-24 animate-pulse rounded-lg border bg-card" />)}</div>
        ) : usersQuery.isError ? (
          <div className="py-16 text-center"><p>{errorMessage(usersQuery.error)}</p><Button className="mt-4" variant="outline" onClick={() => usersQuery.refetch()}>重新加载</Button></div>
        ) : filtered.length === 0 ? (
          <div className="py-20 text-center"><UsersRound className="mx-auto size-8 text-muted-foreground" /><p className="mt-3 font-semibold">没有找到匹配用户</p></div>
        ) : (
          <div className="divide-y">
            {filtered.map((item) => {
              const isSelf = item.id === currentUser?.id;
              return (
                <article key={item.id} className="flex flex-col gap-4 py-5 md:flex-row md:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold">{item.name}</h3>
                      {item.role === "admin" && <Badge variant="secondary">管理员</Badge>}
                      {isSelf && <span className="text-xs text-muted-foreground">当前账号</span>}
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">{item.phone ?? `@${item.username}`}</p>
                  </div>
                  <div className="flex items-center gap-5 text-sm md:w-64">
                    <div><p className="text-xs text-muted-foreground">账号状态</p><p className={`mt-1 flex items-center gap-1.5 ${item.status === "active" ? "text-[oklch(var(--success))]" : "text-destructive"}`}><span className="status-dot" />{item.status === "active" ? "正常" : "已停用"}</p></div>
                    <div><p className="text-xs text-muted-foreground">注册时间</p><p className="mt-1">{formatDate(item.createdAt)}</p></div>
                  </div>
                  <div className="flex flex-wrap gap-2 md:justify-end">
                    <Button variant="outline" size="sm" onClick={() => { setResetTarget(item); setNewPassword(""); }} disabled={isSelf} title={isSelf ? "请通过右上角修改自己的密码" : undefined}><KeyRound />重置密码</Button>
                    <Button variant={item.status === "active" ? "ghost" : "outline"} size="sm" className={item.status === "active" ? "text-destructive" : "text-primary"} onClick={() => setStatusTarget(item)} disabled={isSelf}>
                      {item.status === "active" ? <><UserX />停用</> : <><UserCheck />启用</>}
                    </Button>
                    <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => setDeleteTarget(item)} disabled={isSelf || item.role === "admin"} title={item.role === "admin" ? "管理员账号不能在此删除" : undefined}><Trash2 />删除</Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <Dialog open={Boolean(resetTarget)} onOpenChange={(open) => { if (!open) setResetTarget(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>重置用户密码</DialogTitle><DialogDescription>为 {resetTarget?.name}（@{resetTarget?.username}）设置新密码，重置后该用户的所有登录状态将失效。</DialogDescription></DialogHeader>
          <form onSubmit={submitReset} className="space-y-4">
            <div><label className="field-label" htmlFor="reset-password">新密码</label><Input id="reset-password" className="form-input" type="text" autoComplete="off" placeholder="至少 8 位强密码" minLength={8} maxLength={72} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required /><p className="mt-1 text-xs leading-5 text-muted-foreground">{PASSWORD_REQUIREMENTS}</p></div>
            <DialogFooter><Button type="button" variant="outline" onClick={() => setResetTarget(null)}>取消</Button><Button type="submit" disabled={reset.isPending}>{reset.isPending ? "正在重置…" : "确认重置"}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除账号“{deleteTarget?.name}”？</AlertDialogTitle>
            <AlertDialogDescription>将永久删除该账号、登录状态、班级访问记录、案例提交记录及其上传的文件。此操作不可撤销。</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel disabled={remove.isPending}>取消</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => deleteTarget && remove.mutate({ userId: deleteTarget.id })} disabled={remove.isPending}>{remove.isPending ? "正在删除…" : "确认删除"}</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={Boolean(statusTarget)} onOpenChange={(open) => { if (!open) setStatusTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{statusTarget?.status === "active" ? "停用账号" : "启用账号"}</AlertDialogTitle>
            <AlertDialogDescription>{statusTarget?.status === "active" ? `停用后，${statusTarget?.name} 将立即退出且无法登录，历史注册记录保留。` : `启用后，${statusTarget?.name} 可重新登录并查看培训班。`}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>取消</AlertDialogCancel><AlertDialogAction className={statusTarget?.status === "active" ? "bg-destructive text-destructive-foreground hover:bg-destructive/90" : ""} onClick={() => statusTarget && setStatus.mutate({ userId: statusTarget.id, status: statusTarget.status === "active" ? "disabled" : "active" })} disabled={setStatus.isPending}>{setStatus.isPending ? "正在处理…" : "确认"}</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
