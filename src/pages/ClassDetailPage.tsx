import { useEffect, useState, type FormEvent } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, BarChart3, BookOpen, CalendarDays, CheckCircle2, ClipboardList, Download, Eye, FileText, Folder, LockKeyhole, Pencil, Plus, Search, Share2, Trash2, Upload, Users } from "lucide-react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ClassAnnouncements } from "@/components/ClassAnnouncements";
import { ClassShareDialog } from "@/components/ClassShareDialog";
import { ClassStats } from "@/components/ClassStats";
import { ClassCases } from "@/components/ClassCases";
import { ClassDrive } from "@/components/ClassDrive";
import { ClassMembers } from "@/components/ClassMembers";
import { ClassFormDialog, type EditableClass } from "@/components/ClassFormDialog";
import { StudentPreviewBanner } from "@/components/StudentPreviewBanner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { PdfUploadDialog } from "@/components/PdfUploadDialog";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { errorMessage, formatDate, formatFileSize } from "@/lib/format";
import { formatTrainingDates } from "@/lib/trainingDates";
import { filterMaterials, moveItem } from "@/lib/materialList";
import { readPdfProgress } from "@/lib/pdfProgress";
import { handleTabListKeyDown } from "@/lib/tabKeyboard";
import { resolveClassSection, visibleClassSections, type ClassSection } from "@/lib/classSections";
import { isStudentPreview, withStudentPreview, withoutStudentPreview } from "@/lib/studentPreview";
import { trpc } from "@/providers/trpc";

type MaterialItem = { id: number; title: string; fileName: string; fileSize: number; createdAt: Date };

