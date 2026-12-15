import { useState } from "react";
import { CheckCircle2, RotateCcw, ShieldAlert } from "lucide-react";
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
  onConfirm: (decision: "approved" | "returned", comment: string) => void;
}) {
  const [comment, setComment] = useState("");

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!pending) onOpenChange(next); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>复核 {studentName} 的{resultLabel}</DialogTitle>
          <DialogDescription>通过后学员将看到“已通过”并锁定；退回后学员可修改或替换文件并重新提交。</DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <label htmlFor="review-comment" className="field-label">复核意见</label>
          <Textarea
            id="review-comment"
            className="min-h-28 bg-card"
            placeholder="退回时必填：请说明需要补充或修改的内容；通过时可留空。"
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            maxLength={2000}
            disabled={pending}
          />
          <p className="flex items-start gap-2 text-xs leading-5 text-muted-foreground">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
            退回会立即解除学员的提交锁定，并保留这次意见供学员查看。
          </p>
        </div>

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>取消</Button>
          <Button type="button" variant="outline" className="text-amber-700 hover:text-amber-800" onClick={() => onConfirm("returned", comment)} disabled={pending || !comment.trim()}>
            <RotateCcw />{pending ? "处理中…" : "退回修改"}
          </Button>
          <Button type="button" onClick={() => onConfirm("approved", comment)} disabled={pending}>
            <CheckCircle2 />{pending ? "处理中…" : "通过复核"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
