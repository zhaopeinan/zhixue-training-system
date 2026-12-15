import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage } from "@/lib/format";
import { trpc } from "@/providers/trpc";
import type { WorkbuddyArtifactCaseType } from "@contracts/workbuddyArtifacts";

type CaseTemplate = {
  id: number;
  caseType: "title_evaluation" | "deep_research" | "ppt_generation" | "video_animation" | "meeting_minutes" | WorkbuddyArtifactCaseType;
  title: string;
  description: string | null;
  workbuddyDownloadUrl: string;
};

export function CaseTemplateDialog({ template, open, onOpenChange }: {
  template: CaseTemplate;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const utils = trpc.useUtils();
  const [title, setTitle] = useState(template.title);
  const [description, setDescription] = useState(template.description ?? "");
  const [workbuddyDownloadUrl, setWorkbuddyDownloadUrl] = useState(template.workbuddyDownloadUrl);
  const [error, setError] = useState("");
  const update = trpc.admin.updateTemplate.useMutation({
    onSuccess: async () => {
      toast.success("通用案例信息已保存", { description: "下次添加到班次时将使用新信息，已有班级案例保持不变。" });
      onOpenChange(false);
      await utils.admin.templates.invalidate();
    },
    onError: (cause) => setError(errorMessage(cause)),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    update.mutate({
      templateId: template.id,
      title: title.trim(),
      description: description.trim(),
      workbuddyDownloadUrl: template.caseType === "title_evaluation" ? undefined : workbuddyDownloadUrl.trim(),
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!update.isPending) onOpenChange(next); }}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle>配置通用案例</DialogTitle><DialogDescription>修改后的信息会作为下次添加到班次时的默认值，不会覆盖已有班级案例。</DialogDescription></DialogHeader>
        <form onSubmit={submit} className="space-y-5">
          <div><label htmlFor="template-title" className="field-label">通用案例名称</label><Input id="template-title" className="form-input" value={title} onChange={(event) => setTitle(event.target.value)} minLength={2} maxLength={100} required /><p className="mt-2 text-xs text-muted-foreground">通用案例没有序号，添加到班次后由班次排序生成。</p></div>
          <div><label htmlFor="template-description" className="field-label">通用案例说明</label><Textarea id="template-description" className="form-input min-h-32 resize-y" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={1000} /></div>
          {template.caseType !== "title_evaluation" && <div><label htmlFor="template-workbuddy-url" className="field-label">默认 WorkBuddy 下载链接</label><Input id="template-workbuddy-url" className="form-input" type="url" value={workbuddyDownloadUrl} onChange={(event) => setWorkbuddyDownloadUrl(event.target.value)} maxLength={2048} required /><p className="mt-2 text-xs leading-5 text-muted-foreground">添加到班次时可再次修改，仅支持 http 或 https 地址。</p></div>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter><Button type="button" variant="outline" disabled={update.isPending} onClick={() => onOpenChange(false)}>取消</Button><Button type="submit" disabled={update.isPending}>{update.isPending ? "正在保存…" : "保存通用信息"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
