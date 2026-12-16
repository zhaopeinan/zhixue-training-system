import { useState } from "react";
import { Copy, KeyRound, LoaderCircle, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { errorMessage } from "@/lib/format";
import { trpc } from "@/providers/trpc";

export function ClassShareDialog({ classId, className, open, onOpenChange }: {
  classId: number;
  className: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [generatedPassword, setGeneratedPassword] = useState("");
  const classUrl = typeof window === "undefined" ? "" : `${window.location.origin}/classes/${classId}`;

  const reset = trpc.classes.resetAccessPassword.useMutation({
    onSuccess: (data) => {
      setGeneratedPassword(data.password);
      toast.success("班级访问密码已重置", { description: "旧密码立即失效，请把新密码发给学员。" });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label}已复制`);
    } catch {
      toast.error("复制失败，请手动选择文本复制");
    }
  }

  function confirmReset() {
    if (!window.confirm("重置后所有已解锁学员都需要重新输入新密码，确定继续？")) return;
    reset.mutate({ classId });
  }

  function close() {
    setGeneratedPassword("");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (next) onOpenChange(true); else close(); }}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Share2 className="size-5 text-primary" />分享班级</DialogTitle>
          <DialogDescription>把班级链接和访问密码发给学员。学员登录后输入班级密码即可进入。</DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div>
            <label htmlFor="class-share-url" className="field-label">班级链接</label>
            <div className="flex gap-2"><Input id="class-share-url" className="form-input" readOnly value={classUrl} /><Button type="button" variant="outline" size="icon" aria-label="复制班级链接" onClick={() => void copy(classUrl, "班级链接")}><Copy /></Button></div>
          </div>

          <div className="rounded-lg border bg-secondary/30 p-4 text-xs leading-6 text-muted-foreground">
            <p className="font-semibold text-foreground">给学员的说明</p>
            <p className="mt-1">1. 打开班级链接并登录/注册；2. 输入管理员提供的班级访问密码；3. 进入后即可阅读课件、完成案例并查看公告。</p>
            <p className="mt-2">“{className}”的访问密码不会以明文保存。若忘记密码，可在下方重置并生成新密码。</p>
          </div>

          <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-950">
            <div className="flex items-start gap-2"><KeyRound className="mt-0.5 size-4 shrink-0" /><div className="min-w-0"><p className="text-sm font-semibold">重置访问密码</p><p className="mt-1 text-xs leading-5">重置后旧密码立即失效，并撤销所有学员的班级访问；学员需要用新密码重新进入。</p></div></div>
            {generatedPassword ? (
              <div className="mt-3">
                <label htmlFor="class-generated-password" className="text-xs font-semibold">新密码（仅显示一次）</label>
                <div className="mt-1 flex gap-2"><Input id="class-generated-password" className="form-input font-mono" readOnly value={generatedPassword} /><Button type="button" variant="outline" size="icon" aria-label="复制新密码" onClick={() => void copy(generatedPassword, "新密码")}><Copy /></Button></div>
              </div>
            ) : (
              <Button type="button" variant="outline" size="sm" className="mt-3 border-amber-300 bg-white/70 text-amber-950 hover:bg-white" onClick={confirmReset} disabled={reset.isPending}>{reset.isPending ? <><LoaderCircle className="animate-spin" />重置中…</> : "生成新密码并撤销访问"}</Button>
            )}
          </div>

          <Button type="button" variant="outline" className="w-full" onClick={close}>关闭</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
