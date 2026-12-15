import { useState } from "react";
import { ArrowLeft, ArrowRight, BookOpenCheck, Check, CheckCircle2, ChevronDown, Clipboard, Download, FileCheck2, Image as ImageIcon, ListChecks, PackageOpen, Upload } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ImagePreviewDialog } from "@/components/ImagePreviewDialog";
import type { WorkbuddyArtifactCaseType } from "@contracts/workbuddyArtifacts";
import { workbuddyGuides } from "./config";

type ZoomedImage = { src: string; alt: string; caption: string };

async function copyText(value: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }
  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  textarea.remove();
}

export function WorkbuddyArtifactGuide({ caseType, hasResultFile, submitted, workbuddyDownloadUrl, onOpenUpload }: {
  caseType: WorkbuddyArtifactCaseType;
  hasResultFile: boolean;
  submitted: boolean;
  workbuddyDownloadUrl: string;
  onOpenUpload: () => void;
}) {
  const config = workbuddyGuides[caseType];
  const [open, setOpen] = useState(true);
  const [activeStep, setActiveStep] = useState(hasResultFile ? config.steps.length - 1 : 0);
  const [promptOpen, setPromptOpen] = useState(false);
  const [zoomedImage, setZoomedImage] = useState<ZoomedImage | null>(null);
  const step = config.steps[activeStep];
  const finalStep = activeStep === config.steps.length - 1;

  function selectStep(index: number) {
    setActiveStep(index);
    setPromptOpen(false);
  }

  return (
    <section className="overflow-hidden rounded-xl border bg-card" aria-labelledby="workbuddy-guide-heading">
      <div className="flex flex-col gap-4 bg-[#f4f7fb] p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground"><BookOpenCheck className="size-5" /></span>
          <div><div className="flex flex-wrap items-center gap-2"><h2 id="workbuddy-guide-heading" className="text-lg font-bold">{config.title}</h2><Badge variant="secondary">{config.badge}</Badge></div><p className="mt-1 max-w-3xl text-xs leading-5 text-muted-foreground">{config.description}</p></div>
        </div>
        <Button type="button" variant="outline" className="shrink-0 bg-white" aria-expanded={open} aria-controls="workbuddy-guide-content" onClick={() => setOpen((value) => !value)}>{open ? "收起图文指导" : "打开图文指导"}<ChevronDown className={`transition-transform ${open ? "rotate-180" : ""}`} /></Button>
      </div>

      {open && <div id="workbuddy-guide-content">
        <ol className="grid border-b sm:grid-cols-2 lg:grid-cols-4" aria-label={`${config.shortTitle}指导步骤`}>
          {config.steps.map((item, index) => {
            const selected = activeStep === index;
            const completed = index === config.steps.length - 1 ? submitted : index === config.steps.length - 2 && hasResultFile;
            return <li key={item.title} className="border-b sm:border-r lg:last:border-r-0"><button type="button" aria-current={selected ? "step" : undefined} onClick={() => selectStep(index)} className={`flex min-h-20 w-full items-center gap-3 p-4 text-left transition-colors ${selected ? "bg-secondary/60" : "hover:bg-secondary/25"}`}>
              <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${completed ? "bg-primary text-primary-foreground" : selected ? "border border-primary text-primary" : "bg-muted text-muted-foreground"}`}>{completed ? <Check className="size-4" /> : index + 1}</span>
              <span className="min-w-0"><span className="block text-sm font-semibold">{item.title}</span><span className="mt-0.5 block text-xs text-muted-foreground">{completed ? "已完成，可回看" : selected ? "正在阅读" : "点击学习"}</span></span>
            </button></li>;
          })}
        </ol>

        <div className="grid gap-7 p-5 sm:p-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-8">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">STEP {String(activeStep + 1).padStart(2, "0")} / {String(config.steps.length).padStart(2, "0")}</p>
            <h3 className="mt-2 text-xl font-bold leading-8">{step.title}</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.subtitle}</p>
            <ol className="mt-5 space-y-3">{step.instructions.map((instruction, index) => <li key={instruction} className="flex gap-3 text-sm leading-6"><span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold text-primary">{index + 1}</span><span>{instruction}</span></li>)}</ol>
            <div className="mt-5 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs leading-5 text-emerald-950"><CheckCircle2 className="mt-0.5 size-4 shrink-0" /><p><strong>完成标志：</strong>{step.completion}</p></div>

            {activeStep === 0 && config.material && <div className="mt-5 flex flex-col gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4 sm:flex-row sm:items-center"><PackageOpen className="size-6 shrink-0 text-blue-900" /><div className="min-w-0 flex-1"><p className="text-sm font-bold text-blue-950">练习素材包</p><p className="mt-1 text-xs leading-5 text-blue-900">{config.material.note}</p></div><Button asChild variant="outline" className="shrink-0 bg-white"><a href={config.material.href} download><Download />{config.material.label}</a></Button></div>}

            {step.prompt && <div className="mt-5 rounded-lg border bg-secondary/25"><button type="button" className="flex min-h-12 w-full items-center justify-between gap-3 px-4 text-left text-sm font-semibold" aria-expanded={promptOpen} onClick={() => setPromptOpen((value) => !value)}><span className="flex items-center gap-2"><Clipboard className="size-4 text-primary" />查看{step.promptLabel ?? "核心提示词"}</span><ChevronDown className={promptOpen ? "rotate-180" : ""} /></button>{promptOpen && <div className="border-t p-4"><p className="max-h-80 overflow-y-auto whitespace-pre-wrap break-words text-xs leading-6 text-muted-foreground">{step.prompt}</p><Button type="button" variant="outline" size="sm" className="mt-4" onClick={() => { void copyText(step.prompt!).then(() => toast.success("提示词已复制")); }}><Clipboard />复制完整提示词</Button></div>}</div>}

            <div className="mt-6 flex flex-col gap-3 border-t pt-5 sm:flex-row sm:items-center">{!finalStep ? <Button type="button" asChild><a href={workbuddyDownloadUrl} target="_blank" rel="noopener noreferrer">下载 WorkBuddy<Download /></a></Button> : <Button type="button" onClick={onOpenUpload}><Upload />去上传{config.resultNoun}</Button>}<p className="text-xs leading-5 text-muted-foreground">{!finalStep ? "在新标签页打开下载页面，完成后回到本页继续。" : config.resultDescription}</p></div>
          </div>

          <div className={`min-w-0 grid gap-4 ${(step.images?.length ?? 0) > 1 ? "sm:grid-cols-2" : ""}`}>{step.images?.map((src, index) => {
            const image = { src, alt: `${config.shortTitle}：${step.title}示意图 ${index + 1}`, caption: `${step.title}：手册操作示意图 ${index + 1}` };
            return <figure key={`${activeStep}-${src}`} className="min-w-0 self-start overflow-hidden rounded-lg border bg-white"><button type="button" className="group relative block w-full cursor-zoom-in bg-muted/20" onClick={() => setZoomedImage(image)} aria-label={`放大查看：${image.alt}`}><img src={src} alt={image.alt} loading="lazy" className="h-auto w-full object-contain transition-opacity group-hover:opacity-90" /><span className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-md border bg-white/95 text-primary shadow-sm"><ImageIcon className="size-4" /></span></button><figcaption className="border-t px-3 py-3 text-xs leading-5 text-muted-foreground">{image.caption}<span className="mt-1 block text-primary">点击图片可放大</span></figcaption></figure>;
          })}</div>
        </div>

        {finalStep && <div className="mx-5 mb-6 rounded-lg border bg-secondary/20 p-5 sm:mx-6"><h4 className="flex items-center gap-2 text-sm font-bold"><ListChecks className="size-5 text-primary" />成果验收清单</h4><ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{config.acceptanceItems.map((item) => <li key={item} className="flex items-start gap-2 rounded-md bg-card p-3 text-xs leading-5"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-700" />{item}</li>)}</ul></div>}

        <div className="flex items-center justify-between gap-3 border-t bg-secondary/20 px-5 py-4 sm:px-6"><Button type="button" variant="ghost" disabled={activeStep === 0} onClick={() => selectStep(Math.max(0, activeStep - 1))}><ArrowLeft />上一步</Button><span className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex"><ListChecks className="size-4" />第 {activeStep + 1} 步，共 {config.steps.length} 步</span>{!finalStep ? <Button type="button" variant="outline" onClick={() => selectStep(Math.min(config.steps.length - 1, activeStep + 1))}>下一步<ArrowRight /></Button> : <Button type="button" variant="outline" onClick={onOpenUpload}><FileCheck2 />进入上传区</Button>}</div>
      </div>}

      <ImagePreviewDialog image={zoomedImage} onClose={() => setZoomedImage(null)} />
    </section>
  );
}
