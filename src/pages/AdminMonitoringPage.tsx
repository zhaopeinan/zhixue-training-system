import { Activity, AlertTriangle, CheckCircle2, Clock3, Database, HardDrive, MemoryStick, RefreshCw, Server, UsersRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { errorMessage, formatDate } from "@/lib/format";
import { trpc } from "@/providers/trpc";

function formatUptime(seconds: number) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor(seconds % 86400 / 3600);
  const minutes = Math.floor(seconds % 3600 / 60);
  return `${days ? `${days} 天 ` : ""}${hours} 小时 ${minutes} 分钟`;
}

function formatMegabytes(bytes: number) {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function formatCapacity(bytes?: number) {
  if (bytes === undefined) return "不可用";
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
  return formatMegabytes(bytes);
}

export default function AdminMonitoringPage() {
  const healthQuery = trpc.admin.health.useQuery(undefined, { refetchInterval: 15_000 });
  const overviewQuery = trpc.admin.overview.useQuery(undefined, { refetchInterval: 30_000 });
  const health = healthQuery.data;

  return (
    <div className="page-container">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-sm font-semibold text-primary">运行保障</p><div className="mt-1 flex flex-wrap items-center gap-3"><h1 className="text-3xl font-bold tracking-tight">系统监控</h1>{health && <Badge variant={health.status === "healthy" ? "secondary" : "destructive"}>{health.status === "healthy" ? "运行正常" : "部分异常"}</Badge>}</div><p className="mt-2 text-sm text-muted-foreground">每 15 秒检查应用、数据库和文件存储状态。</p></div>
        <Button variant="outline" disabled={healthQuery.isFetching} onClick={() => { void Promise.all([healthQuery.refetch(), overviewQuery.refetch()]); }}><RefreshCw className={healthQuery.isFetching ? "animate-spin" : ""} />立即检查</Button>
      </div>

      {healthQuery.isLoading ? <div className="mt-8 grid gap-4 lg:grid-cols-3">{[1, 2, 3].map((item) => <div key={item} className="h-64 animate-pulse rounded-xl border bg-card" />)}</div> : healthQuery.isError || !health ? <div className="mt-8 rounded-lg border border-dashed py-20 text-center"><AlertTriangle className="mx-auto size-9 text-destructive" /><p className="mt-4 font-semibold">监控数据加载失败</p><p className="mt-2 text-sm text-muted-foreground">{healthQuery.error ? errorMessage(healthQuery.error) : "暂无监控数据"}</p><Button className="mt-5" variant="outline" onClick={() => healthQuery.refetch()}>重新检查</Button></div> : <>
        <div className="mt-8 grid gap-4 lg:grid-cols-3">
          <section className="rounded-xl border bg-card p-5" aria-labelledby="app-health-heading">
            <div className="flex items-center justify-between"><span className="flex size-10 items-center justify-center rounded-lg bg-secondary text-primary"><Server className="size-5" /></span><span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700"><span className="status-dot" />运行中</span></div>
            <h2 id="app-health-heading" className="mt-5 text-lg font-bold">应用服务</h2><p className="mt-1 text-xs text-muted-foreground">培训系统 Node.js 服务</p>
            <dl className="mt-5 space-y-3 text-sm"><div className="flex justify-between gap-3"><dt className="text-muted-foreground">连续运行</dt><dd className="text-right font-medium">{formatUptime(health.application.uptimeSeconds)}</dd></div><div className="flex justify-between gap-3"><dt className="text-muted-foreground">Node.js</dt><dd>{health.application.nodeVersion}</dd></div><div className="flex justify-between gap-3"><dt className="text-muted-foreground">运行环境</dt><dd>{health.application.environment}</dd></div></dl>
          </section>

          <section className="rounded-xl border bg-card p-5" aria-labelledby="db-health-heading">
            <div className="flex items-center justify-between"><span className="flex size-10 items-center justify-center rounded-lg bg-secondary text-primary"><Database className="size-5" /></span><span className={`flex items-center gap-1.5 text-xs font-semibold ${health.database.status === "healthy" ? "text-emerald-700" : "text-destructive"}`}><span className="status-dot" />{health.database.status === "healthy" ? "连接正常" : "连接异常"}</span></div>
            <h2 id="db-health-heading" className="mt-5 text-lg font-bold">数据库</h2><p className="mt-1 text-xs text-muted-foreground">业务数据与提交记录</p>
            <dl className="mt-5 space-y-3 text-sm"><div className="flex justify-between gap-3"><dt className="text-muted-foreground">响应时间</dt><dd>{health.database.latencyMs} ms</dd></div><div className="flex justify-between gap-3"><dt className="text-muted-foreground">版本</dt><dd className="break-all text-right text-xs">{health.database.version ?? "不可用"}</dd></div></dl>
            {health.database.message && <p className="mt-4 text-xs leading-5 text-destructive">{health.database.message}</p>}
          </section>

          <section className="rounded-xl border bg-card p-5" aria-labelledby="storage-health-heading">
            <div className="flex items-center justify-between"><span className="flex size-10 items-center justify-center rounded-lg bg-secondary text-primary"><HardDrive className="size-5" /></span><span className={`flex items-center gap-1.5 text-xs font-semibold ${health.storage.status === "healthy" ? "text-emerald-700" : "text-destructive"}`}><span className="status-dot" />{health.storage.status === "healthy" ? "读写可用" : "连接异常"}</span></div>
            <h2 id="storage-health-heading" className="mt-5 text-lg font-bold">文件存储</h2><p className="mt-1 text-xs text-muted-foreground">课件、Word 报告、PPT 和视频成果</p>
            <dl className="mt-5 space-y-3 text-sm"><div className="flex justify-between gap-3"><dt className="text-muted-foreground">响应时间</dt><dd>{health.storage.latencyMs} ms</dd></div><div className="flex justify-between gap-3"><dt className="text-muted-foreground">存储方式</dt><dd>{health.storage.driver}</dd></div></dl>
            {health.storage.message && <p className="mt-4 text-xs leading-5 text-destructive">{health.storage.message}</p>}
          </section>
        </div>

        <div className="mt-7 grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border bg-card p-5 sm:p-6" aria-labelledby="server-memory-heading">
            <div className="flex items-start justify-between gap-3"><div className="flex items-center gap-3"><MemoryStick className="size-5 text-primary" /><div><h2 id="server-memory-heading" className="text-base font-bold">服务器内存</h2><p className="text-xs text-muted-foreground">服务器整体内存，包含所有运行进程</p></div></div><strong className="text-lg">{health.server.memoryUsagePercent.toFixed(1)}%</strong></div>
            <div className="mt-5 h-2 overflow-hidden rounded-full bg-muted"><div className={`h-full rounded-full ${health.server.memoryUsagePercent >= 90 ? "bg-destructive" : "bg-primary"}`} style={{ width: `${Math.min(100, health.server.memoryUsagePercent)}%` }} /></div>
            <div className="mt-5 grid grid-cols-3 gap-3 text-sm"><div><p className="text-xs text-muted-foreground">总内存</p><p className="mt-1 font-semibold">{formatCapacity(health.server.memoryTotalBytes)}</p></div><div><p className="text-xs text-muted-foreground">已使用</p><p className="mt-1 font-semibold">{formatCapacity(health.server.memoryUsedBytes)}</p></div><div><p className="text-xs text-muted-foreground">可用</p><p className="mt-1 font-semibold">{formatCapacity(health.server.memoryFreeBytes)}</p></div></div>
          </section>

          <section className="rounded-xl border bg-card p-5 sm:p-6" aria-labelledby="server-disk-heading">
            <div className="flex items-start justify-between gap-3"><div className="flex items-center gap-3"><HardDrive className="size-5 text-primary" /><div><h2 id="server-disk-heading" className="text-base font-bold">服务器磁盘</h2><p className="text-xs text-muted-foreground">应用与文件存储所在磁盘</p></div></div><strong className="text-lg">{health.disk.usagePercent === undefined ? "不可用" : `${health.disk.usagePercent.toFixed(1)}%`}</strong></div>
            <div className="mt-5 h-2 overflow-hidden rounded-full bg-muted"><div className={`h-full rounded-full ${(health.disk.usagePercent ?? 0) >= 90 ? "bg-destructive" : "bg-primary"}`} style={{ width: `${Math.min(100, health.disk.usagePercent ?? 0)}%` }} /></div>
            <div className="mt-5 grid grid-cols-3 gap-3 text-sm"><div><p className="text-xs text-muted-foreground">总容量</p><p className="mt-1 font-semibold">{formatCapacity(health.disk.totalBytes)}</p></div><div><p className="text-xs text-muted-foreground">已使用</p><p className="mt-1 font-semibold">{formatCapacity(health.disk.usedBytes)}</p></div><div><p className="text-xs text-muted-foreground">可用</p><p className="mt-1 font-semibold">{formatCapacity(health.disk.availableBytes)}</p></div></div>
            {health.disk.message && <p className="mt-4 text-xs leading-5 text-destructive">{health.disk.message}</p>}
          </section>
        </div>

        <div className="mt-7 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <section className="rounded-xl border bg-card p-5 sm:p-6" aria-labelledby="memory-heading">
            <div className="flex items-center gap-3"><MemoryStick className="size-5 text-primary" /><div><h2 id="memory-heading" className="text-base font-bold">应用内存</h2><p className="text-xs text-muted-foreground">当前 Node.js 进程使用情况</p></div></div>
            <div className="mt-6 grid gap-4 sm:grid-cols-2"><div className="rounded-lg bg-secondary/40 p-4"><p className="text-xs text-muted-foreground">常驻内存 RSS</p><p className="mt-2 text-2xl font-bold">{formatMegabytes(health.application.memoryRssBytes)}</p></div><div className="rounded-lg bg-secondary/40 p-4"><p className="text-xs text-muted-foreground">堆内存使用</p><p className="mt-2 text-2xl font-bold">{formatMegabytes(health.application.heapUsedBytes)}</p><p className="mt-1 text-xs text-muted-foreground">已分配 {formatMegabytes(health.application.heapTotalBytes)}</p></div></div>
          </section>

          <section className="rounded-xl border bg-card p-5 sm:p-6" aria-labelledby="monitor-session-heading">
            <h2 id="monitor-session-heading" className="text-base font-bold">在线与检查时间</h2>
            <div className="mt-5 space-y-4 text-sm"><p className="flex items-center justify-between gap-3"><span className="flex items-center gap-2 text-muted-foreground"><UsersRound className="size-4" />有效登录会话</span><strong>{overviewQuery.data?.stats.activeSessionCount ?? "—"}</strong></p><p className="flex items-center justify-between gap-3"><span className="flex items-center gap-2 text-muted-foreground"><Clock3 className="size-4" />最近检查</span><span>{formatDate(new Date(health.checkedAt))}</span></p><p className="flex items-center justify-between gap-3"><span className="flex items-center gap-2 text-muted-foreground"><Activity className="size-4" />监控频率</span><span>15 秒</span></p></div>
          </section>
        </div>

        <div className="mt-6 flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-xs leading-5 text-emerald-950"><CheckCircle2 className="mt-0.5 size-4 shrink-0" /><p>健康检查通过实际数据库查询和存储目录读取获取状态；异常时会显示具体服务与错误信息。</p></div>
      </>}
    </div>
  );
}
