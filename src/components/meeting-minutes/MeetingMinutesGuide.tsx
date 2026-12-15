import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  AudioLines,
  Check,
  CheckCircle2,
  ChevronDown,
  Clipboard,
  Download,
  FileCheck2,
  Image as ImageIcon,
  ListChecks,
  PackageOpen,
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

const transcriptionPrompt = "请根据当前目录里的会议录音，生成一份Word文字稿并保存到当前目录。";
const minutesPrompt = "请根据当前目录里的会议Word文字稿，整理一份会议纪要：议题、各方主要观点、结论或共识、待办（责任人、时间能写则写）。只依据原文，不明确的标“待确认”，不要编造。纪要保存到当前目录。";

const steps: GuideStep[] = [
  {
    title: "准备录音与独立任务",
    subtitle: "先归拢录音和会议背景，确保 WorkBuddy 只读取这一场会议的材料。",
    instructions: [
      "下载并解压本页练习素材包，确认“会议录音.mp3”能正常播放；也可以使用已获准处理的其他会议录音。",
      "新建一个独立文件夹，只放入这一场会议的录音，不要混入其他会议、旧纪要或参考成品。",
      "打开 WorkBuddy，新建任务“会议录音整理纪要”，将工作目录指向刚才的文件夹。",
      "记下会议名称、参会角色和大致议题，便于后续核对人名、简称和讨论范围。",
    ],
    completion: "WorkBuddy 已打开独立任务，当前目录中只有本场会议录音。",
    images: [
      { src: "/images/meeting-minutes-guide/01-transcription-prompt.png", alt: "WorkBuddy 会议录音整理任务", caption: "建立独立任务并确认工作目录，后续文字稿和纪要都保存在这里。" },
    ],
  },
  {
    title: "第一棒：生成文字稿",
    subtitle: "只要求忠实听写，先完整覆盖整场讨论，不在这一步整理结论。",
    instructions: [
      "展开并复制下方“提示词①”，粘贴到当前任务输入框后发送。",
      "等待 WorkBuddy 完成转写，确认它在当前目录生成了可打开的 .docx 文字稿。",
      "打开文字稿，分别抽看开头、中段和结尾，确认内容可读、话题连贯并覆盖整场讨论。",
      "如有明显缺段，回到本步重新转写，不要手工补写原文。",
    ],
    completion: "当前目录中已有完整可读的 Word 文字稿，文件名通常为“会议录音-转写稿.docx”。",
    images: [
      { src: "/images/meeting-minutes-guide/01-transcription-prompt.png", alt: "输入生成 Word 文字稿的提示词", caption: "1. 发送提示词①，只进行录音转写。" },
      { src: "/images/meeting-minutes-guide/02-transcript-file.png", alt: "当前目录已生成 Word 文字稿", caption: "2. 确认录音与生成的 Word 文字稿位于同一目录。" },
    ],
  },
  {
    title: "第二棒：整理纪要",
    subtitle: "留在同一任务，只依据刚生成的文字稿整理结构，不让 AI 补充原文没有的决定。",
    instructions: [
      "不要另开任务，也不要直接让 AI 重新总结录音；继续依据当前目录中的 Word 文字稿操作。",
      "展开并复制下方“提示词②”，粘贴到同一对话中发送。",
      "等待生成会议纪要，确认议题、各方主要观点、结论或共识、待办均已分块呈现。",
      "责任人和时间能写则写，原文没有明确的信息必须标为“待确认”。",
    ],
    completion: "当前目录中已有结构化 Word 会议纪要，且内容只来自文字稿。",
    images: [
      { src: "/images/meeting-minutes-guide/03-structured-minutes.png", alt: "WorkBuddy 根据文字稿生成结构化会议纪要", caption: "在同一任务中完成第二棒，生成带议题、观点、结论与待办的 Word 纪要。" },
    ],
  },
  {
    title: "通读核对并定稿",
    subtitle: "一手对照文字稿，一手检查纪要，尤其核对关键结论、数字和待办归属。",
    instructions: [
      "确认文字稿与纪要两份文件都存在且能打开，再通读纪要全文。",
      "逐条抽查结论和数字，确保能在文字稿中找到原话；没有出处的内容让 WorkBuddy 修正后重新生成。",
      "检查每项待办的事项、责任人和时间，原文不清楚的保留“待确认”，不要替发言人作决定。",
      "实际工作场景中，主持人确认关键结论并补齐待确认项后再定稿和外发。",
    ],
    completion: "纪要结构完整、结论有原文依据、待办归属清楚，不确定项已明确标注。",
    images: [
      { src: "/images/meeting-minutes-guide/03-structured-minutes.png", alt: "打开并核对生成的结构化会议纪要", caption: "打开 Word 成果，对照文字稿逐项检查，再进入回传步骤。" },
    ],
  },
  {
    title: "回传 Word 纪要",
    subtitle: "将最终结构化会议纪要带回培训系统，上传复核后正式提交。",
    instructions: [
      "在 WorkBuddy 当前目录找到最终 .docx 会议纪要，不要误传录音或文字稿。",
      "回到本页下方上传最终纪要，建议文件名包含会议名称和“会议纪要”。",
      "点击“下载复核”，确认系统保存的是最终版本且文件能够打开。",
      "确认无误后点击正式提交；提交后文件将锁定，不能再替换。",
    ],
    completion: "最终 Word 会议纪要已上传并正式提交，页面显示“已正式提交”。",
    images: [],
  },
];

