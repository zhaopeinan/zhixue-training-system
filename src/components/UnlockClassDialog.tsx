import { useState, type FormEvent } from "react";
import { LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { errorMessage } from "@/lib/format";
import { trpc } from "@/providers/trpc";

export function UnlockClassDialog({ classId, className, open, onOpenChange, onUnlocked }: { classId: number | null; className: string; open: boolean; onOpenChange: (open: boolean) => void; onUnlocked: (classId: number) => void }) {
  const utils = trpc.useUtils();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const unlock = trpc.classes.unlock.useMutation({
    onSuccess: async () => {
      if (!classId) return;
      await Promise.all([utils.classes.list.invalidate(), utils.classes.get.invalidate({ classId })]);
      onOpenChange(false);
      onUnlocked(classId);
    },
    onError: (e) => setError(errorMessage(e)),
  });
  function submit(event: FormEvent) {
    event.preventDefault();
    if (classId) unlock.mutate({ classId, password });
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mb-2 text-primary"><LockKeyhole className="size-6" aria-hidden="true" /></div>
          <DialogTitle>验证培训班密码</DialogTitle>
          <DialogDescription>“{className}”的内容受保护，请输入管理员提供的访问密码。</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label htmlFor="class-access-password" className="field-label">访问密码</label>
            <Input id="class-access-password" className="form-input" type="password" autoFocus autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>取消</Button>
            <Button type="submit" disabled={unlock.isPending}>{unlock.isPending ? "正在验证…" : "进入培训班"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
