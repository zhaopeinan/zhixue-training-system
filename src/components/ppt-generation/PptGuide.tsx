import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Clipboard,
  Download,
  FileCheck2,
  Image as ImageIcon,
  ListChecks,
  Presentation,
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

const pptPrompt = `请完整通读并深度解析上传文档全部内容，依托解析所得信息生成整套 PPT，严格遵守以下全部硬性规范，所有规则不可省略、私自改动：
1. 幻灯片统一采用纯白色背景；
2. 单页承载充足信息，内容饱满充实；
3. 页面所有内容进行全屏式布局，充分占满画布空间，杜绝大面积留白；
4. 文档内所有数学运算、关系式、推导内容，必须调用标准公式格式进行展示；
5. 全部代码片段添加独立醒目边框框选，代码排版规整清晰，方便浏览查看；
6. 幻灯片右上角、右下角禁止放置页码、小标题、标记、水印等任何文字元素；
7. 全 PPT 所有文字统一使用 misans 字体；
8. 整套幻灯片仅启用指定三色作为主题配色：#1A4A7A、#5B9BD5、#1373A5，装饰、重点文字、模块区分均从该色号内选取；
9. 每页幻灯片只设置唯一一行核心主标题；禁止标题上方添加 Part1、章节序号、模块前缀；禁止主标题下方增设副标题、备注、说明文字；
10. 页面底部不许标注文献、资料来源、备注信息。
完成后交付.pptx文件`;

const steps: GuideStep[] = [
  {
    title: "召唤 PPT 制作专家",
    subtitle: "回到案例一生成调研报告的 WorkBuddy 工作空间，召唤专家后继续在同一任务中制作。",
    instructions: [
      "打开案例一使用的 WorkBuddy 工作空间，确保刚才生成的调研报告仍在当前任务中。",
      "点击左侧【专家·技能·连接器】，选择【专家】，在右上角搜索框输入“ppt”。",
      "找到黄色头像的【PPT制作专家】（统一承接 PPT 制作、理解与改稿），点击卡片右上角【召唤】。",
      "返回原会话，确认输入框左下角已经出现【PPT制作专家】。",
    ],
    completion: "当前会话已显示 PPT 制作专家，且仍保留案例一的调研报告。",
    images: [
      { src: "/images/ppt-guide/01-search-expert.png", alt: "WorkBuddy 左侧专家技能连接器入口", caption: "1. 打开【专家·技能·连接器】并选择【专家】。" },
      { src: "/images/ppt-guide/02-expert-search.png", alt: "选择黄色头像的 PPT 制作专家并点击召唤", caption: "2. 搜索“PPT”，选择黄色头像的【PPT制作专家】，点击【召唤】。" },
      { src: "/images/ppt-guide/03-expert-ready.png", alt: "会话输入框中已出现 PPT 制作专家", caption: "3. 回到会话，确认专家已经出现在输入框左下角。" },
    ],
  },
  {
    title: "添加调研报告",
    subtitle: "把案例一完成的 Word 调研报告作为唯一核心参考材料，让 PPT 内容有据可依。",
    instructions: [
      "点击输入框左下角【+】，选择【添加文件】→【本地文件】；报告已在当前会话时，也可选择【引用对话中的文件】。",
      "选择案例一生成的 .docx 调研报告，不要混入旧报告或无关材料。",
      "确认输入框上方出现正确的报告文件名，并检查是否引用成功。",
    ],
    completion: "输入框中已挂载案例一的调研报告，文件名清晰可见。",
    images: [
      { src: "/images/ppt-guide/04-add-report.png", alt: "WorkBuddy 添加本地文件菜单", caption: "通过【添加文件】→【本地文件】上传案例一的调研报告。" },
    ],
  },
  {
    title: "输入提示词并制作",
    subtitle: "核对参考文件、专家和模型，再发送手册中的完整 PPT 制作提示词。",
    instructions: [
      "展开并复制下方“手册完整提示词”，粘贴到输入框。",
      "发送前检查三项：参考报告已上传、PPT 制作专家已召唤、模型选择正确。手册示例为 Hy4，实际以可用模型为准。",
      "点击右下角发送按钮，等待 AI 逐页生成 PPT，不要重复发送同一任务。",
      "出现文件修改等权限选项时，按手册选择【本次会话内始终允许】，并留意生成过程是否报错。",
    ],
    completion: "WorkBuddy 已根据调研报告完成整套 PPT，并提供 .pptx 成果文件。",
    images: [
      { src: "/images/ppt-guide/05-ppt-prompt.png", alt: "已上传调研报告并输入完整 PPT 提示词", caption: "1. 确认报告、专家、模型和完整提示词均正确，再点击发送。" },
      { src: "/images/ppt-guide/06-session-allow.png", alt: "WorkBuddy 文件修改权限选项", caption: "2. 出现权限选项时，选择【本次会话内始终允许】。" },
    ],
  },
  {
    title: "检查并回传 PPT",
    subtitle: "先打开成果逐页检查，再把最终 .pptx 文件带回培训系统提交。",
    instructions: [
      "在 WorkBuddy 成果列表或文件目录中找到 .pptx 文件，下载并打开。",
      "逐页检查内容是否完整、排版是否清晰，以及白底、MiSans 字体、指定三色、公式和代码格式是否符合提示词。",
      "需要修改时回到 WorkBuddy 指出具体页码和问题，生成最终版本后再下载。",
      "回到本页下方上传最终 .pptx 文件，下载复核后点击正式提交。",
    ],
    completion: "最终 PPT 已上传并正式提交，页面显示“已正式提交”。",
    images: [],
  },
];

