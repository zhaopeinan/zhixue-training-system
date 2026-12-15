import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Clapperboard,
  Clipboard,
  Download,
  FileCheck2,
  Image as ImageIcon,
  ListChecks,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ImagePreviewDialog } from "@/components/ImagePreviewDialog";

type GuideImage = { src: string; alt: string; caption: string };
type GuideStep = {
  title: string;
  subtitle: string;
  instructions: string[];
  completion: string;
  images: GuideImage[];
};

const installPrompt = "帮我安装这个技能: https://github.com/Vincentwei1021/video-shotcraft";
const videoPrompt = "根据我上传的参考文档，设计并制作一个关于铁路非列车占用红光带故障标准化应急处理程序的专业教学视频。视频内容应严格遵循文档中的标准化流程，包含故障识别、应急响应启动、现场处置步骤、安全注意事项、故障排除方法及恢复确认等关键环节。视频需采用清晰的视觉呈现方式，包括但不限于动画演示、实景操作、流程图解和关键步骤文字提示，确保观看者能够直观理解并掌握整个应急处理流程。语言表达需专业、准确，符合铁路行业规范，同时配备中文字幕以增强信息传达效果。最终交付的视频文件应确保画面稳定、声音清晰。";

const steps: GuideStep[] = [
  {
    title: "安装视频制作技能",
    subtitle: "在案例一的 WorkBuddy 工作空间中安装 video-shotcraft，让当前任务具备讲解动画视频制作能力。",
    instructions: [
      "回到保存案例一调研报告的 WorkBuddy 工作空间。",
      "复制下方技能安装提示词，粘贴到输入框并发送。",
      "等待技能下载与安装完成。出现文件或命令权限提示时，确认来源为手册给出的 GitHub 地址后再允许。",
      "检查回复中的安装路径和技能识别结果，确认当前会话已识别 video-shotcraft。",
    ],
    completion: "WorkBuddy 已安装并识别 video-shotcraft 技能。",
    images: [
      { src: "/images/video-guide/01-install-skill.png", alt: "输入 video-shotcraft 技能安装提示词", caption: "1. 输入手册提供的技能安装提示词并发送。" },
      { src: "/images/video-guide/02-skill-installed.png", alt: "video-shotcraft 技能安装与识别结果", caption: "2. 确认安装路径、完整性和当前会话识别结果。" },
    ],
  },
  {
    title: "调用技能并添加报告",
    subtitle: "选中 video-shotcraft 技能，以案例一的调研报告为参考，输入完整视频制作要求。",
    instructions: [
      "点击输入框左下角【+】→【技能】，搜索并选择 video-shotcraft。也可以直接输入“用 video-shotcraft 帮我制作教学视频”。",
      "通过【添加文件】或【引用对话中的文件】添加案例一的调研报告，不要混入无关旧材料。",
      "展开并复制下方“视频制作完整提示词”，粘贴到输入框。",
      "发送前检查两项：video-shotcraft 技能已加载、参考报告已上传成功。",
    ],
    completion: "技能与参考报告均已挂载，完整视频制作提示词已发送。",
    images: [
      { src: "/images/video-guide/03-select-skill.png", alt: "在技能菜单中选择 video-shotcraft", caption: "1. 在【技能】中搜索并选择 video-shotcraft。" },
      { src: "/images/video-guide/04-video-prompt.png", alt: "技能和调研报告已挂载并输入视频制作提示词", caption: "2. 确认技能和参考文件均显示在输入框上方。" },
    ],
  },
  {
    title: "确认制作选项",
    subtitle: "根据教学需要回答技能提出的问题，确认创作方式、时长、信息密度和旁白。",
    instructions: [
      "阅读技能给出的检查结论，选择适合课程的制作模式。手册示例选择【自主自由创作】，也可按需共同创作。",
      "选择视频时长与信息密度。手册示例为约 6–8 分钟，内容较多时不要为了缩短时长删除关键处置步骤。",
      "选择是否添加中文旁白。手册示例选择中文旁白，并保留中文字幕。",
      "旁白配音可能需要另行配置 TTS 接口，这是可选的高阶操作；未配置时可先使用字幕与音效完成视频。",
      "等待制作完成，期间不要重复发送相同任务；出现报错时根据提示检查素材和依赖。",
    ],
    completion: "制作选项已确认，WorkBuddy 已生成可下载的讲解动画视频。",
    images: [
      { src: "/images/video-guide/05-preferences.png", alt: "选择视频制作模式", caption: "1. 阅读检查结论并选择制作模式。" },
      { src: "/images/video-guide/06-scene-settings.png", alt: "选择视频时长与信息密度", caption: "2. 根据课程内容选择时长与信息密度。" },
      { src: "/images/video-guide/07-video-running.png", alt: "选择是否添加中文旁白", caption: "3. 按需选择中文旁白，或先使用字幕与音效。" },
    ],
  },
  {
    title: "检查并回传视频",
    subtitle: "完整播放并检查最终视频，再将 .mp4 文件带回培训系统提交。",
    instructions: [
      "在 WorkBuddy 成果列表或输出目录中找到最终 .mp4 文件。",
      "完整播放视频，检查应急流程、故障识别、处置步骤、安全事项和恢复确认是否准确完整。",
      "检查画面是否稳定清晰、声音是否清楚、中文字幕是否完整且与讲解同步。",
      "需要修改时回到 WorkBuddy 说明具体时间点与问题，导出最终版本后，回到本页上传并正式提交。",
    ],
    completion: "最终视频已上传并正式提交，页面显示“已正式提交”。",
    images: [],
  },
];

