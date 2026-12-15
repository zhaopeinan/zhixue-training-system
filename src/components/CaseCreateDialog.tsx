import { useState, type FormEvent } from "react";
import { Check, AudioLines, BookOpenCheck, Clapperboard, ClipboardList, Presentation, SearchCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { parseDateInput, toDateInputValue } from "@/lib/deadlines";
import { errorMessage } from "@/lib/format";
import { trpc } from "@/providers/trpc";
import { DEFAULT_WORKBUDDY_DOWNLOAD_URL } from "@contracts/deepResearch";
import { isWorkbuddyArtifactCase, type WorkbuddyArtifactCaseType } from "@contracts/workbuddyArtifacts";

type CaseType = "title_evaluation" | "deep_research" | "ppt_generation" | "video_animation" | "meeting_minutes" | WorkbuddyArtifactCaseType;

export type CaseForEdit = {
  id: number;
  caseType: CaseType;
  title: string;
  description: string | null;
  workbuddyDownloadUrl: string;
  dueAt: Date | string | null;
};

const typeIcons = {
  title_evaluation: ClipboardList,
  deep_research: SearchCheck,
  ppt_generation: Presentation,
  video_animation: Clapperboard,
  meeting_minutes: AudioLines,
  official_document: BookOpenCheck,
  onboarding_plan: BookOpenCheck,
  recruitment_poster: BookOpenCheck,
  resume_screening: BookOpenCheck,
  portfolio_website: BookOpenCheck,
  visual_explainer: BookOpenCheck,
  custom_skill_expert: BookOpenCheck,
};

type CaseTemplate = {
  id: number;
  caseType: CaseType;
  title: string;
  description: string | null;
  workbuddyDownloadUrl: string;
};

type CaseDialogProps = {
  classId: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trainingCase?: CaseForEdit;
};

export function CaseCreateDialog(props: CaseDialogProps) {
  const templatesQuery = trpc.admin.templates.useQuery(undefined, { enabled: props.open && !props.trainingCase, refetchOnMount: "always" });
  if (props.trainingCase) return <CaseDialogForm {...props} templates={[]} />;
  if (templatesQuery.isError) return <Dialog open={props.open} onOpenChange={props.onOpenChange}><DialogContent><DialogHeader><DialogTitle>通用案例加载失败</DialogTitle><DialogDescription>{errorMessage(templatesQuery.error)}</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" onClick={() => props.onOpenChange(false)}>关闭</Button><Button onClick={() => templatesQuery.refetch()}>重新加载</Button></DialogFooter></DialogContent></Dialog>;
  if (!templatesQuery.isFetchedAfterMount || !templatesQuery.data) return <Dialog open={props.open} onOpenChange={props.onOpenChange}><DialogContent><DialogHeader><DialogTitle>正在读取通用案例</DialogTitle><DialogDescription>加载最新通用信息后，将自动带入班级案例。</DialogDescription></DialogHeader><div className="h-40 animate-pulse rounded-lg border bg-card" /></DialogContent></Dialog>;
  return <CaseDialogForm {...props} templates={templatesQuery.data} />;
}

function CaseDialogForm({ classId, open, onOpenChange, trainingCase, templates }: CaseDialogProps & { templates: CaseTemplate[] }) {
  const utils = trpc.useUtils();
  const initialTemplate = templates.find((item) => item.id === 2) ?? templates[0];
  const [selectedTemplateIds, setSelectedTemplateIds] = useState<number[]>(trainingCase || !initialTemplate ? [] : [initialTemplate.id]);
  const [title, setTitle] = useState(trainingCase?.title ?? initialTemplate?.title ?? "");
  const [description, setDescription] = useState(trainingCase?.description ?? initialTemplate?.description ?? "");
  const [workbuddyDownloadUrl, setWorkbuddyDownloadUrl] = useState(trainingCase?.workbuddyDownloadUrl ?? initialTemplate?.workbuddyDownloadUrl ?? DEFAULT_WORKBUDDY_DOWNLOAD_URL);
  const [dueAt, setDueAt] = useState(() => toDateInputValue(trainingCase?.dueAt));
  const [error, setError] = useState("");
  const selectedTemplates = templates.filter((item) => selectedTemplateIds.includes(item.id));
  const singleTemplate = selectedTemplates.length === 1 ? selectedTemplates[0] : null;
  const includesResearch = trainingCase?.caseType === "deep_research" || selectedTemplates.some((item) => item.caseType === "deep_research");
  const includesPpt = trainingCase?.caseType === "ppt_generation" || selectedTemplates.some((item) => item.caseType === "ppt_generation");
  const includesVideo = trainingCase?.caseType === "video_animation" || selectedTemplates.some((item) => item.caseType === "video_animation");
  const includesMeetingMinutes = trainingCase?.caseType === "meeting_minutes" || selectedTemplates.some((item) => item.caseType === "meeting_minutes");
  const includesArtifact = trainingCase ? isWorkbuddyArtifactCase(trainingCase.caseType) : selectedTemplates.some((item) => isWorkbuddyArtifactCase(item.caseType));
  const includesWorkBuddy = trainingCase ? trainingCase.caseType !== "title_evaluation" : selectedTemplates.some((item) => item.caseType !== "title_evaluation");

  async function handleSuccess() {
    toast.success(trainingCase ? "班级案例配置已保存" : `已添加 ${selectedTemplates.length} 个案例`, {
      description: trainingCase ? "当前班次的定制信息已更新。" : "通用信息已带入，可在班次内继续修改或调整顺序。",
    });
    onOpenChange(false);
    await Promise.all([
      utils.cases.list.invalidate({ classId }),
      utils.admin.overview.invalidate(),
      trainingCase ? utils.cases.get.invalidate({ caseId: trainingCase.id }) : Promise.resolve(),
    ]);
  }

  const createMany = trpc.cases.createMany.useMutation({ onSuccess: handleSuccess, onError: (cause) => setError(errorMessage(cause)) });
  const update = trpc.cases.update.useMutation({ onSuccess: handleSuccess, onError: (cause) => setError(errorMessage(cause)) });
  const pending = createMany.isPending || update.isPending;

  function applyTemplate(template: (typeof templates)[number]) {
    setTitle(template.title);
    setDescription(template.description ?? "");
    setWorkbuddyDownloadUrl(template.workbuddyDownloadUrl);
  }

  function toggleTemplate(template: (typeof templates)[number]) {
    setError("");
    setSelectedTemplateIds((current) => {
      const selected = current.includes(template.id) ? current.filter((id) => id !== template.id) : [...current, template.id];
      if (selected.length === 1) applyTemplate(templates.find((item) => item.id === selected[0]) ?? template);
      return selected;
    });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (trainingCase) {
      update.mutate({
        caseId: trainingCase.id,
        title: title.trim(),
        description: description.trim(),
        workbuddyDownloadUrl: includesWorkBuddy ? workbuddyDownloadUrl.trim() : undefined,
        dueAt: parseDateInput(dueAt),
      });
      return;
    }
    createMany.mutate({
      classId,
      cases: selectedTemplates.map((template) => ({
        templateId: template.id,
        caseType: template.caseType,
        title: singleTemplate ? title.trim() : template.title,
        description: singleTemplate ? description.trim() : template.description ?? "",
        workbuddyDownloadUrl: template.caseType !== "title_evaluation" ? workbuddyDownloadUrl.trim() : undefined,
        dueAt: parseDateInput(dueAt),
      })),
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!pending) onOpenChange(next); }}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{trainingCase ? "配置班级案例" : "批量添加班级案例"}</DialogTitle>
          <DialogDescription>{trainingCase ? "修改当前班次的名称、说明、截止日期和下载链接，不影响通用案例及其他班次。" : "选择通用案例并带入最新信息，添加后可进行班次内二次修改和排序。"}</DialogDescription>
        </DialogHeader>

        {!trainingCase && <>
          <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label="选择要添加的通用案例，可多选">
            {templates.map((template) => {
              const Icon = typeIcons[template.caseType];
              const selected = selectedTemplateIds.includes(template.id);
              return <button key={template.id} type="button" aria-pressed={selected} onClick={() => toggleTemplate(template)} className={`relative min-h-40 rounded-xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${selected ? "border-primary bg-secondary/70 ring-1 ring-primary/20" : "bg-card hover:border-primary/40 hover:bg-secondary/30"}`}>
                <span className={`flex size-10 items-center justify-center rounded-lg ${selected ? "bg-primary text-primary-foreground" : "bg-secondary text-primary"}`}><Icon className="size-5" /></span>
                {selected && <span className="absolute right-3 top-3 flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground"><Check className="size-4" /></span>}
                <span className="mt-4 block pr-7 text-sm font-bold">{template.title}</span>
                <span className="mt-2 line-clamp-3 block text-xs leading-5 text-muted-foreground">{template.description}</span>
              </button>;
            })}
          </div>
          <p className="text-xs leading-5 text-muted-foreground">已选择 {selectedTemplates.length} 个案例。序号由班次排序位置决定，通用信息可在此二次修改。</p>
        </>}

        <form onSubmit={submit} className="min-w-0 space-y-5">
          {includesResearch && <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs leading-5 text-blue-950">学员在 WorkBuddy 中完成调研并生成 Word 报告，本系统提供图文指导并接收最终文件。</div>}
          {includesPpt && <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs leading-5 text-blue-950">学员根据案例一的调研报告在 WorkBuddy 中生成 PPT，本系统提供图文指导并接收 .pptx 成果。</div>}
          {includesVideo && <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs leading-5 text-blue-950">学员使用 video-shotcraft 制作讲解动画视频，本系统提供图文指导并接收 .mp4 成果，单文件最大 100MB。</div>}
          {includesMeetingMinutes && <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs leading-5 text-blue-950">学员在 WorkBuddy 中先将录音转写为 Word 文字稿，再整理结构化会议纪要，本系统接收最终 .docx 纪要。</div>}
          {includesArtifact && <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs leading-5 text-blue-950">学员按照案例专属图文指南在 WorkBuddy 中完成操作，下载配套素材并回传对应成果文件。</div>}
          {(trainingCase || singleTemplate) && <>
            <div><label htmlFor="case-title" className="field-label">班级案例名称</label><Input id="case-title" className="form-input" value={title} onChange={(event) => setTitle(event.target.value)} minLength={2} maxLength={100} required /><p className="mt-2 text-xs text-muted-foreground">无需填写序号，系统根据班次内排序自动生成。</p></div>
            <div><label htmlFor="case-description" className="field-label">班级案例说明</label><Textarea id="case-description" className="form-input min-h-28 resize-y" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={1000} /></div>
            <div><label htmlFor="case-due-at" className="field-label">截止日期（可选）</label><Input id="case-due-at" className="form-input" type="date" value={dueAt} onChange={(event) => setDueAt(event.target.value)} /><p className="mt-2 text-xs text-muted-foreground">截止当天 23:59 前仍可提交；过期后标记为已截止，学员仍可补交。</p></div>
          </>}
          {includesWorkBuddy && <div>
            <label htmlFor="workbuddy-download-url" className="field-label">WorkBuddy 下载链接</label>
            <Input id="workbuddy-download-url" className="form-input" type="url" value={workbuddyDownloadUrl} onChange={(event) => setWorkbuddyDownloadUrl(event.target.value)} maxLength={2048} required placeholder="https://www.workbuddy.cn/..." />
            <p className="mt-2 text-xs leading-5 text-muted-foreground">已带入通用默认值，可仅为当前班次修改。</p>
          </div>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter><Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>取消</Button><Button type="submit" disabled={pending || (!trainingCase && !selectedTemplates.length)}>{pending ? "正在保存…" : trainingCase ? "保存班级配置" : `添加 ${selectedTemplates.length} 个案例`}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
