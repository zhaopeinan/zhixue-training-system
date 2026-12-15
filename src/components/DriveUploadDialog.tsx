import { useEffect, useRef, useState, type DragEvent, type FormEvent } from "react";
import { FileUp, LoaderCircle, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { errorMessage, fileToBase64, formatFileSize } from "@/lib/format";
import { isUploadAbort, mutateWithUploadProgress } from "@/lib/upload";
import { trpc } from "@/providers/trpc";

const MAX_SIZE = 30 * 1024 * 1024;

export function DriveUploadDialog({ folderId, folderName, open, onOpenChange }: {
  folderId: number;
  folderName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const utils = trpc.useUtils();
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [reading, setReading] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const uploadAbortRef = useRef<AbortController | null>(null);
  useEffect(() => { if (open) { setFile(null); setDragging(false); } }, [open, folderId]);

  const busy = reading;

  function chooseFile(selected?: File) {
    if (!selected) return;
    if (selected.size === 0) return toast.error("不能上传空文件");
    if (selected.size > MAX_SIZE) return toast.error("单个文件不能超过 30MB");
    setFile(selected);
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    chooseFile(event.dataTransfer.files[0]);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!file) return toast.error("请选择要上传的文件");
    const selected = file;
    const controller = new AbortController();
    uploadAbortRef.current = controller;
    setReading(true);
    setUploadPercent(0);
    try {
      const contentBase64 = await fileToBase64(selected, {
        signal: controller.signal,
        onProgress: (fraction) => setUploadPercent(Math.round(fraction * 25)),
      });
      await mutateWithUploadProgress("drive.upload", {
        folderId,
        fileName: selected.name,
        contentType: selected.type || undefined,
        contentBase64,
      }, {
        signal: controller.signal,
        onProgress: (fraction) => setUploadPercent(25 + Math.round(fraction * 75)),
      });
      toast.success("文件已上传到班级网盘");
      await Promise.all([utils.drive.files.invalidate({ folderId }), utils.drive.folders.invalidate()]);
      onOpenChange(false);
    } catch (error) {
      if (isUploadAbort(error)) toast.info("已取消上传");
      else toast.error(errorMessage(error));
    } finally {
      uploadAbortRef.current = null;
      setReading(false);
      setUploadPercent(0);
    }
  }

  function cancelUpload() {
    uploadAbortRef.current?.abort();
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next); }}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>上传到“{folderName}”</DialogTitle>
          <DialogDescription>支持常见文档、图片和压缩包等文件，单个文件不超过 30MB。其他学员仅能看到你的文件列表。</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="min-w-0 space-y-5">
          {!file ? (
            <div
              onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={drop}
              className={`rounded-lg border border-dashed px-5 py-10 text-center transition-colors ${dragging ? "border-primary bg-secondary" : "bg-background"}`}
            >
              <FileUp className="mx-auto size-8 text-primary" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold">拖入文件，或从设备选择</p>
              <p className="mt-1 text-xs text-muted-foreground">文件将保存在当前班级和文件夹中</p>
              <label htmlFor={`drive-file-${folderId}`} className="mt-4 inline-flex min-h-11 cursor-pointer items-center justify-center rounded-md border bg-card px-4 text-sm font-medium transition-colors hover:bg-accent focus-within:ring-2">选择文件</label>
              <input id={`drive-file-${folderId}`} className="sr-only" type="file" onChange={(event) => chooseFile(event.target.files?.[0])} />
            </div>
          ) : (
            <div className="flex items-center gap-4 rounded-lg border bg-background p-4">
              <FileUp className="size-6 shrink-0 text-primary" aria-hidden="true" />
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{file.name}</p><p className="mt-1 text-xs text-muted-foreground">{formatFileSize(file.size)}{file.type ? ` · ${file.type}` : ""}</p></div>
              <Button type="button" variant="ghost" size="icon" aria-label="移除所选文件" onClick={() => setFile(null)} disabled={busy}><X /></Button>
            </div>
          )}
          {busy && <div className="rounded-lg border bg-secondary/25 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs"><span className="flex items-center gap-2 font-semibold"><LoaderCircle className="size-4 animate-spin" />正在上传 {uploadPercent}%</span><Button type="button" variant="outline" size="sm" onClick={cancelUpload}>取消上传</Button></div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={uploadPercent} aria-valuemin={0} aria-valuemax={100} aria-label="文件上传进度"><div className="h-full bg-primary transition-[width]" style={{ width: `${uploadPercent}%` }} /></div>
          </div>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>取消</Button>
            <Button type="submit" disabled={!file || busy}>{busy ? "正在上传…" : "上传文件"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
