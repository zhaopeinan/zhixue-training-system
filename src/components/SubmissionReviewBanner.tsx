import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { isSubmissionSubmitted, type SubmissionStatus } from "@contracts/cases";

export function SubmissionReviewBanner({
  status,
  comment,
  resultLabel = "成果",
}: {
  status?: SubmissionStatus | null;
  comment?: string | null;
  resultLabel?: string;
}) {
  if (isSubmissionSubmitted(status)) {
    return (
      <div className="flex items-start gap-3 rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-emerald-950">
        <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        <div>
          <p className="text-sm font-bold">{resultLabel}已提交并锁定</p>
          <p className="mt-1 text-xs leading-5">不能再替换或重复提交；仍可下载已保存的文件。</p>
          {comment && <p className="mt-2 rounded-md bg-white/60 p-2 text-xs leading-5">管理员意见：{comment}</p>}
        </div>
      </div>
    );
  }

  if (status === "returned") {
    return (
      <div className="flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-950">
        <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        <div>
          <p className="text-sm font-bold">管理员反馈：请修改后重新提交</p>
          <p className="mt-1 text-xs leading-5">当前状态仍为未提交。请根据意见修改{resultLabel}，或替换为最终文件后重新提交。</p>
          {comment && <p className="mt-2 rounded-md bg-white/60 p-2 text-xs leading-5">管理员意见：{comment}</p>}
        </div>
      </div>
    );
  }

  return null;
}
