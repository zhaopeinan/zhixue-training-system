import { useMemo, useState } from "react";
import { AudioLines, BookOpenCheck, Clapperboard, ClipboardList, Layers3, Pencil, Presentation, Search, SearchCheck } from "lucide-react";
import { CaseTemplateDialog } from "@/components/CaseTemplateDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessage, formatDate } from "@/lib/format";
import { trpc } from "@/providers/trpc";

const typeMeta = {
  title_evaluation: { label: "职称评聘", icon: ClipboardList },
  deep_research: { label: "深度调研", icon: SearchCheck },
  ppt_generation: { label: "PPT 制作", icon: Presentation },
  video_animation: { label: "讲解动画视频", icon: Clapperboard },
  meeting_minutes: { label: "会议纪要", icon: AudioLines },
  official_document: { label: "正式公文", icon: BookOpenCheck },
  onboarding_plan: { label: "入职培训", icon: BookOpenCheck },
  recruitment_poster: { label: "招聘海报", icon: BookOpenCheck },
  resume_screening: { label: "简历初筛", icon: BookOpenCheck },
  portfolio_website: { label: "作品集网站", icon: BookOpenCheck },
  visual_explainer: { label: "信息图", icon: BookOpenCheck },
  custom_skill_expert: { label: "Skill 综合项目", icon: BookOpenCheck },
};

type CaseTemplate = {
  id: number;
  caseType: keyof typeof typeMeta;
  title: string;
  description: string | null;
  workbuddyDownloadUrl: string;
};

export default function AdminCasesPage() {
  const templatesQuery = trpc.admin.templates.useQuery();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [editing, setEditing] = useState<CaseTemplate | null>(null);

  const filtered = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return (templatesQuery.data ?? []).filter((item) => {
      if (typeFilter !== "all" && item.caseType !== typeFilter) return false;
      return !keyword || `${item.title} ${item.description ?? ""}`.toLowerCase().includes(keyword);
    });
  }, [templatesQuery.data, typeFilter, search]);

  return (
    <div className="page-container">
      <div><p className="text-sm font-semibold text-primary">通用案例库</p><h1 className="mt-1 text-3xl font-bold tracking-tight">案例管理</h1><p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">维护系统中的全部通用案例。这里没有班级和序号；添加到班次时带入最新通用信息，班次内可独立修改并调整顺序。</p></div>

      <div className="mt-8 grid gap-3 rounded-xl border bg-card p-4 md:grid-cols-[2fr_1fr]">
        <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input className="form-input pl-9" placeholder="搜索通用案例" value={search} onChange={(event) => setSearch(event.target.value)} aria-label="搜索通用案例" /></div>
        <select className="form-input rounded-md border px-3 text-sm" aria-label="按案例类型筛选" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}><option value="all">全部类型</option>{Object.entries(typeMeta).map(([value, meta]) => <option key={value} value={value}>{meta.label}</option>)}</select>
      </div>

      <div className="mt-7 flex items-center justify-between border-b pb-3"><h2 className="text-sm font-semibold">全部通用案例</h2><span className="text-sm text-muted-foreground">{filtered.length} 个案例</span></div>

      {templatesQuery.isLoading ? <div className="mt-5 grid gap-4 md:grid-cols-2">{[1, 2, 3, 4].map((item) => <div key={item} className="h-52 animate-pulse rounded-lg border bg-card" />)}</div> : templatesQuery.isError ? <div className="mt-5 rounded-lg border border-dashed py-16 text-center"><p className="font-semibold">通用案例加载失败</p><p className="mt-2 text-sm text-muted-foreground">{errorMessage(templatesQuery.error)}</p><Button className="mt-5" variant="outline" onClick={() => templatesQuery.refetch()}>重新加载</Button></div> : !filtered.length ? <div className="mt-5 rounded-lg border border-dashed py-20 text-center"><Layers3 className="mx-auto size-9 text-muted-foreground" /><p className="mt-4 font-semibold">没有符合条件的通用案例</p></div> : <div className="mt-5 grid gap-4 md:grid-cols-2">
        {filtered.map((item) => {
          const meta = typeMeta[item.caseType];
          const Icon = meta.icon;
          return <article key={item.id} className="flex min-w-0 flex-col rounded-xl border bg-card p-5 sm:p-6">
            <div className="flex items-start gap-4"><span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary"><Icon className="size-6" /></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="break-words text-base font-bold">{item.title}</h3><Badge variant="secondary">通用案例</Badge></div><p className="mt-1 text-xs text-muted-foreground">{meta.label}</p></div></div>
            <p className="mt-4 flex-1 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{item.description || "暂无通用案例说明"}</p>
            <div className="mt-5 flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between"><span className="text-xs text-muted-foreground">更新于 {formatDate(item.updatedAt)}</span><Button variant="outline" size="sm" onClick={() => setEditing(item)}><Pencil />配置通用信息</Button></div>
          </article>;
        })}
      </div>}

      <div className="mt-7 rounded-lg border bg-secondary/30 p-4 text-xs leading-6 text-muted-foreground">需要让学员完成案例时，请进入 <strong className="text-foreground">班次管理 → 班级案例 → 添加案例</strong>。班级案例的序号、名称、说明和下载链接可在班次内单独设置。</div>

      {editing && <CaseTemplateDialog key={editing.id} template={editing} open onOpenChange={(open) => { if (!open) setEditing(null); }} />}
    </div>
  );
}
