import { FileCheck2, ShieldAlert } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { formatFileSize } from "@/lib/format";

export function SubmitConfirmDialog({
  open,
  onOpenChange,
  resultLabel,
  fileName,
  fileSize,
  pending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  resultLabel: string;
  fileName?: string;
  fileSize?: number;
  pending?: boolean;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={(next) => { if (!pending) onOpenChange(next); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>确认正式提交“{resultLabel}”？</AlertDialogTitle>
          <AlertDialogDescription>提交后内容将锁定，不能再替换或重复提交。管理员可以查看你的提交结果。</AlertDialogDescription>
        </AlertDialogHeader>

        {fileName && (
          <div className="flex items-start gap-3 rounded-lg border bg-secondary/35 p-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-card text-primary">
              <FileCheck2 className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="break-words text-sm font-semibold">{fileName}</p>
              <p className="mt-1 text-xs text-muted-foreground">{fileSize ? formatFileSize(fileSize) : "已上传"}</p>
            </div>
          </div>
        )}

        <p className="flex items-start gap-2 text-xs leading-5 text-muted-foreground">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
          建议先下载复核文件，确认是最终版本后再提交。
        </p>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>返回检查</AlertDialogCancel>
          <AlertDialogAction
            onClick={(event) => {
              event.preventDefault();
              onConfirm();
            }}
            disabled={pending}
          >
            {pending ? "正在提交…" : "确认提交并锁定"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