export default function ClassDetailPage() {
  const { user } = useCurrentUser();
  const { classId: rawId } = useParams();
  const classId = Number(rawId);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const utils = trpc.useUtils();
  const isAdmin = user?.role === "admin";
  const previewAsStudent = isStudentPreview(searchParams, Boolean(isAdmin));
  const canManage = Boolean(isAdmin) && !previewAsStudent;
  const query = trpc.classes.get.useQuery({ classId, asStudent: previewAsStudent }, { enabled: Boolean(user) && Number.isInteger(classId) && classId > 0, retry: false });
  const [password, setPassword] = useState("");
  const [unlockError, setUnlockError] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<MaterialItem | null>(null);
  const [renameTitle, setRenameTitle] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<MaterialItem | null>(null);
  const [downloadId, setDownloadId] = useState<number | null>(null);
  const [materialSearch, setMaterialSearch] = useState("");
  const [reordering, setReordering] = useState(false);
  const [section, setSection] = useState<ClassSection>(() => {
    const tab = searchParams.get("tab");
    return tab === "drive" || tab === "cases" || tab === "stats" || tab === "members" ? tab : "materials";
  });
  useEffect(() => {
    if (!query.data?.unlocked) return;
    const next = resolveClassSection(section, visibleClassSections({
      isAdmin: canManage,
      materialsEnabled: query.data.materialsEnabled,
      driveEnabled: query.data.driveEnabled,
    }));
    if (next !== section) setSection(next);
  }, [canManage, query.data, section]);
  const setSections = trpc.classes.setSections.useMutation({
    onSuccess: async (result) => {
      toast.success(`培训课件${result.materialsEnabled ? "已开放" : "已关闭"}，班级网盘${result.driveEnabled ? "已开放" : "已关闭"}`);
      await Promise.all([query.refetch(), utils.classes.list.invalidate()]);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const unlock = trpc.classes.unlock.useMutation({
    onSuccess: async () => {
      setPassword("");
      setUnlockError("");
      await Promise.all([query.refetch(), utils.classes.list.invalidate()]);
      toast.success("培训班已解锁");
    },
    onError: (error) => setUnlockError(errorMessage(error)),
  });
  const rename = trpc.materials.rename.useMutation({
    onSuccess: async () => {
      toast.success("课件标题已更新");
      setRenameTarget(null);
      await query.refetch();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const remove = trpc.materials.remove.useMutation({
    onSuccess: async () => {
      toast.success("课件已删除");
      setDeleteTarget(null);
      await Promise.all([query.refetch(), utils.classes.list.invalidate()]);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const reorderMaterials = trpc.materials.reorder.useMutation({
    onMutate: () => setReordering(true),
    onSuccess: async () => {
      toast.success("课件顺序已更新");
      await query.refetch();
    },
    onError: (error) => toast.error(errorMessage(error)),
    onSettled: () => setReordering(false),
  });

  function submitUnlock(event: FormEvent) {
    event.preventDefault();
    setUnlockError("");
    unlock.mutate({ classId, password });
  }

  async function download(materialId: number) {
    setDownloadId(materialId);
    try {
      const result = await utils.materials.url.fetch({ materialId, download: true, asStudent: previewAsStudent });
      const anchor = document.createElement("a");
      anchor.href = result.url;
      anchor.download = result.fileName;
      anchor.target = "_blank";
      anchor.rel = "noopener";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setDownloadId(null);
    }
  }

  if (query.isLoading) return <div className="page-container"><div className="h-8 w-32 animate-pulse bg-muted" /><div className="mt-10 h-40 animate-pulse rounded-lg border bg-card" /><div className="mt-8 h-72 animate-pulse rounded-lg border bg-card" /></div>;
  if (query.isError || !query.data) return <div className="page-container"><Link to="/classes" className="inline-flex min-h-11 items-center gap-2 text-primary"><ArrowLeft />返回培训班</Link><div className="py-20 text-center"><p className="font-semibold">无法打开培训班</p><p className="mt-2 text-sm text-muted-foreground">{query.error ? errorMessage(query.error) : "培训班不存在"}</p><Button className="mt-5" variant="outline" onClick={() => query.refetch()}>重试</Button></div></div>;

  const trainingClass = query.data;
  const visibleSections = visibleClassSections({
    isAdmin: canManage,
    materialsEnabled: trainingClass.materialsEnabled,
    driveEnabled: trainingClass.driveEnabled,
  });
  if (!trainingClass.unlocked) {
    return (
      <div className="page-container">
        <Link to="/classes" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary print:hidden"><ArrowLeft />返回培训班</Link>
        <div className="mx-auto max-w-md py-14 sm:py-24">
          <LockKeyhole className="size-9 text-primary" aria-hidden="true" />
          <Badge variant="secondary" className="mt-6">{trainingClass.category}</Badge>
          <h1 className="mt-4 text-2xl font-bold">{trainingClass.name}</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">该培训班受密码保护。验证通过后，本次账号可持续查看班级材料；管理员重置密码后需重新验证。</p>
          <form onSubmit={submitUnlock} className="mt-7 space-y-4">
            <div><label htmlFor="detail-class-password" className="field-label">班级访问密码</label><Input id="detail-class-password" className="form-input" type="password" autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
            {unlockError && <p role="alert" className="text-sm text-destructive">{unlockError}</p>}
            <Button className="w-full" size="lg" type="submit" disabled={unlock.isPending}>{unlock.isPending ? "正在验证…" : "验证并查看材料"}</Button>
          </form>
        </div>
      </div>
    );
  }

  const visibleMaterials = filterMaterials(trainingClass.materials, materialSearch);
  const canReorder = canManage && !materialSearch.trim();

  function moveMaterial(index: number, direction: -1 | 1) {
    if (reordering) return;
    const ids = moveItem(trainingClass.materials, index, direction).map((item) => item.id);
    if (ids.every((id, position) => id === trainingClass.materials[position]?.id)) return;
    reorderMaterials.mutate({ classId, materialIds: ids });
  }

  return (
    <div className="page-container">
      <Link to="/classes" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary print:hidden"><ArrowLeft />全部培训班</Link>
      {previewAsStudent && <div className="mt-5"><StudentPreviewBanner onExit={() => navigate(withoutStudentPreview(`/classes/${classId}${searchParams.get("tab") ? `?tab=${searchParams.get("tab")}` : ""}`))} /></div>}
      <header className="mt-5 border-b pb-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-3"><Badge variant="secondary">{trainingClass.category}</Badge>{trainingClass.status === "archived" && <Badge variant="outline">已结束</Badge>}</div>
            <h1 className="mt-4 text-3xl font-bold tracking-tight">{trainingClass.name}</h1>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-muted-foreground">{trainingClass.description || "暂无培训简介"}</p>
            <p className="mt-2 flex items-start gap-1.5 text-xs text-muted-foreground"><CalendarDays className="mt-0.5 size-3.5 shrink-0" />培训日期：{trainingClass.trainingDates.length ? formatTrainingDates(trainingClass.trainingDates) : "未设置"}</p>
            {trainingClass.status === "archived" && <p className="mt-1 text-xs text-muted-foreground">培训班已结束；已加入学员仍可查看历史资料和案例。</p>}
          </div>
          <div className="flex flex-wrap gap-2 print:hidden">
            {canManage && <Button variant="outline" onClick={() => setShareOpen(true)}><Share2 />分享班级</Button>}
            {canManage && <Button variant="outline" onClick={() => setEditOpen(true)}><Pencil />编辑班级</Button>}
            {canManage && <Button variant="outline" onClick={() => navigate(withStudentPreview(`/classes/${classId}${section !== "materials" ? `?tab=${section}` : ""}`, true))}><Eye />以学员身份查看</Button>}
            {canManage && section === "materials" && <Button onClick={() => setUploadOpen(true)}><Upload />上传课件</Button>}
          </div>
        </div>
      </header>

      <ClassAnnouncements classId={classId} isAdmin={canManage} />

      <div className="mt-7 flex overflow-x-auto border-b print:hidden" role="tablist" aria-label="培训班内容" onKeyDown={handleTabListKeyDown}>
        {visibleSections.includes("materials") && <button type="button" role="tab" aria-selected={section === "materials"} tabIndex={section === "materials" ? 0 : -1} onClick={() => setSection("materials")} className={`relative flex min-h-12 cursor-pointer items-center gap-2 px-4 text-sm font-semibold ${section === "materials" ? "text-primary after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary" : "text-muted-foreground hover:text-foreground"}`}><BookOpen className="size-4" />培训课件{canManage && !trainingClass.materialsEnabled && <Badge variant="outline">未开放</Badge>}</button>}
        <button type="button" role="tab" aria-selected={section === "cases"} tabIndex={section === "cases" ? 0 : -1} onClick={() => setSection("cases")} className={`relative flex min-h-12 shrink-0 cursor-pointer items-center gap-2 px-4 text-sm font-semibold ${section === "cases" ? "text-primary after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary" : "text-muted-foreground hover:text-foreground"}`}><ClipboardList className="size-4" />班级案例</button>
        {visibleSections.includes("drive") && <button type="button" role="tab" aria-selected={section === "drive"} tabIndex={section === "drive" ? 0 : -1} onClick={() => setSection("drive")} className={`relative flex min-h-12 shrink-0 cursor-pointer items-center gap-2 px-4 text-sm font-semibold ${section === "drive" ? "text-primary after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary" : "text-muted-foreground hover:text-foreground"}`}><Folder className="size-4" />班级网盘{canManage && !trainingClass.driveEnabled && <Badge variant="outline">未开放</Badge>}</button>}
        {canManage && <button type="button" role="tab" aria-selected={section === "stats"} tabIndex={section === "stats" ? 0 : -1} onClick={() => setSection("stats")} className={`relative flex min-h-12 shrink-0 cursor-pointer items-center gap-2 px-4 text-sm font-semibold ${section === "stats" ? "text-primary after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary" : "text-muted-foreground hover:text-foreground"}`}><BarChart3 className="size-4" />班级统计</button>}
        {canManage && <button type="button" role="tab" aria-selected={section === "members"} tabIndex={section === "members" ? 0 : -1} onClick={() => setSection("members")} className={`relative flex min-h-12 cursor-pointer items-center gap-2 px-4 text-sm font-semibold ${section === "members" ? "text-primary after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary" : "text-muted-foreground hover:text-foreground"}`}><Users className="size-4" />班级成员</button>}
      </div>

      {canManage && (section === "materials" || section === "drive") && (
        <div className="mt-5 flex flex-col gap-3 rounded-lg border bg-secondary/20 px-4 py-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
          <div>
            <p className="text-sm font-semibold">{section === "materials" ? "向学员开放培训课件" : "向学员开放班级网盘"}</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">关闭后学员看不到该栏目，也无法打开其中的文件。管理员仍可继续上传和管理。</p>
          </div>
          <div className="flex items-center gap-2">
            <Label htmlFor="section-visibility" className="text-sm font-normal">{section === "materials" ? (trainingClass.materialsEnabled ? "已开放" : "已关闭") : (trainingClass.driveEnabled ? "已开放" : "已关闭")}</Label>
            <Switch
              id="section-visibility"
              checked={section === "materials" ? trainingClass.materialsEnabled : trainingClass.driveEnabled}
              disabled={setSections.isPending}
              onCheckedChange={(checked) => setSections.mutate(section === "materials" ? { classId, materialsEnabled: checked } : { classId, driveEnabled: checked })}
            />
          </div>
        </div>
      )}

      {section === "materials" && visibleSections.includes("materials") ? (
      <section className="mt-7" aria-labelledby="materials-heading">
        <div className="flex items-center justify-between">
          <div><h2 id="materials-heading" className="text-lg font-bold">培训材料</h2><p className="mt-1 text-xs text-muted-foreground">{materialSearch.trim() ? `显示 ${visibleMaterials.length} / ${trainingClass.materials.length} 份 PDF` : `共 ${trainingClass.materials.length} 份 PDF，全部归属于当前培训班`}</p></div>
          {canManage && trainingClass.materials.length > 0 && <Button variant="outline" size="sm" onClick={() => setUploadOpen(true)}><Plus />添加</Button>}
        </div>

        {trainingClass.materials.length > 0 && (
          <div className="mt-5 max-w-xl">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input className="form-input pl-10" placeholder="搜索课件标题或文件名" value={materialSearch} onChange={(event) => setMaterialSearch(event.target.value)} aria-label="搜索课件" />
            </div>
            {canManage && materialSearch.trim() && <p className="mt-2 text-xs text-muted-foreground">清除搜索后可调整课件顺序。</p>}
          </div>
        )}

        {trainingClass.materials.length === 0 ? (
          <div className="mt-5 flex flex-col items-center rounded-lg border border-dashed py-20 text-center">
            <FileText className="size-9 text-muted-foreground" />
            <p className="mt-4 font-semibold">这个培训班还没有课件</p>
            <p className="mt-2 text-sm text-muted-foreground">{canManage ? "上传第一份 PDF，学员即可开始阅读。" : "请等待管理员上传材料。"}</p>
            {canManage && <Button className="mt-5" onClick={() => setUploadOpen(true)}><Upload />上传 PDF</Button>}
          </div>
        ) : visibleMaterials.length === 0 ? (
          <div className="mt-5 flex flex-col items-center rounded-lg border border-dashed py-16 text-center">
            <Search className="size-8 text-muted-foreground" aria-hidden="true" />
            <p className="mt-4 font-semibold">没有找到匹配的课件</p>
            <p className="mt-2 text-sm text-muted-foreground">试试其他标题或文件名。</p>
            <Button className="mt-5" variant="outline" onClick={() => setMaterialSearch("")}>清除搜索</Button>
          </div>
        ) : (
          <div className="mt-5 divide-y rounded-lg border bg-card px-4 sm:px-6">
            {visibleMaterials.map((material) => {
              const serverPage = material.progressPage ?? null;
              const savedPage = previewAsStudent ? null : serverPage !== null ? (serverPage > 1 ? serverPage : null) : readPdfProgress(user?.id, material.id);
              const completed = previewAsStudent ? false : Boolean(material.progressCompletedAt);
              const fullIndex = trainingClass.materials.findIndex((entry) => entry.id === material.id);
              const isNew = previewAsStudent ? false : material.isNew;
              return (
              <article key={material.id} className="flex flex-col gap-4 py-5 md:flex-row md:items-center">
                <button type="button" className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-3 text-left" onClick={() => navigate(withStudentPreview(`/materials/${material.id}/read?classId=${classId}`, previewAsStudent))}>
                  <FileText className="size-6 shrink-0 text-primary" aria-hidden="true" />
                  <span className="min-w-0"><span className="flex flex-wrap items-center gap-2"><span className="block truncate font-semibold hover:text-primary">{material.title}</span>{isNew && <Badge variant="secondary">新</Badge>}{completed && <Badge variant="secondary"><CheckCircle2 />已读完</Badge>}</span><span className="mt-1 block text-xs text-muted-foreground">{formatFileSize(material.fileSize)} · {formatDate(material.createdAt)}{completed ? " · 已读完" : savedPage ? ` · 上次读到第 ${savedPage} 页` : ""}</span></span>
                </button>
                <div className="flex flex-wrap items-center gap-1 md:justify-end">
                  <Button variant="ghost" size="sm" onClick={() => navigate(withStudentPreview(`/materials/${material.id}/read?classId=${classId}`, previewAsStudent))}><BookOpen />{completed ? "再读一遍" : savedPage ? "继续阅读" : "阅读"}</Button>
                  <Button variant="ghost" size="sm" onClick={() => download(material.id)} disabled={downloadId === material.id}><Download />{downloadId === material.id ? "准备中…" : "下载"}</Button>
                  {canReorder && fullIndex >= 0 && (
                    <div className="flex items-center" aria-label={`调整${material.title}的顺序`}>
                      <Button variant="ghost" size="icon" aria-label={`上移${material.title}`} title="上移" disabled={fullIndex === 0 || reordering} onClick={() => moveMaterial(fullIndex, -1)}><ArrowUp /></Button>
                      <Button variant="ghost" size="icon" aria-label={`下移${material.title}`} title="下移" disabled={fullIndex === trainingClass.materials.length - 1 || reordering} onClick={() => moveMaterial(fullIndex, 1)}><ArrowDown /></Button>
                    </div>
                  )}
                  {canManage && <Button variant="ghost" size="sm" onClick={() => { setRenameTarget(material); setRenameTitle(material.title); }}><Pencil />重命名</Button>}
                  {canManage && <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" aria-label={`删除${material.title}`} onClick={() => setDeleteTarget(material)}><Trash2 /></Button>}
                </div>
              </article>
              );
            })}
          </div>
        )}
      </section>
      ) : section === "drive" && visibleSections.includes("drive") ? (
        <div className="mt-7"><ClassDrive classId={classId} isAdmin={canManage} previewAsStudent={previewAsStudent} /></div>
      ) : section === "stats" && canManage ? (
        <div className="mt-7"><ClassStats classId={classId} /></div>
      ) : section === "members" && canManage ? (
        <div className="mt-7"><ClassMembers classId={classId} /></div>
      ) : (
        <div className="mt-7"><ClassCases classId={classId} isAdmin={canManage} previewAsStudent={previewAsStudent} newCaseIds={trainingClass.newCaseIds} /></div>
      )}

      <PdfUploadDialog classId={classId} open={uploadOpen} onOpenChange={setUploadOpen} />
      {canManage && <ClassShareDialog classId={classId} className={trainingClass.name} open={shareOpen} onOpenChange={setShareOpen} />}
      {canManage && <ClassFormDialog open={editOpen} onOpenChange={setEditOpen} trainingClass={trainingClass as EditableClass} />}

      <Dialog open={Boolean(renameTarget)} onOpenChange={(open) => { if (!open) setRenameTarget(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>重命名课件</DialogTitle><DialogDescription>仅修改展示标题，不会变更 PDF 文件。</DialogDescription></DialogHeader>
          <form onSubmit={(event) => { event.preventDefault(); if (renameTarget) rename.mutate({ materialId: renameTarget.id, title: renameTitle }); }} className="space-y-4">
            <div><label htmlFor="rename-material" className="field-label">课件标题</label><Input id="rename-material" className="form-input" value={renameTitle} onChange={(e) => setRenameTitle(e.target.value)} maxLength={120} required /></div>
            <DialogFooter><Button type="button" variant="outline" onClick={() => setRenameTarget(null)}>取消</Button><Button type="submit" disabled={rename.isPending}>{rename.isPending ? "正在保存…" : "保存"}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>删除“{deleteTarget?.title}”？</AlertDialogTitle><AlertDialogDescription>PDF 文件将从培训班和云端存储中永久删除，此操作不可撤销。</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>取消</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => deleteTarget && remove.mutate({ materialId: deleteTarget.id })} disabled={remove.isPending}>{remove.isPending ? "正在删除…" : "确认删除"}</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
