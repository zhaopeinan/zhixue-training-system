import { AlertTriangle, CheckCircle2, LockKeyhole } from "lucide-react";
import type { SubmissionStatus } from "@contracts/cases";

export function SubmissionReviewBanner({
  status,
  comment,
  resultLabel = "成果",
}: {
  status?: SubmissionStatus | null;
  comment?: string | null;
  resultLabel?: string;
}) {
  if (status === "reviewed") {
    return (
      <div className="flex items-start gap-3 rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-emerald-950">
        <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        <div>
          <p className="text-sm font-bold">管理员已通过复核</p>
          <p className="mt-1 text-xs leading-5">该{resultLabel}已通过复核并锁定，不能再替换或重复提交。</p>
          {comment && <p className="mt-2 rounded-md bg-white/60 p-2 text-xs leading-5">复核意见：{comment}</p>}
        </div>
      </div>
    );
  }

  if (status === "returned") {
    return (
      <div className="flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-950">
        <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        <div>
          <p className="text-sm font-bold">管理员已退回，请修改后重新提交</p>
          <p className="mt-1 text-xs leading-5">请根据复核意见修改{resultLabel}，或替换为最终文件后重新提交。</p>
          {comment && <p className="mt-2 rounded-md bg-white/60 p-2 text-xs leading-5">复核意见：{comment}</p>}
        </div>
      </div>
    );
  }

  if (status === "submitted") {
    return (
      <div className="flex items-start gap-3 rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-emerald-950">
        <LockKeyhole className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        <div>
          <p className="text-sm font-bold">{resultLabel}已正式提交并锁定</p>
          <p className="mt-1 text-xs leading-5">正在等待管理员复核；仍可下载已保存的文件。</p>
          {comment && <p className="mt-2 rounded-md bg-white/60 p-2 text-xs leading-5">上次复核意见：{comment}</p>}
        </div>
      </div>
    );
  }

  return null;
}
