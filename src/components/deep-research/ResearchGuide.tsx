import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  Clipboard,
  FileCheck2,
  Download,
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

const manualPrompt = "你现在是一位拥有20年经验的铁路调度指挥与应急处置专家。请帮我梳理‘铁路非列车占用红光带故障’的标准化应急处理程序（SOP）。要求：严格按照‘故障发现与扣车、信息上报与登记、设备检查与确认、行车组织与放行’的时间轴逻辑进行分步说明。必须区分‘站内（如道岔区段、股道）’和‘区间’两种不同场景的差异化处置措施。列出各环节涉及的关键岗位（如车站值班员、列车调度员、工务/电务人员等）及其具体职责。语言需符合《铁路技术管理规程》等专业规范，条理清晰，适合作为一线人员的操作指导。要求搜索相关的图片，报告需要图文并茂。完成后交付.docx文件";

const steps: GuideStep[] = [
  {
    title: "新建工作空间",
    subtitle: "在 WorkBuddy 中新建独立任务，避免与其他对话或旧报告混在一起。",
    instructions: [
      "下载并安装 WorkBuddy 后打开软件，点击左上角【新建任务】，选择【新建工作空间】。",
      "输入便于识别的名称，例如“铁路红光带故障处置调研”，确认左下角工作空间名称正确。",
      "点击右下角模型，选择账号中适合深度研究的模型。手册示例为 Hy4，实际以你的可用模型为准。",
    ],
    completion: "WorkBuddy 中已建立独立工作空间，名称和模型均已确认。",
    images: [
      { src: "/images/research-guide/01-new-task.png", alt: "WorkBuddy 左上角的新建任务按钮", caption: "1. 点击左上角【新建任务】。" },
      { src: "/images/research-guide/02-workspace-name.png", alt: "WorkBuddy 的新建工作空间菜单", caption: "2. 选择【新建工作空间】并输入任务名称。" },
      { src: "/images/research-guide/03-workspace-ready.png", alt: "WorkBuddy 左下角显示已创建的工作空间", caption: "3. 确认左下角工作空间名称正确。" },
      { src: "/images/research-guide/04-model.png", alt: "WorkBuddy 的模型选择菜单", caption: "4. 选择适合深度研究的模型。" },
    ],
  },
  {
    title: "选择深度研究",
    subtitle: "进入深度研究模式，把研究对象、分析维度、岗位职责和交付格式写清楚。",
    instructions: [
      "在聊天框顶部功能栏找到【深度研究】，未显示时先点击右侧箭头滑动查找。",
      "输入完整提示词。可以参考下方铁路案例，也可以换成自己需要调研的主题。",
      "提示词应明确研究问题、场景差异、输出结构，以及最终需要 .docx 文件。",
    ],
    completion: "深度研究模式已开启，提示词包含研究范围、分析要求和 Word 交付要求。",
    images: [
      { src: "/images/research-guide/05-deep-research.png", alt: "WorkBuddy 顶部功能栏中的深度研究入口", caption: "1. 在功能栏找到并选择【深度研究】。" },
      { src: "/images/research-guide/06-prompt.png", alt: "WorkBuddy 中输入铁路故障应急处理提示词", caption: "2. 输入完整提示词，明确要求交付 .docx 文件。" },
    ],
  },
  {
    title: "观察调研过程",
    subtitle: "让 WorkBuddy 完成资料收集与分析，同时检查它有没有覆盖你的全部问题。",
    instructions: [
      "研究运行需要一些时间，不要连续重复发送同一任务。",
      "观察检索方向是否覆盖站内与区间差异、关键岗位职责和所需规章依据。",
      "发现方向偏离时及时补充限定条件；重要结论要回到原始来源核验，不直接照搬生成内容。",
    ],
    completion: "研究已覆盖全部子问题，重要事实、规章条款和引用来源已经人工核验。",
    images: [
      { src: "/images/research-guide/07-running.png", alt: "WorkBuddy 正在分步骤收集铁路故障处置资料", caption: "观察 WorkBuddy 的运行过程与资料收集方向。" },
    ],
  },
  {
    title: "生成并检查 Word",
    subtitle: "调研完成后生成 Word 报告，先下载检查，再带回培训系统提交。",
    instructions: [
      "等待交付文档生成，在成果列表或文件目录中找到报告。",
      "打开 .docx 文件，检查标题、章节、图片、表格、引用和关键结论是否完整。",
      "确认文件可正常打开，且为 .docx 格式、大小不超过 20MB；需要修改时在 WorkBuddy 中完成。",
    ],
    completion: "已获得可正常打开的 .docx 调研报告，内容与格式检查完成。",
    images: [
      { src: "/images/research-guide/08-report-file.png", alt: "WorkBuddy 生成调研成果文件后的打开菜单", caption: "找到交付文档，打开并检查 Word 报告。" },
    ],
  },
  {
    title: "回传并正式提交",
    subtitle: "最后回到本培训系统，上传 Word 文件，下载复核后正式提交。",
    instructions: [
      "在本页下方的“上传调研报告”区域选择 WorkBuddy 生成的 .docx 文件。",
      "上传后可下载复核，确认系统收到的是最终版本；需要替换时重新上传即可。",
      "点击“正式提交调研报告”。提交后文件锁定，管理员可以查看学员提交结果。",
    ],
    completion: "Word 文件已上传并正式提交，页面显示“已正式提交”，本案例完成。",
    images: [
      { src: "/images/research-guide/08-report-file.png", alt: "WorkBuddy 生成的 Word 报告文件", caption: "把已确认的 Word 文件带回本系统上传并提交。" },
    ],
  },
];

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