const acceptanceItems = ["Word 文字稿覆盖整场讨论", "纪要有议题、观点、结论和待办分块", "结论与数字均能在原文中找到依据", "待办责任人和时间没有张冠李戴", "不明确的信息已标注“待确认”", "最终提交的是结构化会议纪要", "文件格式为 .docx 且可正常打开", "文件大小不超过 20MB"];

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

export function MeetingMinutesGuide({ hasResultFile, submitted, workbuddyDownloadUrl, onOpenUpload }: {
  hasResultFile: boolean;
  submitted: boolean;
  workbuddyDownloadUrl: string;
  onOpenUpload: () => void;
}) {
  const [open, setOpen] = useState(true);
  const [activeStep, setActiveStep] = useState(hasResultFile ? 4 : 0);
  const [promptOpen, setPromptOpen] = useState(false);
  const [zoomedImage, setZoomedImage] = useState<GuideImage | null>(null);
  const completed = [false, false, false, hasResultFile, submitted];
  const step = steps[activeStep];
  const prompt = activeStep === 1 ? transcriptionPrompt : minutesPrompt;

  return (
    <section className="overflow-hidden rounded-xl border bg-card" aria-labelledby="meeting-minutes-guide-heading">
      <div className="flex flex-col gap-4 bg-[#f4f7fb] p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground"><AudioLines className="size-5" /></span>
          <div>
            <div className="flex flex-wrap items-center gap-2"><h2 id="meeting-minutes-guide-heading" className="text-lg font-bold">WorkBuddy 会议纪要图文指导</h2><Badge variant="secondary">最终回传一份 Word 纪要</Badge></div>
            <p className="mt-1 max-w-3xl text-xs leading-5 text-muted-foreground">先把声音完整变成文字，再只依据文字稿整理结构，最后回到本页上传并正式提交。</p>
          </div>
        </div>
        <Button type="button" variant="outline" className="shrink-0 bg-white" aria-expanded={open} aria-controls="meeting-minutes-guide-content" onClick={() => setOpen((value) => !value)}>{open ? "收起图文指导" : "打开图文指导"}<ChevronDown className={`transition-transform ${open ? "rotate-180" : ""}`} /></Button>
      </div>

      {open && <div id="meeting-minutes-guide-content">
        <ol className="grid border-b sm:grid-cols-2 lg:grid-cols-5" aria-label="WorkBuddy 会议纪要指导步骤">
          {steps.map((item, index) => {
            const selected = activeStep === index;
            return <li key={item.title} className="border-b last:border-b-0 sm:border-r lg:border-b-0 lg:last:border-r-0"><button type="button" aria-current={selected ? "step" : undefined} onClick={() => { setActiveStep(index); setPromptOpen(false); }} className={`flex min-h-20 w-full items-center gap-3 p-4 text-left transition-colors ${selected ? "bg-secondary/60" : "hover:bg-secondary/25"}`}>
              <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${completed[index] ? "bg-primary text-primary-foreground" : selected ? "border border-primary text-primary" : "bg-muted text-muted-foreground"}`}>{completed[index] ? <Check className="size-4" /> : index + 1}</span>
              <span className="min-w-0"><span className="block text-sm font-semibold">{item.title}</span><span className="mt-0.5 block text-xs text-muted-foreground">{completed[index] ? "已完成，可回看" : selected ? "正在阅读" : "点击学习"}</span></span>
            </button></li>;
          })}
        </ol>

        <div className="grid gap-7 p-5 sm:p-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-8">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">STEP {String(activeStep + 1).padStart(2, "0")} / 05</p>
            <h3 className="mt-2 text-xl font-bold leading-8">{step.title}</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.subtitle}</p>
            <ol className="mt-5 space-y-3">{step.instructions.map((instruction, index) => <li key={instruction} className="flex gap-3 text-sm leading-6"><span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold text-primary">{index + 1}</span><span>{instruction}</span></li>)}</ol>
            <div className="mt-5 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs leading-5 text-emerald-950"><CheckCircle2 className="mt-0.5 size-4 shrink-0" /><p><strong>完成标志：</strong>{step.completion}</p></div>

            {activeStep === 0 && <div className="mt-5 flex flex-col gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4 sm:flex-row sm:items-center">
              <PackageOpen className="size-6 shrink-0 text-blue-900" /><div className="min-w-0 flex-1"><p className="text-sm font-bold text-blue-950">练习素材包</p><p className="mt-1 text-xs leading-5 text-blue-900">包含原始 MP3 会议录音与练习说明，ZIP 约 35MB。</p></div><Button asChild variant="outline" className="shrink-0 bg-white"><a href="/downloads/meeting-minutes-practice.zip" download><Download />下载素材</a></Button>
            </div>}

            {(activeStep === 1 || activeStep === 2) && <div className="mt-5 rounded-lg border bg-secondary/25">
              <button type="button" className="flex min-h-12 w-full items-center justify-between gap-3 px-4 text-left text-sm font-semibold" aria-expanded={promptOpen} onClick={() => setPromptOpen((value) => !value)}><span className="flex items-center gap-2"><Clipboard className="size-4 text-primary" />查看提示词{activeStep === 1 ? "①：录音转文字稿" : "②：整理结构化纪要"}</span><ChevronDown className={promptOpen ? "rotate-180" : ""} /></button>
              {promptOpen && <div className="border-t p-4"><p className="whitespace-pre-wrap text-xs leading-6 text-muted-foreground">{prompt}</p><Button type="button" variant="outline" size="sm" className="mt-4" onClick={() => { void copyText(prompt).then(() => toast.success("提示词已复制")); }}><Clipboard />复制提示词</Button></div>}
            </div>}

            <div className="mt-6 flex flex-col gap-3 border-t pt-5 sm:flex-row sm:items-center">
              {activeStep < 4 ? <Button type="button" asChild><a href={workbuddyDownloadUrl} target="_blank" rel="noopener noreferrer">下载 WorkBuddy<Download /></a></Button> : <Button type="button" onClick={onOpenUpload}><Upload />去上传 Word 纪要</Button>}
              <p className="text-xs leading-5 text-muted-foreground">{activeStep < 4 ? "在新标签页打开下载页面，完成后回到本页继续。" : "仅接收 .docx 文件，最大 20MB。"}</p>
            </div>
          </div>

          {step.images.length ? <div className={`min-w-0 grid gap-4 ${step.images.length > 1 ? "sm:grid-cols-2" : ""}`}>{step.images.map((image, index) => <figure key={`${activeStep}-${image.src}-${index}`} className="min-w-0 self-start overflow-hidden rounded-lg border bg-white">
            <button type="button" className="group relative block w-full cursor-zoom-in bg-muted/20" onClick={() => setZoomedImage(image)} aria-label={`放大查看：${image.alt}`}><img src={image.src} alt={image.alt} loading="lazy" className="h-auto w-full object-contain transition-opacity group-hover:opacity-90" /><span className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-md border bg-white/95 text-primary shadow-sm"><ImageIcon className="size-4" /></span></button>
            <figcaption className="border-t px-3 py-3 text-xs leading-5 text-muted-foreground">{image.caption}<span className="mt-1 block text-primary">点击图片可放大</span></figcaption>
          </figure>)}</div> : <div className="rounded-lg border bg-secondary/20 p-5"><h4 className="flex items-center gap-2 text-sm font-bold"><ListChecks className="size-5 text-primary" />会议纪要验收清单</h4><ul className="mt-4 grid gap-3 sm:grid-cols-2">{acceptanceItems.map((item) => <li key={item} className="flex items-start gap-2 rounded-md bg-card p-3 text-xs leading-5"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-700" />{item}</li>)}</ul></div>}
        </div>

        <div className="flex items-center justify-between gap-3 border-t bg-secondary/20 px-5 py-4 sm:px-6">
          <Button type="button" variant="ghost" disabled={activeStep === 0} onClick={() => { setActiveStep((value) => Math.max(0, value - 1)); setPromptOpen(false); }}><ArrowLeft />上一步</Button>
          <span className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex"><ListChecks className="size-4" />第 {activeStep + 1} 步，共 5 步</span>
          {activeStep < steps.length - 1 ? <Button type="button" variant="outline" onClick={() => { setActiveStep((value) => Math.min(steps.length - 1, value + 1)); setPromptOpen(false); }}>下一步<ArrowRight /></Button> : <Button type="button" variant="outline" onClick={onOpenUpload}><FileCheck2 />进入上传区</Button>}
        </div>
      </div>}

      <ImagePreviewDialog image={zoomedImage} onClose={() => setZoomedImage(null)} />
    </section>
  );
}
