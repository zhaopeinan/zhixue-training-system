import { useRef, useState } from "react";
import { AlertTriangle, BookOpenCheck, Check, CheckCircle2, Download, FileCheck2, LoaderCircle, LockKeyhole, RefreshCw, Upload } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SubmitConfirmDialog } from "@/components/SubmitConfirmDialog";
import { errorMessage, formatDate } from "@/lib/format";
import { trpc } from "@/providers/trpc";
import { isSubmissionLocked, type SubmissionStatus } from "@contracts/cases";
import { DEFAULT_WORKBUDDY_DOWNLOAD_URL } from "@contracts/deepResearch";
import { normalizeWorkbuddyArtifactData, workbuddyArtifactProgress, workbuddyArtifactRequirements, type WorkbuddyArtifactCaseType, type WorkbuddyArtifactData } from "@contracts/workbuddyArtifacts";
import { workbuddyGuides } from "./config";
import { WorkbuddyArtifactGuide } from "./WorkbuddyArtifactGuide";

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function toBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  return btoa(binary);
}

export function WorkbuddyArtifactForm({ caseId, caseType, workbuddyDownloadUrl = DEFAULT_WORKBUDDY_DOWNLOAD_URL, submissionId, initialData, status, readOnly = false, onChanged }: {
  caseId: number;
  caseType: WorkbuddyArtifactCaseType;
  workbuddyDownloadUrl?: string;
  submissionId?: number;
  initialData?: WorkbuddyArtifactData;
  status?: SubmissionStatus | null;
  readOnly?: boolean;
  onChanged?: () => void | Promise<unknown>;
}) {
  const config = workbuddyGuides[caseType];
  const requirements = workbuddyArtifactRequirements[caseType];
  const maxMb = Math.round(requirements.maxFileSize / 1024 / 1024);
  const [data, setData] = useState<WorkbuddyArtifactData>(() => normalizeWorkbuddyArtifactData(initialData));
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [running, setRunning] = useState<"upload" | "download" | "submit" | null>(null);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(isSubmissionLocked(status));
  const [dragging, setDragging] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const locked = readOnly || submitted || isSubmissionLocked(status);
  const progress = submitted || isSubmissionLocked(status) ? 100 : workbuddyArtifactProgress(data);
  const uploadMutation = trpc.cases.uploadWorkbuddyArtifact.useMutation();
  const submitMutation = trpc.cases.submitWorkbuddyArtifact.useMutation();
  const utils = trpc.useUtils();
  const workflowSteps = ["阅读操作指南", `在 WorkBuddy 完成${config.shortTitle}`, `上传${config.resultNoun}`, "正式提交结果"];

  function chooseFile(file: File | null) {
    setError("");
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const lowerName = file.name.toLowerCase();
    if (!requirements.extensions.some((extension) => lowerName.endsWith(extension))) {
      setSelectedFile(null);
      setError(`请选择 ${requirements.extensions.join("、")} 格式的成果文件。`);
      return;
    }
    if (file.size <= 0 || file.size > requirements.maxFileSize) {
      setSelectedFile(null);
      setError(`成果文件不能为空，且不能超过 ${maxMb}MB。`);
      return;
    }
    setSelectedFile(file);
  }

  async function uploadResult() {
    if (!selectedFile) {
      setError(`请先选择${config.resultNoun}。`);
      return;
    }
    setRunning("upload");
    setError("");
    try {
      const contentBase64 = toBase64(await selectedFile.arrayBuffer());
      const result = await uploadMutation.mutateAsync({ caseId, caseType, fileName: selectedFile.name, contentBase64 });
      setData(result.data);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      toast.success(`${config.resultNoun}已上传`, { description: "文件已保存，可下载复核或正式提交。" });
      await onChanged?.();
    } catch (cause) {
      const message = errorMessage(cause);
      setError(message);
      toast.error("文件上传失败", { description: message });
    } finally {
      setRunning(null);
    }
  }

  async function downloadResult() {
    setRunning("download");
    setError("");
    try {
      const result = await utils.cases.downloadWorkbuddyArtifact.fetch({ caseId, submissionId });
      const anchor = document.createElement("a");
      anchor.href = result.url;
      anchor.download = result.fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } catch (cause) {
      setError(errorMessage(cause));
      toast.error("文件下载失败", { description: errorMessage(cause) });
    } finally {
      setRunning(null);
    }
  }

  function requestSubmit() {
    if (!data.resultFile || running) return;
    setConfirmOpen(true);
  }

  async function submitResult() {
    setConfirmOpen(false);
    setRunning("submit");
    setError("");
    try {
      await submitMutation.mutateAsync({ caseId });
      setSubmitted(true);
      toast.success(`${config.resultNoun}已正式提交并锁定`);
      await onChanged?.();
    } catch (cause) {
      setError(errorMessage(cause));
      toast.error("提交失败", { description: errorMessage(cause) });
    } finally {
      setRunning(null);
    }
  }

  function openUpload() {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("workbuddy-artifact-upload-section")?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
  }

  return (
    <div className="mt-7 space-y-8">
      <section className="overflow-hidden rounded-xl border bg-card" aria-labelledby="workbuddy-artifact-steps-heading">
        <div className="flex flex-col gap-4 border-b bg-secondary/35 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6"><div><h2 id="workbuddy-artifact-steps-heading" className="flex items-center gap-2 text-base font-bold"><BookOpenCheck className="size-5 text-primary" />{config.shortTitle}任务流程</h2><p className="mt-1 text-xs leading-5 text-muted-foreground">在 WorkBuddy 中完成全部操作，本系统提供图文指导、素材下载与结果接收。</p></div><Badge variant="outline" className="w-fit bg-card">完成度 {progress}%</Badge></div>
        <ol className="grid sm:grid-cols-2 lg:grid-cols-4">{workflowSteps.map((step, index) => {
          const done = index === 0 || index === 1 && Boolean(data.resultFile) || index === 2 && Boolean(data.resultFile) || index === 3 && (submitted || isSubmissionLocked(status));
          const active = !done && (index === 0 || index === 1 && !data.resultFile || index === 2 && !data.resultFile || index === 3 && !submitted);
          return <li key={step} className="relative flex min-h-24 items-center gap-3 border-b p-4 last:border-b-0 sm:border-r sm:px-5 lg:border-b-0 lg:last:border-r-0"><span className={`flex size-9 shrink-0 items-center justify-center rounded-full border text-sm font-bold ${done ? "border-primary bg-primary text-primary-foreground" : active ? "border-primary bg-secondary text-primary" : "bg-muted text-muted-foreground"}`}>{done ? <Check className="size-4" /> : index + 1}</span><p className="text-sm font-semibold">{step}</p></li>;
        })}</ol>
        <div className="h-1 bg-muted"><div className="h-full bg-primary transition-[width]" style={{ width: `${progress}%` }} /></div>
      </section>

      <WorkbuddyArtifactGuide caseType={caseType} hasResultFile={Boolean(data.resultFile)} submitted={submitted || isSubmissionLocked(status)} workbuddyDownloadUrl={workbuddyDownloadUrl} onOpenUpload={openUpload} />

      {(submitted || isSubmissionLocked(status)) && <div className="flex items-start gap-3 rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-emerald-950"><LockKeyhole className="mt-0.5 size-5 shrink-0" /><div><p className="text-sm font-bold">{config.resultNoun}已正式提交并锁定</p><p className="mt-1 text-xs leading-5">仍可下载已保存的成果，但不能替换或重复提交。</p></div></div>}
      {readOnly && <div className="rounded-lg border bg-secondary/45 p-4 text-xs leading-5 text-muted-foreground">管理员只读视图：可查看并下载学员上传的{config.resultNoun}，不可代替学员上传或提交。</div>}
      {error && <div role="alert" className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm"><AlertTriangle className="mt-0.5 size-5 shrink-0 text-destructive" /><div><p className="font-semibold text-destructive">当前操作未完成</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{error}</p></div></div>}

      <section id="workbuddy-artifact-upload-section" className="scroll-mt-24 rounded-xl border bg-card p-5 sm:p-6" aria-labelledby="workbuddy-artifact-upload-heading">
        <div className="flex items-start gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary"><Upload className="size-5" /></span><div><h2 id="workbuddy-artifact-upload-heading" className="text-lg font-bold">上传{config.resultNoun}</h2><p className="mt-1 text-xs leading-5 text-muted-foreground">{config.resultDescription}上传后可下载复核，再正式提交。</p></div></div>
        {data.resultFile && <div className="mt-6 flex flex-col gap-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 sm:flex-row sm:items-center"><span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-white text-emerald-700"><FileCheck2 className="size-6" /></span><div className="min-w-0 flex-1"><p className="break-words text-sm font-bold text-emerald-950">{data.resultFile.fileName}</p><p className="mt-1 text-xs leading-5 text-emerald-800">{formatFileSize(data.resultFile.fileSize)} · 上传于 {formatDate(new Date(data.resultFile.uploadedAt))}</p></div><Button type="button" variant="outline" className="bg-white" disabled={Boolean(running)} onClick={() => void downloadResult()}>{running === "download" ? <LoaderCircle className="animate-spin" /> : <Download />}{running === "download" ? "正在获取文件…" : "下载复核"}</Button></div>}
        {!locked && <>
          <div className={`mt-6 rounded-lg border border-dashed p-6 text-center transition-colors ${dragging ? "border-primary bg-secondary/50" : "bg-secondary/15"}`} onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); chooseFile(event.dataTransfer.files[0] ?? null); }}><BookOpenCheck className="mx-auto size-8 text-primary" /><p className="mt-3 text-sm font-semibold">拖拽成果到这里，或点击选择文件</p><p className="mt-1 text-xs text-muted-foreground">支持 {requirements.extensions.join("、")}，单文件最大 {maxMb}MB</p><input ref={fileInputRef} type="file" accept={requirements.extensions.join(",")} className="sr-only" id="workbuddy-artifact-result-file" disabled={Boolean(running)} onChange={(event) => chooseFile(event.target.files?.[0] ?? null)} /><Button type="button" variant="outline" className="mt-4" disabled={Boolean(running)} onClick={() => fileInputRef.current?.click()}>选择成果文件</Button></div>
          {selectedFile && <div className="mt-4 flex flex-col gap-3 rounded-lg border bg-secondary/25 p-4 sm:flex-row sm:items-center"><div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold">{selectedFile.name}</p><p className="mt-1 text-xs text-muted-foreground">{formatFileSize(selectedFile.size)}</p></div><Button type="button" disabled={Boolean(running)} onClick={() => void uploadResult()}>{running === "upload" ? <LoaderCircle className="animate-spin" /> : data.resultFile ? <RefreshCw /> : <Upload />}{running === "upload" ? "正在上传…" : data.resultFile ? "替换为当前文件" : "上传并保存成果"}</Button></div>}
        </>}
        {data.resultFile && !locked && <div className="mt-6 flex flex-col gap-4 border-t pt-5 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-bold">确认文件后正式提交</p><p className="mt-1 text-xs leading-5 text-muted-foreground">提交后不能替换文件。若需修改，请先重新上传最终版本并下载复核。</p></div><Button type="button" className="shrink-0" disabled={Boolean(running)} onClick={requestSubmit}>{running === "submit" ? <LoaderCircle className="animate-spin" /> : <CheckCircle2 />}{running === "submit" ? "正在提交…" : "正式提交成果"}</Button></div>}
      </section>
      <SubmitConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        resultLabel={config.resultNoun}
        fileName={data.resultFile?.fileName}
        fileSize={data.resultFile?.fileSize}
        pending={running === "submit"}
        onConfirm={() => void submitResult()}
      />
    </div>
  );
}
