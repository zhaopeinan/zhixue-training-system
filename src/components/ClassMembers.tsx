import { useMemo, useState } from "react";
import { Search, UserMinus, Users } from "lucide-react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessage, formatDate, formatDateTime } from "@/lib/format";
import { filterMembers } from "@/lib/memberFilters";
import { trpc } from "@/providers/trpc";

export function ClassMembers({ classId }: { classId: number }) {
  const utils = trpc.useUtils();
  const query = trpc.classes.members.useQuery({ classId }, { retry: false });
  const [search, setSearch] = useState("");
  const [revokeTarget, setRevokeTarget] = useState<{ userId: number; name: string } | null>(null);
  const members = useMemo(() => query.data ?? [], [query.data]);
  const filtered = useMemo(() => filterMembers(members, search), [members, search]);

  const revoke = trpc.classes.revokeAccess.useMutation({
    onSuccess: async () => {
      toast.success("已撤销该学员的班级访问权限");
      setRevokeTarget(null);
      await Promise.all([utils.classes.members.invalidate({ classId }), utils.classes.list.invalidate()]);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <section aria-labelledby="class-members-heading">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id="class-members-heading" className="flex items-center gap-2 text-lg font-bold"><Users className="size-5 text-primary" />班级成员</h2>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground">仅统计已输入班级密码解锁本班的学员。撤销后，该学员需要重新验证班级密码；历史提交与网盘文件不会被删除。</p>
        </div>
        {query.data && <Badge variant="outline">共 {members.length} 名学员</Badge>}
      </div>

      <div className="relative mt-5 max-w-xl">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input className="form-input pl-10" placeholder="搜索姓名、账号或手机号" value={search} onChange={(event) => setSearch(event.target.value)} aria-label="搜索班级成员" />
      </div>

      {query.isLoading ? (
        <div className="mt-5 space-y-3">{[1, 2, 3].map((item) => <div key={item} className="h-28 animate-pulse rounded-lg border bg-card" />)}</div>
      ) : query.isError ? (
        <div className="mt-5 rounded-lg border border-dashed py-16 text-center"><p className="font-semibold">班级成员加载失败</p><p className="mt-2 text-sm text-muted-foreground">{errorMessage(query.error)}</p><Button className="mt-5" variant="outline" onClick={() => query.refetch()}>重新加载</Button></div>
      ) : members.length === 0 ? (
        <div className="mt-5 flex flex-col items-center rounded-lg border border-dashed py-20 text-center">
          <Users className="size-9 text-muted-foreground" aria-hidden="true" />
          <p className="mt-4 font-semibold">还没有学员解锁本班</p>
          <p className="mt-2 text-sm text-muted-foreground">学员首次输入班级密码后会出现在这里。</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-5 rounded-lg border border-dashed py-16 text-center">
          <p className="font-semibold">没有找到匹配的学员</p>
          <p className="mt-2 text-sm text-muted-foreground">试试其他关键词。</p>
          <Button className="mt-5" variant="outline" onClick={() => setSearch("")}>清除搜索</Button>
        </div>
      ) : (
        <div className="mt-5 divide-y rounded-lg border bg-card px-4 sm:px-5">
          {filtered.map((item) => (
            <article key={item.userId} className="flex flex-col gap-4 py-5 md:flex-row md:items-center">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-bold text-primary" aria-hidden="true">{item.name.slice(0, 1)}</span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold">{item.name}</h3>
                    <span className="text-xs text-muted-foreground">@{item.username}</span>
                    {item.phone && item.phone !== item.username && <span className="text-xs text-muted-foreground">{item.phone}</span>}
                    {item.userStatus !== "active" && <Badge variant="outline">已停用</Badge>}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span>最后进入：{formatDateTime(item.lastSeenAt)}</span>
                    <span>加入：{formatDate(item.joinedAt)}</span>
                    <span>案例记录：{item.submissionCount} 条{item.submittedCount ? ` · 已提交 ${item.submittedCount}` : ""}</span>
                  </div>
                  {item.lastActivityAt && <p className="mt-1 text-xs text-muted-foreground">最近案例活动：{formatDateTime(item.lastActivityAt)}</p>}
                </div>
              </div>
              <Button variant="outline" size="sm" className="shrink-0 text-destructive hover:text-destructive" onClick={() => setRevokeTarget({ userId: item.userId, name: item.name })} disabled={revoke.isPending}>
                <UserMinus />撤销访问
              </Button>
            </article>
          ))}
        </div>
      )}

      <AlertDialog open={Boolean(revokeTarget)} onOpenChange={(open) => { if (!open) setRevokeTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>撤销“{revokeTarget?.name}”的班级访问权限？</AlertDialogTitle>
            <AlertDialogDescription>撤销后，该学员需要重新输入班级密码才能查看本班内容。历史提交记录和网盘文件不会被删除。</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={revoke.isPending}>取消</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(event) => {
                event.preventDefault();
                if (revokeTarget) revoke.mutate({ classId, userId: revokeTarget.userId });
              }}
              disabled={revoke.isPending}
            >
              {revoke.isPending ? "正在撤销…" : "确认撤销"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
