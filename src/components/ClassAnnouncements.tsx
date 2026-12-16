import { useState } from "react";
import { LoaderCircle, Megaphone, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage, formatDateTime } from "@/lib/format";
import { trpc } from "@/providers/trpc";

export function ClassAnnouncements({ classId, isAdmin }: { classId: number; isAdmin: boolean }) {
  const utils = trpc.useUtils();
  const query = trpc.classes.announcements.useQuery({ classId }, { retry: false });
  const [open, setOpen] = useState(false);
  const [content, setContent] = useState("");
  const items = query.data ?? [];

  const create = trpc.classes.createAnnouncement.useMutation({
    onSuccess: async () => {
      toast.success("班级公告已发布", { description: "学员进入班级后会在顶部看到最新公告。" });
      setOpen(false);
      setContent("");
      await utils.classes.announcements.invalidate({ classId });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const remove = trpc.classes.deleteAnnouncement.useMutation({
    onSuccess: async () => {
      toast.success("公告已删除");
      await utils.classes.announcements.invalidate({ classId });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  function submit() {
    if (!content.trim()) return;
    create.mutate({ classId, content: content.trim() });
  }

  function confirmDelete(announcementId: number) {
    if (window.confirm("确定删除这条班级公告？删除后学员将不再看到。")) {
      remove.mutate({ announcementId });
    }
  }

  if (!isAdmin && !query.data?.length) return null;

  return (
    <section className={`mt-5 rounded-xl border p-4 print:hidden sm:p-5 ${isAdmin ? "bg-card" : "border-blue-200 bg-blue-50/70"}`} aria-labelledby="announcements-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${isAdmin ? "bg-secondary text-primary" : "bg-blue-100 text-blue-700"}`}><Megaphone className="size-5" aria-hidden="true" /></span>
          <div className="min-w-0">
            <h2 id="announcements-heading" className={`text-sm font-bold ${isAdmin ? "" : "text-blue-950"}`}>班级公告</h2>
            <p className={`mt-1 text-xs leading-5 ${isAdmin ? "text-muted-foreground" : "text-blue-800"}`}>{isAdmin ? "发布后，学员进入班级会在顶部看到最新公告。" : "管理员发布的最新通知。"}</p>
          </div>
        </div>
        {isAdmin && <Button type="button" size="sm" onClick={() => setOpen(true)}><Plus />发布公告</Button>}
      </div>

      {query.isLoading ? (
        <div className="mt-4 h-16 animate-pulse rounded-lg bg-muted" />
      ) : query.isError ? (
        <p className="mt-4 text-xs text-muted-foreground">公告暂时加载失败，刷新页面后重试。</p>
      ) : items.length === 0 ? (
        <p className="mt-4 text-xs text-muted-foreground">还没有公告。发布一条通知，学员进入班级即可看到。</p>
      ) : (
        <div className={`mt-4 space-y-2 ${isAdmin ? "" : "text-blue-950"}`}>
          {(isAdmin ? items : items.slice(0, 3)).map((item) => (
            <div key={item.id} className={`rounded-lg border px-3.5 py-3 ${isAdmin ? "bg-background" : "border-blue-200 bg-white/65"}`}>
              <div className="flex items-start gap-3">
                <p className="min-w-0 flex-1 whitespace-pre-wrap break-words text-sm leading-6">{item.content}</p>
                {isAdmin && <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0 text-muted-foreground hover:text-destructive" aria-label="删除公告" disabled={remove.isPending} onClick={() => confirmDelete(item.id)}><Trash2 /></Button>}
              </div>
              <p className={`mt-1.5 text-[11px] ${isAdmin ? "text-muted-foreground" : "text-blue-700"}`}>{item.authorName ?? "管理员"} · {formatDateTime(item.createdAt)}</p>
            </div>
          ))}
        </div>
      )}

      {isAdmin && <Dialog open={open} onOpenChange={(next) => { if (!next) setContent(""); setOpen(next); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>发布班级公告</DialogTitle>
            <DialogDescription>公告会显示在当前培训班顶部，所有已进入班级的学员都能看到。</DialogDescription>
          </DialogHeader>
          <div>
            <label htmlFor="announcement-content" className="field-label">公告内容</label>
            <Textarea id="announcement-content" value={content} onChange={(event) => setContent(event.target.value)} maxLength={2000} className="min-h-32 resize-y" placeholder="例如：本周五前完成案例三，提交后管理员会统一复核。" />
            <p className="mt-2 text-xs text-muted-foreground">支持换行，最多 2000 字。{content.length}/2000</p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => { setOpen(false); setContent(""); }} disabled={create.isPending}>取消</Button>
            <Button type="button" onClick={submit} disabled={!content.trim() || create.isPending}>{create.isPending ? <><LoaderCircle className="animate-spin" />发布中…</> : "发布公告"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>}
    </section>
  );
}
