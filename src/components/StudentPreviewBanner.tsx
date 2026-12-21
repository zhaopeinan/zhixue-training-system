import { Eye } from "lucide-react";
import { Button } from "@/components/ui/button";

export function StudentPreviewBanner({ onExit }: { onExit: () => void }) {
  return (
    <div className="mb-5 flex flex-col gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-amber-950 sm:flex-row sm:items-center sm:justify-between print:hidden">
      <div className="flex items-start gap-3">
        <Eye className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold">正在以学员身份查看</p>
          <p className="mt-1 text-xs leading-5">当前按普通学员看到的栏目、课件和网盘展示。预览不会保存填写、上传或阅读进度。</p>
        </div>
      </div>
      <Button type="button" variant="outline" className="border-amber-300 bg-white" onClick={onExit}>退出预览</Button>
    </div>
  );
}
