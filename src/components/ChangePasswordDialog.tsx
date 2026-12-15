import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { errorMessage } from "@/lib/format";
import { trpc } from "@/providers/trpc";
import { setSessionToken } from "@/lib/session";
import { PASSWORD_REQUIREMENTS, strongPasswordSchema } from "@contracts/auth";

export function ChangePasswordDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const mutation = trpc.auth.changePassword.useMutation({
    onSuccess: (data) => {
      setSessionToken(data.sessionToken);
      toast.success("密码已更新");
      onOpenChange(false);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmation("");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = strongPasswordSchema.safeParse(newPassword);
    if (!parsed.success) return toast.error(parsed.error.issues[0]?.message ?? PASSWORD_REQUIREMENTS);
    if (newPassword !== confirmation) return toast.error("两次输入的新密码不一致");
    mutation.mutate({ currentPassword, newPassword });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>修改登录密码</DialogTitle>
          <DialogDescription>更新后，其他设备上的登录状态将失效。</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="field-label" htmlFor="current-password">当前密码</label>
            <Input id="current-password" className="form-input" type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
          </div>
          <div>
            <label className="field-label" htmlFor="new-password">新密码</label>
            <Input id="new-password" className="form-input" type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} minLength={8} required />
            <p className="mt-1 text-xs leading-5 text-muted-foreground">{PASSWORD_REQUIREMENTS}</p>
          </div>
          <div>
            <label className="field-label" htmlFor="confirm-new-password">确认新密码</label>
            <Input id="confirm-new-password" className="form-input" type="password" autoComplete="new-password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} minLength={8} required />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>取消</Button>
            <Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? "正在更新…" : "确认修改"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
