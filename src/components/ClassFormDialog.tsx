import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage } from "@/lib/format";
import { trpc } from "@/providers/trpc";

export type EditableClass = {
  id: number;
  name: string;
  category: string;
  description: string | null;
  status: "active" | "archived";
};

type ClassFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trainingClass?: EditableClass | null;
};

export function ClassFormDialog(props: ClassFormDialogProps) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      {props.open && <ClassFormDialogContent {...props} />}
    </Dialog>
  );
}

function ClassFormDialogContent({ onOpenChange, trainingClass }: ClassFormDialogProps) {
  const utils = trpc.useUtils();
  const [form, setForm] = useState(() => ({
    name: trainingClass?.name ?? "",
    category: trainingClass?.category ?? "内部培训",
    description: trainingClass?.description ?? "",
    accessPassword: "",
    status: trainingClass?.status ?? "active" as "active" | "archived",
  }));
  const editing = Boolean(trainingClass);

  const onError = (error: unknown) => toast.error(errorMessage(error));
  const create = trpc.classes.create.useMutation({
    onSuccess: async () => {
      toast.success("培训班已创建");
      await utils.classes.list.invalidate();
      onOpenChange(false);
    },
    onError,
  });
  const update = trpc.classes.update.useMutation({
    onSuccess: async (result, variables) => {
      toast.success(result.passwordChanged ? "培训班已更新，旧访问权限已重置" : "培训班信息已更新");
      await Promise.all([utils.classes.list.invalidate(), utils.classes.get.invalidate({ classId: variables.classId })]);
      onOpenChange(false);
    },
    onError,
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!trainingClass) {
      create.mutate({ name: form.name, category: form.category, description: form.description, accessPassword: form.accessPassword });
      return;
    }
    update.mutate({
      classId: trainingClass.id,
      name: form.name,
      category: form.category,
      description: form.description,
      status: form.status,
      ...(form.accessPassword ? { accessPassword: form.accessPassword } : {}),
    });
  }

  const pending = create.isPending || update.isPending;
  return (
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{editing ? "编辑培训班" : "新建培训班"}</DialogTitle>
          <DialogDescription>{editing ? "修改访问密码后，所有学员需重新验证。" : "创建后即可在培训班详情中上传 PDF 课件。"}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label htmlFor="class-name" className="field-label">培训班名称</label>
            <Input id="class-name" className="form-input" placeholder="例如：2026 年新员工入职培训" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} minLength={2} maxLength={100} required />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="class-category" className="field-label">培训分类</label>
              <Input id="class-category" className="form-input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} maxLength={50} required />
            </div>
            <div>
              <label htmlFor="class-password" className="field-label">班级访问密码</label>
              <Input id="class-password" className="form-input" type="text" autoComplete="off" placeholder={editing ? "留空则不修改" : "至少 4 位"} value={form.accessPassword} onChange={(e) => setForm({ ...form, accessPassword: e.target.value })} minLength={editing ? undefined : 4} maxLength={50} required={!editing} />
            </div>
          </div>
          {editing && (
            <div>
              <label htmlFor="class-status" className="field-label">培训班状态</label>
              <Select value={form.status} onValueChange={(value: "active" | "archived") => setForm({ ...form, status: value })}>
                <SelectTrigger id="class-status" className="w-full bg-card" aria-label="培训班状态">
                  <SelectValue placeholder="请选择培训班状态" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">进行中（学员可见）</SelectItem>
                  <SelectItem value="archived">已归档（学员不可见）</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
          <div>
            <label htmlFor="class-description" className="field-label">培训简介</label>
            <Textarea id="class-description" className="min-h-28 bg-card" placeholder="说明培训对象、学习目标或时间安排" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={1000} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>取消</Button>
            <Button type="submit" disabled={pending}>{pending ? "正在保存…" : editing ? "保存修改" : "创建培训班"}</Button>
          </DialogFooter>
        </form>
    </DialogContent>
  );
}
