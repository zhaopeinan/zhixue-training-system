import { useEffect, useState, type DragEvent, type FormEvent } from "react";
import { FileUp, LoaderCircle, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { errorMessage, fileToBase64, formatFileSize } from "@/lib/format";
import { trpc } from "@/providers/trpc";

const MAX_SIZE = 30 * 1024 * 1024;

export function PdfUploadDialog({ classId, open, onOpenChange }: { classId: number; open: boolean; onOpenChange: (open: boolean) => void }) {
  const utils = trpc.useUtils();
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [dragging, setDragging] = useState(false);
  // Reset the picker whenever the parent opens this dialog.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (open) { setFile(null); setTitle(""); } }, [open]);

  const upload = trpc.materials.upload.useMutation({
    onSuccess: async () => {
      toast.success("PDF 课件已上传");
      await Promise.all([utils.classes.get.invalidate({ classId }), utils.classes.list.invalidate()]);
      onOpenChange(false);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  function chooseFile(selected?: File) {
    if (!selected) return;
    if (!selected.name.toLowerCase().endsWith(".pdf")) return toast.error("仅支持 PDF 文件");
    if (selected.size > MAX_SIZE) return toast.error("PDF 文件不能超过 30MB");
    if (selected.size === 0) return toast.error("不能上传空文件");
    setFile(selected);
    setTitle(selected.name.replace(/\.pdf$/i, "").slice(0, 120));
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    chooseFile(event.dataTransfer.files[0]);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!file) return toast.error("请选择 PDF 文件");
    if (!title.trim()) return toast.error("请填写课件标题");
    try {
      const contentBase64 = await fileToBase64(file);
      upload.mutate({ classId, title: title.trim(), fileName: file.name, contentBase64 });
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!upload.isPending) onOpenChange(next); }}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader><DialogTitle>上传 PDF 课件</DialogTitle><DialogDescription>课件将归属于当前培训班。支持单个不超过 30MB 的 PDF 文件。</DialogDescription></DialogHeader>
        <form onSubmit={submit} className="min-w-0 space-y-5">
          {!file ? (
            <div
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={drop}
              className={`rounded-lg border border-dashed px-5 py-8 text-center transition-colors ${dragging ? "border-primary bg-secondary" : "bg-background"}`}
            >
              <FileUp className="mx-auto size-8 text-primary" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold">拖入 PDF，或从设备选择</p>
              <p className="mt-1 text-xs text-muted-foreground">建议使用已导出为 PDF 的 PPT 课件</p>
              <label htmlFor="pdf-file" className="mt-4 inline-flex min-h-11 cursor-pointer items-center justify-center rounded-md border bg-card px-4 text-sm font-medium transition-colors hover:bg-accent focus-within:ring-2">选择 PDF 文件</label>
              <input id="pdf-file" className="sr-only" type="file" accept="application/pdf,.pdf" onChange={(e) => chooseFile(e.target.files?.[0])} />
            </div>
          ) : (
            <div className="flex items-center gap-4 rounded-lg border bg-background p-4">
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{file.name}</p><p className="mt-1 text-xs text-muted-foreground">{formatFileSize(file.size)}</p></div>
              <Button type="button" variant="ghost" size="icon" aria-label="移除所选文件" onClick={() => setFile(null)} disabled={upload.isPending}><X /></Button>
            </div>
          )}
          <div>
            <label htmlFor="material-title" className="field-label">课件标题</label>
            <Input id="material-title" className="form-input" placeholder="学员看到的课件名称" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required />
          </div>
          {upload.isPending && <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />正在上传并进行内容安全检查，请保持页面打开…</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={upload.isPending}>取消</Button>
            <Button type="submit" disabled={!file || upload.isPending}>{upload.isPending ? "正在上传…" : "上传课件"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
