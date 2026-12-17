import { useState } from "react";
import { CheckCircle2, RotateCcw, ShieldAlert, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

export function ReviewSubmissionDialog({
  open,
  onOpenChange,
  studentName,
  resultLabel,
  pending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  studentName: string;
  resultLabel: string;
  pending?: boolean;
  onConfirm: (decision: "approved" | "returned" | "cleared", comment: string) => void;
}) {
  const [comment, setComment] = useState("");

  function clearAndReturn() {
    if (!comment.trim()) return;
    if (!window.confirm("清空后，本次提交的表单内容和上传文件将被删除，学员需要从空白重新填写。此操作不可撤销，确定继续？")) return;
    onConfirm("cleared", comment);
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!pending) onOpenChange(next); }}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>复核/驳回 {studentName} 的{resultLabel}</DialogTitle>
          <DialogDescription>通过后成果保持“已提交”并锁定；驳回保留内容，学员可修改后重新提交；清空会删除本次填写和上传文件，让学员从空白重新填写。</DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <label htmlFor="review-comment" className="field-label">复核意见</label>
          <Textarea
            id="review-comment"
            className="min-h-28 bg-card"
            placeholder="驳回或清空时必填：请说明需要补充、修改或清空的原因；通过时可留空。"
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            maxLength={2000}
            disabled={pending}
          />
          <p className="flex items-start gap-2 text-xs leading-5 text-muted-foreground">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
            驳回和清空都会立即解除学员的提交锁定，并保留这次意见供学员查看；清空不可恢复。
          </p>
        </div>

        <DialogFooter className="flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>取消</Button>
          <Button type="button" variant="outline" className="text-destructive hover:text-destructive" onClick={clearAndReturn} disabled={pending || !comment.trim()}>
            <Trash2 />{pending ? "处理中…" : "清空并驳回"}
          </Button>
          <Button type="button" variant="outline" className="text-amber-700 hover:text-amber-800" onClick={() => onConfirm("returned", comment)} disabled={pending || !comment.trim()}>
            <RotateCcw />{pending ? "处理中…" : "驳回并保留内容"}
          </Button>
          <Button type="button" onClick={() => onConfirm("approved", comment)} disabled={pending}>
            <CheckCircle2 />{pending ? "处理中…" : "通过复核"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
