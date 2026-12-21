import { useMemo, useState } from "react";
import { AlertTriangle, BarChart3, Download, FileText, FolderOpen, Printer, Search, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { ClassMemberDetailDialog } from "@/components/ClassMemberDetailDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { buildClassCasesCsv, buildClassMembersCsv, dateStamp } from "@/lib/classStatsCsv";
import { buildAttentionItems, filterStatsCases, filterStatsMembers, missingSelectedCaseIds, type ClassCaseFilter, type ClassMemberFilter, type MissingCaseMatch } from "@/lib/classStatsFilters";
import { formatCaseTitle } from "@contracts/cases";
import { deadlineInfo } from "@/lib/deadlines";
import { errorMessage, formatDate, formatDateTime } from "@/lib/format";
import { trpc } from "@/providers/trpc";

const caseFilterOptions: Array<{ key: ClassCaseFilter; label: string }> = [
  { key: "all", label: "全部" },
  { key: "active", label: "开放中" },
  { key: "archived", label: "已归档" },
];

const memberFilterOptions: Array<{ key: ClassMemberFilter; label: string }> = [
  { key: "all", label: "全部" },
  { key: "notSubmitted", label: "有未提交" },
  { key: "inactive", label: "7 天无活动" },
  { key: "disabled", label: "已停用" },
];

const caseMatchOptions: Array<{ key: MissingCaseMatch; label: string }> = [
  { key: "any", label: "任一未交" },
  { key: "all", label: "全部未交" },
];

export function ClassStats({ classId }: { classId: number }) {
  const query = trpc.classes.stats.useQuery({ classId }, { retry: false, refetchInterval: 30_000 });
  const [caseFilter, setCaseFilter] = useState<ClassCaseFilter>("all");
  const [caseSearch, setCaseSearch] = useState("");
  const [memberFilter, setMemberFilter] = useState<ClassMemberFilter>("all");
  const [memberSearch, setMemberSearch] = useState("");
  const [selectedCaseIds, setSelectedCaseIds] = useState<number[]>([]);
  const [caseMatch, setCaseMatch] = useState<MissingCaseMatch>("any");
  const [selectedMember, setSelectedMember] = useState<{ userId: number; name: string } | null>(null);
  const cases = useMemo(() => query.data?.cases ?? [], [query.data?.cases]);
  const members = useMemo(() => query.data?.members ?? [], [query.data?.members]);
  const activeCaseCount = query.data?.summary.activeCaseCount ?? 0;
  const caseTitleById = useMemo(() => new Map(cases.map((item, index) => [item.id, formatCaseTitle(item.title, index + 1)])), [cases]);
  const filteredCases = useMemo(() => filterStatsCases(cases, { status: caseFilter, search: caseSearch }), [cases, caseFilter, caseSearch]);
  const filteredMembers = useMemo(() => filterStatsMembers(members, { filter: memberFilter, search: memberSearch, caseIds: selectedCaseIds, caseMatch }), [members, memberFilter, memberSearch, selectedCaseIds, caseMatch]);
  const attention = useMemo(() => buildAttentionItems(cases, members, activeCaseCount), [cases, members, activeCaseCount]);

  if (query.isLoading) return <div className="space-y-4">{[1, 2, 3].map((item) => <div key={item} className="h-36 animate-pulse rounded-xl border bg-card" />)}</div>;
  if (query.isError || !query.data) return <div className="rounded-xl border border-dashed py-16 text-center"><p className="font-semibold">班级统计加载失败</p><p className="mt-2 text-sm text-muted-foreground">{query.error ? errorMessage(query.error) : "暂无数据"}</p><Button className="mt-5" variant="outline" onClick={() => query.refetch()}>重新加载</Button></div>;

  const { class: trainingClass, summary, trend } = query.data;
  const cards = [
    { label: "班级成员", value: summary.memberCount, note: summary.disabledMemberCount ? `含 ${summary.disabledMemberCount} 名已停用` : "已解锁本班的学员", icon: Users },
    { label: "提交率", value: `${summary.completionRate}%`, note: `${summary.submittedCount} / ${summary.activeCaseCount * summary.memberCount} 个成员-案例`, icon: BarChart3 },
    { label: "已提交", value: summary.submittedCount, note: "已正式提交的成员-案例", icon: Download },
    { label: "未提交", value: summary.notSubmittedCount, note: "待完成的成员-案例", icon: FileText },
    { label: "已开始学员", value: summary.startedMemberCount, note: `共 ${summary.memberCount} 名成员`, icon: Users },
    { label: "班级资源", value: summary.materialCount + summary.driveFileCount, note: `${summary.materialCount} 份课件 · ${summary.driveFileCount} 个网盘文件`, icon: FileText },
  ];

  function downloadCsv(filename: string, content: string) {
    const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  function safeName(value: string) {
    return value.replace(/[\\/:*?"<>|]/g, "-");
  }

  function exportCases() {
    downloadCsv(`${safeName(trainingClass.name)}-案例统计-${dateStamp()}.csv`, buildClassCasesCsv(cases));
    toast.success("案例统计已导出");
  }

  function toggleCaseFilter(caseId: number) {
    setSelectedCaseIds((current) => current.includes(caseId) ? current.filter((id) => id !== caseId) : [...current, caseId]);
  }

  function missingCaseLabels(submittedCaseIds: number[] | undefined) {
    return missingSelectedCaseIds(submittedCaseIds, selectedCaseIds).map((caseId) => caseTitleById.get(caseId) ?? `案例 ${caseId}`);
  }

  function exportMembers() {
    const rows = filteredMembers.map((item) => ({
      ...item,
      missingSelectedCases: selectedCaseIds.length ? missingCaseLabels(item.submittedCaseIds).join("；") : undefined,
    }));
    downloadCsv(`${safeName(trainingClass.name)}-学员统计-${dateStamp()}.csv`, buildClassMembersCsv(rows));
    toast.success(selectedCaseIds.length ? "已导出当前筛选的未交学员" : "学员统计已导出");
  }

  return (
    <section aria-labelledby="class-stats-heading" className="space-y-6">
      <div className="hidden print:block">
        <h1 className="text-2xl font-bold">{trainingClass.name} · 班级统计</h1>
        <p className="mt-1 text-xs text-muted-foreground">生成时间：{new Date().toLocaleString("zh-CN")}</p>
      </div>
      <div className="flex flex-wrap items-start justify-between gap-4 print:hidden">
        <div>
          <h2 id="class-stats-heading" className="flex items-center gap-2 text-lg font-bold"><BarChart3 className="size-5 text-primary" />班级统计</h2>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground">案例只有“已提交”和“未提交”两种状态。提交率以开放案例 × 已解锁成员为分母，未正式提交的记录不计入已提交。</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">开放案例 {summary.activeCaseCount}</Badge>
          {summary.overdueCaseCount > 0 && <Badge variant="destructive">{summary.overdueCaseCount} 个案例已截止</Badge>}
          <Button type="button" variant="outline" size="sm" onClick={exportCases} disabled={!cases.length} aria-label="导出案例统计 CSV"><Download />案例 CSV</Button>
          <Button type="button" variant="outline" size="sm" onClick={exportMembers} disabled={!members.length} aria-label="导出学员统计 CSV"><Download />学员 CSV</Button>
          <Button type="button" variant="outline" size="sm" onClick={() => window.print()} aria-label="打印班级统计报告"><Printer />打印报告</Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => <div key={card.label} className="rounded-xl border bg-card p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground"><span>{card.label}</span><card.icon className="size-4 text-primary" /></div>
          <p className="mt-2 text-2xl font-bold tracking-tight">{card.value}</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{card.note}</p>
        </div>)}
      </div>

      <div className="rounded-xl border bg-card p-4 sm:p-5" role="img" aria-label="近 14 天正式提交趋势">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><h3 className="text-sm font-bold">近 14 天活动</h3><p className="mt-1 text-xs text-muted-foreground">每天正式提交的案例数量。</p></div>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><span className="size-2 rounded-full bg-[#2563eb]" />已提交</div>
        </div>
        <div className="mt-4 h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={trend} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} interval="preserveStartEnd" />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={11} width={28} />
              <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
              <Bar dataKey="submissions" name="已提交" fill="#2563eb" radius={[4, 4, 0, 0]} maxBarSize={22} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {attention.length > 0 && <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950 sm:p-5">
        <div className="flex flex-wrap items-center gap-2"><AlertTriangle className="size-5" aria-hidden="true" /><h3 className="text-sm font-bold">需要关注</h3><Badge variant="outline" className="border-amber-300 bg-white/60 text-amber-800">{attention.length} 项</Badge></div>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {attention.map((item) => <li key={item.key} className="flex min-w-0 items-start gap-2 rounded-lg border border-amber-200 bg-white/60 px-3 py-2 text-xs"><Badge variant="outline" className="shrink-0 border-amber-300 text-amber-800">{item.kind === "member" ? "学员" : "案例"}</Badge><span className="min-w-0"><strong className="font-semibold">{item.label}</strong><span className="ml-1.5 text-amber-800">{item.detail}</span></span></li>)}
        </ul>
      </div>}

      <div className="rounded-xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-4 sm:px-5"><div><h3 className="text-sm font-bold">案例完成情况</h3><p className="mt-1 text-xs text-muted-foreground">{summary.caseCount} 个案例，其中 {summary.archivedCaseCount} 个已归档（归档案例不计入总分母）。</p></div><Badge variant="outline">{summary.startedMemberCount} 名学员已开始</Badge></div>
        <div className="flex flex-col gap-2 border-b px-4 py-3 print:hidden sm:flex-row sm:items-center sm:px-5">
          <div className="relative w-full max-w-xs"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" /><Input className="form-input pl-9" placeholder="搜索案例标题" value={caseSearch} onChange={(event) => setCaseSearch(event.target.value)} aria-label="搜索案例统计" /></div>
          <div className="flex flex-wrap items-center gap-1.5">{caseFilterOptions.map((option) => <button key={option.key} type="button" aria-pressed={caseFilter === option.key} onClick={() => setCaseFilter(option.key)} className={`min-h-8 rounded-full border px-2.5 text-xs font-medium transition-colors ${caseFilter === option.key ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:border-primary/45 hover:text-foreground"}`}>{option.label}</button>)}<span className="ml-auto self-center text-xs text-muted-foreground">显示 {filteredCases.length} / {cases.length}</span></div>
        </div>
        {filteredCases.length === 0 ? <p className="px-5 py-12 text-center text-sm text-muted-foreground">{cases.length ? "没有匹配的案例。" : "这个班级还没有案例。"}</p> : (
          <div className="overflow-x-auto print:overflow-visible">
            <table className="w-full min-w-[620px] text-left text-sm print:min-w-0 print:text-[10px]">
              <thead className="border-b bg-secondary/25 text-xs text-muted-foreground"><tr><th className="px-4 py-3 font-medium sm:px-5">案例</th><th className="px-3 py-3 font-medium">截止</th><th className="px-3 py-3 font-medium">提交率</th><th className="px-3 py-3 text-right font-medium">已提交</th><th className="px-3 py-3 text-right font-medium">未提交</th></tr></thead>
              <tbody className="divide-y">
                {filteredCases.map((item) => {
                  const deadline = deadlineInfo(item.dueAt);
                  return <tr key={item.id} className="align-middle">
                    <td className="max-w-[280px] px-4 py-3 sm:px-5"><p className="truncate font-semibold">{item.title}</p><p className="mt-0.5 text-xs text-muted-foreground">{item.status === "archived" ? "已归档" : "开放中"}</p></td>
                    <td className="px-3 py-3 text-xs">{deadline ? <span className={deadline.tone === "overdue" ? "font-semibold text-destructive" : "text-muted-foreground"}>{formatDate(deadline.due)}{deadline.tone === "overdue" ? " · 已截止" : ""}</span> : <span className="text-muted-foreground">未设置</span>}</td>
                    <td className="px-3 py-3"><div className="flex items-center gap-2"><div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${item.completionRate}%` }} /></div><span className="w-10 text-right text-xs font-semibold text-primary">{item.completionRate}%</span></div></td>
                    <td className="px-3 py-3 text-right font-medium">{item.submittedCount}</td>
                    <td className="px-3 py-3 text-right">
                      <button type="button" className="font-medium text-primary underline-offset-2 hover:underline print:no-underline print:text-inherit" onClick={() => { setSelectedCaseIds([item.id]); setCaseMatch("any"); document.getElementById("member-stats-heading")?.scrollIntoView({ behavior: "smooth", block: "start" }); }} aria-label={`筛选未交${item.title}的学员`}>
                        {item.notSubmittedCount}
                      </button>
                    </td>
                  </tr>;
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="rounded-xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-4 sm:px-5"><div><h3 id="member-stats-heading" className="text-sm font-bold">学员完成情况</h3><p className="mt-1 text-xs text-muted-foreground">仅统计已输入班级密码解锁本班的学员；完成率以开放案例数为分母。可按案例筛选未交学员，支持单选和多选。</p></div><Badge variant="outline">{summary.memberCount} 名成员</Badge></div>
        <div className="space-y-3 border-b px-4 py-3 print:hidden sm:px-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative w-full max-w-xs"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" /><Input className="form-input pl-9" placeholder="搜索学员姓名或账号" value={memberSearch} onChange={(event) => setMemberSearch(event.target.value)} aria-label="搜索学员统计" /></div>
            <div className="flex flex-wrap items-center gap-1.5">{memberFilterOptions.map((option) => <button key={option.key} type="button" aria-pressed={memberFilter === option.key} onClick={() => setMemberFilter(option.key)} className={`min-h-8 rounded-full border px-2.5 text-xs font-medium transition-colors ${memberFilter === option.key ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:border-primary/45 hover:text-foreground"}`}>{option.label}</button>)}<span className="ml-auto self-center text-xs text-muted-foreground">显示 {filteredMembers.length} / {members.length}</span></div>
          </div>
          {cases.length > 0 && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-muted-foreground">按未交案例筛选，可单选或多选</p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {selectedCaseIds.length > 1 && caseMatchOptions.map((option) => <button key={option.key} type="button" aria-pressed={caseMatch === option.key} onClick={() => setCaseMatch(option.key)} className={`min-h-8 rounded-full border px-2.5 text-xs font-medium transition-colors ${caseMatch === option.key ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:border-primary/45 hover:text-foreground"}`}>{option.label}</button>)}
                  {selectedCaseIds.length > 0 && <Button type="button" variant="ghost" size="sm" onClick={() => { setSelectedCaseIds([]); setCaseMatch("any"); }}>清除案例筛选</Button>}
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="按未交案例筛选学员">
                {cases.map((item, index) => {
                  const selected = selectedCaseIds.includes(item.id);
                  return <button key={item.id} type="button" aria-pressed={selected} onClick={() => toggleCaseFilter(item.id)} className={`min-h-8 max-w-full rounded-full border px-2.5 text-xs font-medium transition-colors ${selected ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:border-primary/45 hover:text-foreground"}`}>{formatCaseTitle(item.title, index + 1)}{item.status === "archived" ? " · 已归档" : ""}</button>;
                })}
              </div>
              {selectedCaseIds.length > 0 && <p className="mt-2 text-xs text-muted-foreground">{selectedCaseIds.length === 1 ? "当前列出尚未提交该案例的学员。" : caseMatch === "all" ? "当前列出所选案例全部未交的学员。" : "当前列出所选案例中至少有一项未交的学员。"}</p>}
            </div>
          )}
        </div>
        {filteredMembers.length === 0 ? <p className="px-5 py-12 text-center text-sm text-muted-foreground">{members.length ? "没有匹配的学员。" : "还没有学员解锁本班。"}</p> : (
          <div className="overflow-x-auto print:overflow-visible">
            <table className="w-full min-w-[720px] text-left text-sm print:min-w-0 print:text-[10px]">
              <thead className="border-b bg-secondary/25 text-xs text-muted-foreground"><tr><th className="px-4 py-3 font-medium sm:px-5">学员</th><th className="px-3 py-3 font-medium">状态</th><th className="px-3 py-3 font-medium">完成率</th><th className="px-3 py-3 text-right font-medium">已提交</th><th className="px-3 py-3 text-right font-medium">未提交</th>{selectedCaseIds.length > 0 && <th className="px-4 py-3 font-medium">未交所选案例</th>}<th className="px-4 py-3 font-medium">最近活动</th><th className="px-4 py-3 font-medium">操作</th></tr></thead>
              <tbody className="divide-y">
                {filteredMembers.map((item) => {
                  const missingLabels = selectedCaseIds.length ? missingCaseLabels(item.submittedCaseIds) : [];
                  return <tr key={item.userId} className="align-middle">
                  <td className="max-w-[220px] px-4 py-3 sm:px-5"><p className="truncate font-semibold">{item.name}</p><p className="mt-0.5 truncate text-xs text-muted-foreground">@{item.username}</p></td>
                  <td className="px-3 py-3">{item.userStatus === "active" ? <Badge variant="secondary">正常</Badge> : <Badge variant="outline">已停用</Badge>}</td>
                  <td className="px-3 py-3"><div className="flex items-center gap-2"><div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${item.completionRate}%` }} /></div><span className="w-10 text-right text-xs font-semibold text-primary">{item.completionRate}%</span></div></td>
                  <td className="px-3 py-3 text-right font-medium">{item.submittedCount}</td>
                  <td className="px-3 py-3 text-right text-muted-foreground">{item.notSubmittedCount}</td>
                  {selectedCaseIds.length > 0 && <td className="max-w-[240px] px-4 py-3 text-xs text-muted-foreground">{missingLabels.join("、") || "—"}</td>}
                  <td className="px-4 py-3 text-xs text-muted-foreground">{item.lastActivityAt ? formatDateTime(item.lastActivityAt) : "暂无案例活动"}</td>
                  <td className="px-4 py-3"><Button type="button" variant="ghost" size="sm" onClick={() => setSelectedMember({ userId: item.userId, name: item.name })}>明细</Button></td>
                </tr>;
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="flex items-center gap-2 text-xs text-muted-foreground"><FolderOpen className="size-3.5" />共 {summary.driveFolderCount} 个网盘文件夹；统计只展示当前班级数据。</p>

      <ClassMemberDetailDialog classId={classId} userId={selectedMember?.userId ?? 0} memberName={selectedMember?.name ?? ""} open={Boolean(selectedMember)} onOpenChange={(open) => { if (!open) setSelectedMember(null); }} />
    </section>
  );
}
