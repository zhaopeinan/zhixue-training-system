import { useState, type FormEvent } from "react";
import { CalendarDays, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { TrainingDatePicker } from "@/components/TrainingDatePicker";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage } from "@/lib/format";
import { formatTrainingDates } from "@/lib/trainingDates";
import { trpc } from "@/providers/trpc";

export type EditableClass = {
  id: number;
  name: string;
  category: string;
  description: string | null;
  status: "active" | "archived";
  trainingDates: string[];
  materialsEnabled: boolean;
  driveEnabled: boolean;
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
    trainingDates: trainingClass?.trainingDates ?? [],
    materialsEnabled: trainingClass?.materialsEnabled ?? true,
    driveEnabled: trainingClass?.driveEnabled ?? true,
  }));
  const [dateOpen, setDateOpen] = useState(false);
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
    if (!form.trainingDates.length) {
      toast.error("请至少选择一天培训日期");
      return;
    }
    if (!trainingClass) {
      create.mutate({ name: form.name, category: form.category, description: form.description, accessPassword: form.accessPassword, trainingDates: form.trainingDates, materialsEnabled: form.materialsEnabled, driveEnabled: form.driveEnabled });
      return;
    }
    update.mutate({
      classId: trainingClass.id,
      name: form.name,
      category: form.category,
      description: form.description,
      status: form.status,
      trainingDates: form.trainingDates,
      materialsEnabled: form.materialsEnabled,
      driveEnabled: form.driveEnabled,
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
          <div>
            <label className="field-label">培训日期</label>
            <Popover open={dateOpen} onOpenChange={setDateOpen}>
              <PopoverTrigger asChild>
                <Button type="button" variant="outline" className="w-full justify-start gap-2 text-left font-normal">
                  <CalendarDays className="size-4 shrink-0 text-primary" />
                  <span className="truncate">{form.trainingDates.length ? `${form.trainingDates.length} 天 · ${formatTrainingDates(form.trainingDates)}` : "选择一天或多天，可连续可不连续"}</span>
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <TrainingDatePicker value={form.trainingDates} onChange={(trainingDates) => setForm({ ...form, trainingDates })} />
                <div className="flex justify-end border-t px-3 py-2"><Button type="button" size="sm" onClick={() => setDateOpen(false)}>完成</Button></div>
              </PopoverContent>
            </Popover>
            {form.trainingDates.length > 0 ? <div className="mt-2 flex flex-wrap gap-1.5">{form.trainingDates.map((date) => <button key={date} type="button" className="inline-flex min-h-7 items-center gap-1 rounded-full border bg-secondary/40 px-2.5 text-xs text-muted-foreground hover:border-primary/45 hover:text-foreground" onClick={() => setForm({ ...form, trainingDates: form.trainingDates.filter((item) => item !== date) })} aria-label={`移除 ${formatTrainingDates([date])}`}>{formatTrainingDates([date])}<X className="size-3" /></button>)}</div> : <p className="mt-2 text-xs text-muted-foreground">至少选择一天。可以只选一天，也可以选择多个不连续的日期。</p>}
            <p className="mt-1 text-xs text-muted-foreground">培训日期会显示在班级列表和班级详情中。</p>
          </div>
          <div className="space-y-3 rounded-lg border bg-secondary/20 p-4">
            <p className="text-sm font-semibold">学员栏目</p>
            <p className="text-xs leading-5 text-muted-foreground">关闭后学员看不到对应栏目，也无法打开其中的文件。管理员仍可继续上传和管理。</p>
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="class-materials-enabled" className="cursor-pointer font-normal">向学员开放培训课件</Label>
              <Switch id="class-materials-enabled" checked={form.materialsEnabled} onCheckedChange={(materialsEnabled) => setForm({ ...form, materialsEnabled })} />
            </div>
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="class-drive-enabled" className="cursor-pointer font-normal">向学员开放班级网盘</Label>
              <Switch id="class-drive-enabled" checked={form.driveEnabled} onCheckedChange={(driveEnabled) => setForm({ ...form, driveEnabled })} />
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
                  <SelectItem value="active">进行中（学员可选）</SelectItem>
                  <SelectItem value="archived">已结束（新学员不可加入；已加入学员仍可查看）</SelectItem>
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
            <Button type="submit" disabled={pending || !form.trainingDates.length}>{pending ? "正在保存…" : editing ? "保存修改" : "创建培训班"}</Button>
          </DialogFooter>
        </form>
    </DialogContent>
  );
}
