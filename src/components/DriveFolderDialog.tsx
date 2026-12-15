import { useState, type FormEvent } from "react";
import { UserCheck, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { errorMessage } from "@/lib/format";
import { trpc } from "@/providers/trpc";

export type DriveFolderItem = {
  id: number;
  classId: number;
  name: string;
  accessMode: "all" | "selected";
  fileCount: number;
  allowedUserIds: number[];
};

type Student = { id: number; name: string; username: string };

export function DriveFolderDialog({ classId, folder, students, open, onOpenChange }: {
  classId: number;
  folder: DriveFolderItem | null;
  students: Student[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const utils = trpc.useUtils();
  const [name, setName] = useState(folder?.name ?? "");
  const [accessMode, setAccessMode] = useState<"all" | "selected">(folder?.accessMode ?? "all");
  const [selectedUserIds, setSelectedUserIds] = useState<number[]>(folder?.allowedUserIds ?? []);
  const [error, setError] = useState("");

  const onSuccess = async () => {
    toast.success(folder ? "文件夹及开放范围已更新" : "文件夹已创建");
    await utils.drive.folders.invalidate({ classId });
    if (folder) await utils.drive.files.invalidate({ folderId: folder.id });
    onOpenChange(false);
  };
  const onError = (cause: unknown) => setError(errorMessage(cause));
  const create = trpc.drive.createFolder.useMutation({ onSuccess, onError });
  const update = trpc.drive.updateFolder.useMutation({ onSuccess, onError });
  const pending = create.isPending || update.isPending;

  function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (accessMode === "selected" && !selectedUserIds.length) {
      setError("请至少选择一名开放学员");
      return;
    }
    const input = { name: name.trim(), accessMode, userIds: accessMode === "selected" ? selectedUserIds : [] };
    if (folder) update.mutate({ folderId: folder.id, ...input });
    else create.mutate({ classId, ...input });
  }

  function toggleUser(userId: number, checked: boolean) {
    setSelectedUserIds((current) => checked ? [...new Set([...current, userId])] : current.filter((id) => id !== userId));
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!pending) onOpenChange(next); }}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{folder ? "文件夹设置" : "新建网盘文件夹"}</DialogTitle>
          <DialogDescription>文件夹归属于当前培训班。指定学员开放后，其他学员不会看到此文件夹。</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-5">
          <div>
            <label htmlFor="drive-folder-name" className="field-label">文件夹名称</label>
            <Input id="drive-folder-name" className="form-input" placeholder="例如：小组作业、学习资料" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} required />
          </div>
          <fieldset>
            <legend className="field-label">学员开放范围</legend>
            <RadioGroup value={accessMode} onValueChange={(value) => setAccessMode(value as "all" | "selected")} className="grid gap-3 sm:grid-cols-2">
              <label htmlFor="folder-access-all" className="flex min-h-14 cursor-pointer items-center gap-3 rounded-md border px-4 has-checked:border-primary has-checked:bg-secondary">
                <RadioGroupItem id="folder-access-all" value="all" />
                <Users className="size-5 text-primary" aria-hidden="true" />
                <span className="text-sm font-semibold">全部学员</span>
              </label>
              <label htmlFor="folder-access-selected" className="flex min-h-14 cursor-pointer items-center gap-3 rounded-md border px-4 has-checked:border-primary has-checked:bg-secondary">
                <RadioGroupItem id="folder-access-selected" value="selected" />
                <UserCheck className="size-5 text-primary" aria-hidden="true" />
                <span className="text-sm font-semibold">指定学员</span>
              </label>
            </RadioGroup>
          </fieldset>
          {accessMode === "selected" && (
            <div>
              <div className="mb-2 flex items-center justify-between gap-3">
                <span className="text-sm font-semibold">选择开放学员</span>
                <span className="text-xs text-muted-foreground">已选 {selectedUserIds.length} 人</span>
              </div>
              <div className="max-h-64 divide-y overflow-y-auto rounded-md border bg-card px-4">
                {students.length ? students.map((student) => (
                  <label key={student.id} htmlFor={`folder-student-${student.id}`} className="flex min-h-14 cursor-pointer items-center gap-3 py-2">
                    <Checkbox id={`folder-student-${student.id}`} className="size-5" checked={selectedUserIds.includes(student.id)} onCheckedChange={(checked) => toggleUser(student.id, checked === true)} />
                    <span className="min-w-0"><span className="block truncate text-sm font-medium">{student.name}</span><span className="block truncate text-xs text-muted-foreground">@{student.username}</span></span>
                  </label>
                )) : <p className="py-8 text-center text-sm text-muted-foreground">暂无可选择的在册学员</p>}
              </div>
            </div>
          )}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>取消</Button>
            <Button type="submit" disabled={pending}>{pending ? "正在保存…" : folder ? "保存设置" : "创建文件夹"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