export function ResearchGuide({ hasResultFile, submitted, workbuddyDownloadUrl, onOpenUpload }: {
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

  return (
    <section className="overflow-hidden rounded-xl border bg-card" aria-labelledby="research-guide-heading">
      <div className="flex flex-col gap-4 bg-[#f4f7fb] p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground"><BookOpenCheck className="size-5" /></span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="research-guide-heading" className="text-lg font-bold">WorkBuddy 深度调研图文指导</h2>
              <Badge variant="secondary">最终回传一份 Word 报告</Badge>
            </div>
            <p className="mt-1 max-w-3xl text-xs leading-5 text-muted-foreground">所有调研操作均在 WorkBuddy 中完成。按照步骤生成 .docx 文件后，回到本页上传并正式提交。</p>
          </div>
        </div>
        <Button type="button" variant="outline" className="shrink-0 bg-white" aria-expanded={open} aria-controls="research-guide-content" onClick={() => setOpen((value) => !value)}>
          {open ? "收起图文指导" : "打开图文指导"}<ChevronDown className={`transition-transform ${open ? "rotate-180" : ""}`} />
        </Button>
      </div>

      {open && <div id="research-guide-content">
        <ol className="grid border-b sm:grid-cols-2 lg:grid-cols-5" aria-label="WorkBuddy 深度调研指导步骤">
          {steps.map((item, index) => {
            const selected = activeStep === index;
            return <li key={item.title} className="border-b last:border-b-0 sm:border-r lg:border-b-0 lg:last:border-r-0">
              <button type="button" aria-current={selected ? "step" : undefined} onClick={() => setActiveStep(index)} className={`flex min-h-20 w-full items-center gap-3 p-4 text-left transition-colors ${selected ? "bg-secondary/60" : "hover:bg-secondary/25"}`}>
                <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${completed[index] ? "bg-primary text-primary-foreground" : selected ? "border border-primary text-primary" : "bg-muted text-muted-foreground"}`}>{completed[index] ? <Check className="size-4" /> : index + 1}</span>
                <span className="min-w-0"><span className="block text-sm font-semibold">{item.title}</span><span className="mt-0.5 block text-xs text-muted-foreground">{completed[index] ? "已完成，可回看" : selected ? "正在阅读" : "点击学习"}</span></span>
              </button>
            </li>;
          })}
        </ol>

        <div className="grid gap-7 p-5 sm:p-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-8">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">STEP {String(activeStep + 1).padStart(2, "0")} / 05</p>
            <h3 className="mt-2 text-xl font-bold leading-8">{step.title}</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.subtitle}</p>
            <ol className="mt-5 space-y-3">
              {step.instructions.map((instruction, index) => <li key={instruction} className="flex gap-3 text-sm leading-6">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold text-primary">{index + 1}</span><span>{instruction}</span>
              </li>)}
            </ol>
            <div className="mt-5 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs leading-5 text-emerald-950"><CheckCircle2 className="mt-0.5 size-4 shrink-0" /><p><strong>完成标志：</strong>{step.completion}</p></div>

            {activeStep === 1 && <div className="mt-5 rounded-lg border bg-secondary/25">
              <button type="button" className="flex min-h-12 w-full items-center justify-between gap-3 px-4 text-left text-sm font-semibold" aria-expanded={promptOpen} onClick={() => setPromptOpen((value) => !value)}>
                <span className="flex items-center gap-2"><Clipboard className="size-4 text-primary" />查看手册示例提示词</span><ChevronDown className={promptOpen ? "rotate-180" : ""} />
              </button>
              {promptOpen && <div className="border-t p-4">
                <p className="max-h-56 overflow-y-auto whitespace-pre-wrap text-xs leading-6 text-muted-foreground">{manualPrompt}</p>
                <Button type="button" variant="outline" size="sm" className="mt-4" onClick={() => { void copyText(manualPrompt).then(() => toast.success("示例提示词已复制")); }}><Clipboard />复制提示词</Button>
              </div>}
            </div>}

            <div className="mt-6 flex flex-col gap-3 border-t pt-5 sm:flex-row sm:items-center">
              {activeStep < 4 ? <Button type="button" asChild><a href={workbuddyDownloadUrl} target="_blank" rel="noopener noreferrer">下载 WorkBuddy<Download /></a></Button> : <Button type="button" onClick={onOpenUpload}><Upload />去上传 Word 报告</Button>}
              <p className="text-xs leading-5 text-muted-foreground">{activeStep < 4 ? "在新标签页打开下载页面，安装后回到本页继续阅读下一步。" : "仅接收 .docx 文件，最大 20MB。"}</p>
            </div>
          </div>

          <div className={`min-w-0 grid gap-4 ${step.images.length > 1 ? "sm:grid-cols-2" : ""}`}>
            {step.images.map((image) => <figure key={`${activeStep}-${image.src}`} className="min-w-0 self-start overflow-hidden rounded-lg border bg-white">
              <button type="button" className="group relative block w-full cursor-zoom-in bg-muted/20" onClick={() => setZoomedImage(image)} aria-label={`放大查看：${image.alt}`}>
                <img src={image.src} alt={image.alt} loading="lazy" className="h-auto w-full object-contain transition-opacity group-hover:opacity-90" />
                <span className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-md border bg-white/95 text-primary shadow-sm"><ImageIcon className="size-4" /></span>
              </button>
              <figcaption className="border-t px-3 py-3 text-xs leading-5 text-muted-foreground">{image.caption}<span className="mt-1 block text-primary">点击图片可放大</span></figcaption>
            </figure>)}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t bg-secondary/20 px-5 py-4 sm:px-6">
          <Button type="button" variant="ghost" disabled={activeStep === 0} onClick={() => setActiveStep((value) => Math.max(0, value - 1))}><ArrowLeft />上一步</Button>
          <span className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex"><ListChecks className="size-4" />第 {activeStep + 1} 步，共 5 步</span>
          {activeStep < steps.length - 1 ? <Button type="button" variant="outline" onClick={() => setActiveStep((value) => Math.min(steps.length - 1, value + 1))}>下一步<ArrowRight /></Button> : <Button type="button" variant="outline" onClick={onOpenUpload}><FileCheck2 />进入上传区</Button>}
        </div>
      </div>}

      <ImagePreviewDialog image={zoomedImage} onClose={() => setZoomedImage(null)} />
    </section>
  );
}