const acceptanceItems = ["内容完整覆盖调研报告", "纯白背景且页面无大面积留白", "文字统一使用 MiSans 字体", "仅使用手册指定的三种主题色", "每页只有一行核心主标题", "公式与代码格式清晰规范", "右上角、右下角无多余文字", "文件可正常打开且不超过 30MB"];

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

export function PptGuide({ hasResultFile, submitted, workbuddyDownloadUrl, onOpenUpload }: {
  hasResultFile: boolean;
  submitted: boolean;
  workbuddyDownloadUrl: string;
  onOpenUpload: () => void;
}) {
  const [open, setOpen] = useState(true);
  const [activeStep, setActiveStep] = useState(hasResultFile ? 3 : 0);
  const [promptOpen, setPromptOpen] = useState(false);
  const [zoomedImage, setZoomedImage] = useState<GuideImage | null>(null);
  const completed = [false, false, hasResultFile, submitted];
  const step = steps[activeStep];

  return (
    <section className="overflow-hidden rounded-xl border bg-card" aria-labelledby="ppt-guide-heading">
      <div className="flex flex-col gap-4 bg-[#f4f7fb] p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Presentation className="size-5" /></span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="ppt-guide-heading" className="text-lg font-bold">WorkBuddy PPT 制作图文指导</h2>
              <Badge variant="secondary">最终回传一份 PPT 成果</Badge>
            </div>
            <p className="mt-1 max-w-3xl text-xs leading-5 text-muted-foreground">根据案例一的调研报告，在 WorkBuddy 中生成 .pptx 文件，再回到本页上传并正式提交。</p>
          </div>
        </div>
        <Button type="button" variant="outline" className="shrink-0 bg-white" aria-expanded={open} aria-controls="ppt-guide-content" onClick={() => setOpen((value) => !value)}>
          {open ? "收起图文指导" : "打开图文指导"}<ChevronDown className={`transition-transform ${open ? "rotate-180" : ""}`} />
        </Button>
      </div>

      {open && <div id="ppt-guide-content">
        <ol className="grid border-b sm:grid-cols-2 lg:grid-cols-4" aria-label="WorkBuddy PPT 制作指导步骤">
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
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">STEP {String(activeStep + 1).padStart(2, "0")} / 04</p>
            <h3 className="mt-2 text-xl font-bold leading-8">{step.title}</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.subtitle}</p>
            <ol className="mt-5 space-y-3">
              {step.instructions.map((instruction, index) => <li key={instruction} className="flex gap-3 text-sm leading-6">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold text-primary">{index + 1}</span><span>{instruction}</span>
              </li>)}
            </ol>
            <div className="mt-5 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs leading-5 text-emerald-950"><CheckCircle2 className="mt-0.5 size-4 shrink-0" /><p><strong>完成标志：</strong>{step.completion}</p></div>

            {activeStep === 2 && <div className="mt-5 rounded-lg border bg-secondary/25">
              <button type="button" className="flex min-h-12 w-full items-center justify-between gap-3 px-4 text-left text-sm font-semibold" aria-expanded={promptOpen} onClick={() => setPromptOpen((value) => !value)}>
                <span className="flex items-center gap-2"><Clipboard className="size-4 text-primary" />查看手册完整提示词</span><ChevronDown className={promptOpen ? "rotate-180" : ""} />
              </button>
              {promptOpen && <div className="border-t p-4">
                <p className="max-h-72 overflow-y-auto whitespace-pre-wrap text-xs leading-6 text-muted-foreground">{pptPrompt}</p>
                <Button type="button" variant="outline" size="sm" className="mt-4" onClick={() => { void copyText(pptPrompt).then(() => toast.success("PPT 制作提示词已复制")); }}><Clipboard />复制完整提示词</Button>
              </div>}
            </div>}

            <div className="mt-6 flex flex-col gap-3 border-t pt-5 sm:flex-row sm:items-center">
              {activeStep < 3 ? <Button type="button" asChild><a href={workbuddyDownloadUrl} target="_blank" rel="noopener noreferrer">下载 WorkBuddy<Download /></a></Button> : <Button type="button" onClick={onOpenUpload}><Upload />去上传 PPT 成果</Button>}
              <p className="text-xs leading-5 text-muted-foreground">{activeStep < 3 ? "在新标签页打开下载页面，完成后回到本页继续。" : "仅接收 .pptx 文件，最大 30MB。"}</p>
            </div>
          </div>

          {step.images.length ? <div className={`min-w-0 grid gap-4 ${step.images.length > 1 ? "sm:grid-cols-2" : ""}`}>
            {step.images.map((image) => <figure key={`${activeStep}-${image.src}`} className="min-w-0 self-start overflow-hidden rounded-lg border bg-white">
              <button type="button" className="group relative block w-full cursor-zoom-in bg-muted/20" onClick={() => setZoomedImage(image)} aria-label={`放大查看：${image.alt}`}>
                <img src={image.src} alt={image.alt} loading="lazy" className="h-auto w-full object-contain transition-opacity group-hover:opacity-90" />
                <span className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-md border bg-white/95 text-primary shadow-sm"><ImageIcon className="size-4" /></span>
              </button>
              <figcaption className="border-t px-3 py-3 text-xs leading-5 text-muted-foreground">{image.caption}<span className="mt-1 block text-primary">点击图片可放大</span></figcaption>
            </figure>)}
          </div> : <div className="rounded-lg border bg-secondary/20 p-5">
            <h4 className="flex items-center gap-2 text-sm font-bold"><ListChecks className="size-5 text-primary" />PPT 验收清单</h4>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {acceptanceItems.map((item) => <li key={item} className="flex items-start gap-2 rounded-md bg-card p-3 text-xs leading-5"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-700" />{item}</li>)}
            </ul>
          </div>}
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
