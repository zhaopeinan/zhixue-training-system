import { ScrollText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { errorMessage, formatDateTime } from "@/lib/format";
import { trpc } from "@/providers/trpc";

const actionLabels: Record<string, string> = {
  "submission.review": "复核成果",
  "submission.pack": "打包下载作品",
  "user.set_status": "修改账号状态",
  "user.reset_password": "重置密码",
  "class.revoke_access": "撤销班级访问",
  "announcement.create": "发布班级公告",
  "announcement.delete": "删除班级公告",
  "class.set_sections": "调整班级栏目",
};

const targetLabels: Record<string, string> = {
  submission: "提交",
  case: "案例",
  user: "用户",
  class: "班级",
  announcement: "公告",
};

export default function AdminAuditPage() {
  const query = trpc.admin.auditLogs.useQuery(undefined, { retry: false });

  return (
    <div className="page-container">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-primary">运行保障</p>
          <h1 className="mt-1 flex items-center gap-3 text-3xl font-bold tracking-tight"><ScrollText className="size-7 text-primary" aria-hidden="true" />审计日志</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">记录复核、账号安全、班级访问、栏目开关与公告等关键管理员操作，保留最近 100 条。不保存密码或文件内容。</p>
        </div>
      </div>

      {query.isLoading ? (
        <div className="mt-7 space-y-3">{[1, 2, 3].map((item) => <div key={item} className="h-24 animate-pulse rounded-xl border bg-card" />)}</div>
      ) : query.isError ? (
        <div className="mt-7 rounded-xl border border-dashed py-16 text-center"><p className="font-semibold">审计日志加载失败</p><p className="mt-2 text-sm text-muted-foreground">{errorMessage(query.error)}</p><Button className="mt-5" variant="outline" onClick={() => query.refetch()}>重新加载</Button></div>
      ) : !query.data?.length ? (
        <div className="mt-7 rounded-xl border border-dashed py-20 text-center"><ScrollText className="mx-auto size-10 text-muted-foreground" aria-hidden="true" /><p className="mt-4 font-semibold">还没有审计记录</p><p className="mt-2 text-sm text-muted-foreground">复核成果、重置密码、撤销班级访问或发布公告后，记录会出现在这里。</p></div>
      ) : (
        <div className="mt-7 divide-y rounded-xl border bg-card">
          {query.data.map((item) => (
            <article key={item.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6 sm:p-5">
              <div className="flex min-w-0 items-start gap-3">
                <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary"><ScrollText className="size-4" aria-hidden="true" /></span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">{actionLabels[item.action] ?? item.action}</Badge>
                    <Badge variant="outline">{targetLabels[item.targetType] ?? item.targetType}{item.targetId ? ` #${item.targetId}` : ""}</Badge>
                  </div>
                  <p className="mt-2 text-sm font-semibold">{item.actorName ?? "已删除用户"} <span className="font-normal text-muted-foreground">@{item.actorUsername ?? "-"}</span></p>
                  {item.detail && <p className="mt-1 break-words text-xs leading-6 text-muted-foreground">{item.detail}</p>}
                </div>
              </div>
              <time className="shrink-0 text-xs text-muted-foreground" dateTime={new Date(item.createdAt).toISOString()}>{formatDateTime(item.createdAt)}</time>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
