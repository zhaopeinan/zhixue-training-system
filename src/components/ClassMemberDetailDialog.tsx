import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { errorMessage, formatDate, formatDateTime } from "@/lib/format";
import { trpc } from "@/providers/trpc";

const statusLabels: Record<string, string> = {
  draft: "草稿",
  submitted: "待复核",
  reviewed: "已通过",
  returned: "已退回",
};

function statusVariant(status: string | undefined) {
  if (status === "reviewed" || status === "submitted") return "secondary" as const;
  if (status === "returned") return "destructive" as const;
  return "outline" as const;
}

export function ClassMemberDetailDialog({ classId, userId, memberName, open, onOpenChange }: {
  classId: number;
  userId: number;
  memberName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const query = trpc.classes.memberDetail.useQuery({ classId, userId }, { enabled: open && userId > 0, retry: false });
  const data = query.data;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{memberName} 的学习明细</DialogTitle>
          <DialogDescription>逐案例查看该学员的提交、复核状态与最近活动。</DialogDescription>
        </DialogHeader>

        {query.isLoading ? (
          <div className="space-y-3">{[1, 2, 3].map((item) => <div key={item} className="h-20 animate-pulse rounded-lg border bg-card" />)}</div>
        ) : query.isError || !data ? (
          <div className="rounded-lg border border-dashed py-10 text-center"><p className="text-sm font-semibold">学员明细加载失败</p><p className="mt-2 text-xs text-muted-foreground">{query.error ? errorMessage(query.error) : "暂无数据"}</p><Button className="mt-4" variant="outline" size="sm" onClick={() => query.refetch()}>重新加载</Button></div>
        ) : (
          <div className="space-y-5">
            <div className="grid gap-3 rounded-lg border bg-secondary/25 p-4 text-xs sm:grid-cols-2">
              <p><span className="text-muted-foreground">账号</span><strong className="ml-2">@{data.member.username}</strong></p>
              <p><span className="text-muted-foreground">状态</span><strong className="ml-2">{data.member.userStatus === "active" ? "正常" : "已停用"}</strong></p>
              <p><span className="text-muted-foreground">手机号</span><strong className="ml-2">{data.member.phone || "未填写"}</strong></p>
              <p><span className="text-muted-foreground">最后进入</span><strong className="ml-2">{data.member.lastSeenAt ? formatDateTime(data.member.lastSeenAt) : "—"}</strong></p>
              <p><span className="text-muted-foreground">加入班级</span><strong className="ml-2">{formatDate(data.member.joinedAt)}</strong></p>
            </div>

            <div className="divide-y rounded-lg border bg-card">
              {data.cases.length === 0 ? <p className="px-4 py-10 text-center text-sm text-muted-foreground">这个班级还没有案例。</p> : data.cases.map((item) => {
                const status = item.submission?.status;
                const label = status ? statusLabels[status] ?? status : "未开始";
                return (
                  <article key={item.id} className="p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2"><p className="text-sm font-semibold">{item.title}</p>{item.status === "archived" && <Badge variant="outline">已归档</Badge>}<Badge variant={statusVariant(status)}>{label}</Badge></div>
                        <p className="mt-1 text-xs text-muted-foreground">{item.dueAt ? `截止 ${formatDate(item.dueAt)}` : "未设置截止日期"}{item.submission ? ` · 最近更新 ${formatDateTime(item.submission.updatedAt)}` : ""}</p>
                      </div>
                      <span className="text-xs font-semibold text-primary">{item.submission?.progress ?? 0}%</span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${item.submission?.progress ?? 0}%` }} /></div>
                    {item.submission?.submittedAt && <p className="mt-2 text-[11px] text-muted-foreground">正式提交于 {formatDateTime(item.submission.submittedAt)}{item.submission.reviewedAt ? ` · 复核于 ${formatDateTime(item.submission.reviewedAt)}` : ""}</p>}
                    {item.submission?.reviewComment && <p className={`mt-2 rounded-md px-3 py-2 text-xs leading-5 ${status === "returned" ? "bg-amber-50 text-amber-950" : "bg-secondary/40 text-muted-foreground"}`}>复核意见：{item.submission.reviewComment}</p>}
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