const acceptanceItems = ["严格遵循调研报告的应急流程", "关键环节完整且专业表述准确", "画面稳定，文字与流程图清晰", "声音清晰，无明显杂音或中断", "中文字幕完整并与内容同步", "视频可以完整播放", "文件格式为 .mp4", "文件大小不超过 100MB"];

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

export function VideoGuide({ hasResultFile, submitted, workbuddyDownloadUrl, onOpenUpload }: {
  hasResultFile: boolean;
  submitted: boolean;
  workbuddyDownloadUrl: string;
  onOpenUpload: () => void;
}) {
  const [open, setOpen] = useState(true);
  const [activeStep, setActiveStep] = useState(hasResultFile ? 3 : 0);
  const [promptOpen, setPromptOpen] = useState<"install" | "video" | null>(null);
  const [zoomedImage, setZoomedImage] = useState<GuideImage | null>(null);
  const completed = [false, hasResultFile, hasResultFile, submitted];
  const step = steps[activeStep];
  const prompt = activeStep === 0 ? installPrompt : videoPrompt;

  return (
    <section className="overflow-hidden rounded-xl border bg-card" aria-labelledby="video-guide-heading">
      <div className="flex flex-col gap-4 bg-[#f4f7fb] p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Clapperboard className="size-5" /></span>
          <div>
            <div className="flex flex-wrap items-center gap-2"><h2 id="video-guide-heading" className="text-lg font-bold">WorkBuddy 讲解动画视频图文指导</h2><Badge variant="secondary">最终回传一份视频成果</Badge></div>
            <p className="mt-1 max-w-3xl text-xs leading-5 text-muted-foreground">根据案例一的调研报告，在 WorkBuddy 中制作 .mp4 视频，再回到本页上传并正式提交。</p>
          </div>
        </div>
        <Button type="button" variant="outline" className="shrink-0 bg-white" aria-expanded={open} aria-controls="video-guide-content" onClick={() => setOpen((value) => !value)}>{open ? "收起图文指导" : "打开图文指导"}<ChevronDown className={`transition-transform ${open ? "rotate-180" : ""}`} /></Button>
      </div>

      {open && <div id="video-guide-content">
        <ol className="grid border-b sm:grid-cols-2 lg:grid-cols-4" aria-label="WorkBuddy 视频制作指导步骤">
          {steps.map((item, index) => {
            const selected = activeStep === index;
            return <li key={item.title} className="border-b last:border-b-0 sm:border-r lg:border-b-0 lg:last:border-r-0"><button type="button" aria-current={selected ? "step" : undefined} onClick={() => setActiveStep(index)} className={`flex min-h-20 w-full items-center gap-3 p-4 text-left transition-colors ${selected ? "bg-secondary/60" : "hover:bg-secondary/25"}`}>
              <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${completed[index] ? "bg-primary text-primary-foreground" : selected ? "border border-primary text-primary" : "bg-muted text-muted-foreground"}`}>{completed[index] ? <Check className="size-4" /> : index + 1}</span>
              <span className="min-w-0"><span className="block text-sm font-semibold">{item.title}</span><span className="mt-0.5 block text-xs text-muted-foreground">{completed[index] ? "已完成，可回看" : selected ? "正在阅读" : "点击学习"}</span></span>
            </button></li>;
          })}
        </ol>

        <div className="grid gap-7 p-5 sm:p-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-8">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">STEP {String(activeStep + 1).padStart(2, "0")} / 04</p>
            <h3 className="mt-2 text-xl font-bold leading-8">{step.title}</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">{step.subtitle}</p>
            <ol className="mt-5 space-y-3">{step.instructions.map((instruction, index) => <li key={instruction} className="flex gap-3 text-sm leading-6"><span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold text-primary">{index + 1}</span><span>{instruction}</span></li>)}</ol>
            <div className="mt-5 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs leading-5 text-emerald-950"><CheckCircle2 className="mt-0.5 size-4 shrink-0" /><p><strong>完成标志：</strong>{step.completion}</p></div>

            {(activeStep === 0 || activeStep === 1) && <div className="mt-5 rounded-lg border bg-secondary/25">
              <button type="button" className="flex min-h-12 w-full items-center justify-between gap-3 px-4 text-left text-sm font-semibold" aria-expanded={promptOpen === (activeStep === 0 ? "install" : "video")} onClick={() => setPromptOpen((current) => current === (activeStep === 0 ? "install" : "video") ? null : activeStep === 0 ? "install" : "video")}>
                <span className="flex items-center gap-2"><Clipboard className="size-4 text-primary" />{activeStep === 0 ? "查看技能安装提示词" : "查看视频制作完整提示词"}</span><ChevronDown className={promptOpen ? "rotate-180" : ""} />
              </button>
              {promptOpen === (activeStep === 0 ? "install" : "video") && <div className="border-t p-4"><p className="max-h-72 overflow-y-auto whitespace-pre-wrap break-all text-xs leading-6 text-muted-foreground">{prompt}</p><Button type="button" variant="outline" size="sm" className="mt-4" onClick={() => { void copyText(prompt).then(() => toast.success("提示词已复制")); }}><Clipboard />复制提示词</Button></div>}
            </div>}

            <div className="mt-6 flex flex-col gap-3 border-t pt-5 sm:flex-row sm:items-center">
              {activeStep < 3 ? <Button type="button" asChild><a href={workbuddyDownloadUrl} target="_blank" rel="noopener noreferrer">下载 WorkBuddy<Download /></a></Button> : <Button type="button" onClick={onOpenUpload}><Upload />去上传视频成果</Button>}
              <p className="text-xs leading-5 text-muted-foreground">{activeStep < 3 ? "在新标签页打开下载页面，完成后回到本页继续。" : "仅接收 .mp4 文件，最大 100MB。"}</p>
            </div>
          </div>

          {step.images.length ? <div className={`min-w-0 grid gap-4 ${step.images.length > 1 ? "sm:grid-cols-2" : ""}`}>{step.images.map((image) => <figure key={`${activeStep}-${image.src}`} className="min-w-0 self-start overflow-hidden rounded-lg border bg-white">
            <button type="button" className="group relative block w-full cursor-zoom-in bg-muted/20" onClick={() => setZoomedImage(image)} aria-label={`放大查看：${image.alt}`}><img src={image.src} alt={image.alt} loading="lazy" className="h-auto w-full object-contain transition-opacity group-hover:opacity-90" /><span className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-md border bg-white/95 text-primary shadow-sm"><ImageIcon className="size-4" /></span></button>
            <figcaption className="border-t px-3 py-3 text-xs leading-5 text-muted-foreground">{image.caption}<span className="mt-1 block text-primary">点击图片可放大</span></figcaption>
          </figure>)}</div> : <div className="rounded-lg border bg-secondary/20 p-5"><h4 className="flex items-center gap-2 text-sm font-bold"><ListChecks className="size-5 text-primary" />视频验收清单</h4><ul className="mt-4 grid gap-3 sm:grid-cols-2">{acceptanceItems.map((item) => <li key={item} className="flex items-start gap-2 rounded-md bg-card p-3 text-xs leading-5"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-700" />{item}</li>)}</ul></div>}
        </div>

        <div className="flex items-center justify-between gap-3 border-t bg-secondary/20 px-5 py-4 sm:px-6">
          <Button type="button" variant="ghost" disabled={activeStep === 0} onClick={() => setActiveStep((value) => Math.max(0, value - 1))}><ArrowLeft />上一步</Button>
          <span className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex"><ListChecks className="size-4" />第 {activeStep + 1} 步，共 4 步</span>
          {activeStep < steps.length - 1 ? <Button type="button" variant="outline" onClick={() => setActiveStep((value) => Math.min(steps.length - 1, value + 1))}>下一步<ArrowRight /></Button> : <Button type="button" variant="outline" onClick={onOpenUpload}><FileCheck2 />进入上传区</Button>}
        </div>
      </div>}

      <ImagePreviewDialog image={zoomedImage} onClose={() => setZoomedImage(null)} />
    </section>
  );
}
