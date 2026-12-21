import { useEffect, useMemo, useState } from "react";
import { Download, File as FileIcon, Folder, FolderPlus, LockKeyhole, Pencil, Trash2, Upload, Users } from "lucide-react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DriveFolderDialog, type DriveFolderItem } from "@/components/DriveFolderDialog";
import { DriveUploadDialog } from "@/components/DriveUploadDialog";
import { errorMessage, formatDate, formatFileSize } from "@/lib/format";
import { trpc } from "@/providers/trpc";

type DriveFileItem = {
  id: number;
  fileName: string;
  fileSize: number;
  uploaderName: string;
  isOwner: boolean;
  canDownload: boolean;
  canDelete: boolean;
  createdAt: Date;
};

export function ClassDrive({ classId, isAdmin, previewAsStudent = false }: { classId: number; isAdmin: boolean; previewAsStudent?: boolean }) {
  const utils = trpc.useUtils();
  const canMutate = !previewAsStudent;
  const foldersQuery = trpc.drive.folders.useQuery({ classId, asStudent: previewAsStudent });
  const usersQuery = trpc.users.list.useQuery(undefined, { enabled: isAdmin });
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [folderFormOpen, setFolderFormOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<DriveFolderItem | null>(null);
  const [folderDeleteTarget, setFolderDeleteTarget] = useState<DriveFolderItem | null>(null);
  const [fileDeleteTarget, setFileDeleteTarget] = useState<DriveFileItem | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [downloadId, setDownloadId] = useState<number | null>(null);

  const folders = useMemo(() => foldersQuery.data ?? [], [foldersQuery.data]);
  const selectedFolder = folders.find((folder) => folder.id === selectedId) ?? null;
  const filesQuery = trpc.drive.files.useQuery({ folderId: selectedId ?? 0, asStudent: previewAsStudent }, { enabled: Boolean(selectedId), retry: false });
  const students = useMemo(() => (usersQuery.data ?? []).filter((user) => user.role === "user" && user.status === "active"), [usersQuery.data]);

  useEffect(() => {
    if (!folders.length) {
      if (selectedId !== null) setSelectedId(null);
      return;
    }
    if (!selectedId || !folders.some((folder) => folder.id === selectedId)) setSelectedId(folders[0].id);
  }, [folders, selectedId]);

  const removeFolder = trpc.drive.removeFolder.useMutation({
    onSuccess: async () => {
      toast.success("文件夹及其中文件已删除");
      setFolderDeleteTarget(null);
      setSelectedId(null);
      await utils.drive.folders.invalidate({ classId });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const removeFile = trpc.drive.removeFile.useMutation({
    onSuccess: async () => {
      toast.success("文件已删除");
      setFileDeleteTarget(null);
      await Promise.all([utils.drive.files.invalidate({ folderId: selectedId ?? 0 }), utils.drive.folders.invalidate({ classId })]);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  async function download(fileId: number) {
    setDownloadId(fileId);
    try {
      const result = await utils.drive.downloadUrl.fetch({ fileId, asStudent: previewAsStudent });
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

  return (
    <section aria-labelledby="drive-heading">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id="drive-heading" className="text-lg font-bold">班级网盘</h2>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground">{isAdmin ? "按文件夹设置学员开放范围。你可以上传、下载和删除全部文件。" : "文件按文件夹开放。你可以下载和删除自己的上传文件；其他同学上传的文件仅显示列表。"}</p>
        </div>
        {isAdmin && <Button onClick={() => { setEditingFolder(null); setFolderFormOpen(true); }}><FolderPlus />新建文件夹</Button>}
      </div>

      {foldersQuery.isLoading ? (
        <div className="mt-5 grid gap-5 lg:grid-cols-[280px_1fr]"><div className="h-64 animate-pulse rounded-lg border bg-card" /><div className="h-64 animate-pulse rounded-lg border bg-card" /></div>
      ) : foldersQuery.isError ? (
        <div className="mt-5 rounded-lg border border-dashed py-16 text-center"><p className="font-semibold">网盘加载失败</p><p className="mt-2 text-sm text-muted-foreground">{errorMessage(foldersQuery.error)}</p><Button className="mt-5" variant="outline" onClick={() => foldersQuery.refetch()}>重新加载</Button></div>
      ) : folders.length === 0 ? (
        <div className="mt-5 flex flex-col items-center rounded-lg border border-dashed py-20 text-center">
          <Folder className="size-9 text-muted-foreground" aria-hidden="true" />
          <p className="mt-4 font-semibold">{isAdmin ? "班级网盘还没有文件夹" : "暂无已开放的文件夹"}</p>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">{isAdmin ? "先创建文件夹并设置学员开放范围，再上传或等待学员上传文件。" : "请联系管理员创建文件夹，并将文件夹开放给你。"}</p>
          {isAdmin && <Button className="mt-5" onClick={() => { setEditingFolder(null); setFolderFormOpen(true); }}><FolderPlus />创建第一个文件夹</Button>}
        </div>
      ) : (
        <div className="mt-5 grid min-w-0 gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
          <nav aria-label="网盘文件夹" className="self-start overflow-hidden rounded-lg border bg-card">
            <div className="border-b px-4 py-3 text-xs font-semibold text-muted-foreground">文件夹 · {folders.length}</div>
            <div className="divide-y">
              {folders.map((folder) => (
                <div key={folder.id} className={`flex items-center ${selectedId === folder.id ? "bg-secondary" : "bg-card"}`}>
                  <button type="button" onClick={() => setSelectedId(folder.id)} className="flex min-h-16 min-w-0 flex-1 cursor-pointer items-center gap-3 px-4 py-3 text-left" aria-current={selectedId === folder.id ? "page" : undefined}>
                    <Folder className={`size-5 shrink-0 ${selectedId === folder.id ? "text-primary" : "text-muted-foreground"}`} aria-hidden="true" />
                    <span className="min-w-0"><span className="block truncate text-sm font-semibold">{folder.name}</span><span className="mt-0.5 block text-xs text-muted-foreground">{folder.fileCount} 个文件</span></span>
                  </button>
                  {isAdmin && <Button variant="ghost" size="icon" className="mr-1 shrink-0" aria-label={`设置${folder.name}`} onClick={() => { setEditingFolder(folder); setFolderFormOpen(true); }}><Pencil /></Button>}
                </div>
              ))}
            </div>
          </nav>

          <div className="min-w-0">
            {selectedFolder && (
              <>
                <div className="flex flex-col gap-4 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2"><h3 className="truncate text-base font-bold">{selectedFolder.name}</h3><Badge variant="secondary">{selectedFolder.accessMode === "all" ? "全部学员" : "指定学员"}</Badge></div>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">{selectedFolder.accessMode === "all" ? <Users className="size-4" /> : <LockKeyhole className="size-4" />}{selectedFolder.accessMode === "all" ? "本班学员均可上传和查看文件列表" : isAdmin ? `仅对 ${selectedFolder.allowedUserIds.length} 名学员开放` : "仅对管理员选定的学员开放"}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {isAdmin && <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" aria-label={`删除文件夹${selectedFolder.name}`} onClick={() => setFolderDeleteTarget(selectedFolder)}><Trash2 /></Button>}
                    {canMutate && <Button onClick={() => setUploadOpen(true)}><Upload />上传文件</Button>}
                  </div>
                </div>

                {filesQuery.isLoading ? (
                  <div className="mt-5 space-y-3">{[1, 2, 3].map((item) => <div key={item} className="h-20 animate-pulse rounded-md bg-muted" />)}</div>
                ) : filesQuery.isError ? (
                  <div className="py-14 text-center"><p className="font-semibold">文件列表加载失败</p><p className="mt-2 text-sm text-muted-foreground">{errorMessage(filesQuery.error)}</p><Button className="mt-4" variant="outline" onClick={() => filesQuery.refetch()}>重试</Button></div>
                ) : filesQuery.data?.length ? (
                  <div className="divide-y">
                    {filesQuery.data.map((file) => (
                      <article key={file.id} className="flex min-w-0 flex-col gap-3 py-4 sm:flex-row sm:items-center">
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <FileIcon className="size-6 shrink-0 text-primary" aria-hidden="true" />
                          <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="break-all text-sm font-semibold">{file.fileName}</p>{file.isOwner && <Badge variant="outline">我的上传</Badge>}</div><p className="mt-1 text-xs text-muted-foreground">{file.uploaderName} · {formatFileSize(file.fileSize)} · {formatDate(file.createdAt)}</p></div>
                        </div>
                        <div className="flex min-h-11 flex-wrap items-center gap-1 sm:justify-end">
                          {file.canDownload && <Button variant="ghost" size="sm" onClick={() => download(file.id)} disabled={downloadId === file.id}><Download />{downloadId === file.id ? "准备中…" : "下载"}</Button>}
                          {canMutate && file.canDelete && <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => setFileDeleteTarget(file)}><Trash2 />删除</Button>}
                          {!file.canDownload && !(canMutate && file.canDelete) && <span className="px-3 text-xs text-muted-foreground">仅列表可见</span>}
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="py-16 text-center"><FileIcon className="mx-auto size-8 text-muted-foreground" /><p className="mt-3 text-sm font-semibold">文件夹还是空的</p><p className="mt-1 text-xs text-muted-foreground">{previewAsStudent ? "当前预览按学员可见范围展示，不会上传或删除文件。" : "上传第一个文件，与班级同学共享文件列表。"}</p></div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {isAdmin && folderFormOpen && <DriveFolderDialog key={editingFolder?.id ?? "new"} classId={classId} folder={editingFolder} students={students} open onOpenChange={setFolderFormOpen} />}
      {canMutate && <DriveUploadDialog folderId={selectedId ?? 0} folderName={selectedFolder?.name ?? ""} open={uploadOpen && Boolean(selectedFolder)} onOpenChange={setUploadOpen} />}

      <AlertDialog open={Boolean(folderDeleteTarget)} onOpenChange={(open) => { if (!open) setFolderDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>删除“{folderDeleteTarget?.name}”？</AlertDialogTitle><AlertDialogDescription>文件夹及其中全部学员文件会从网盘和云端永久删除，此操作不可撤销。</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>取消</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => folderDeleteTarget && removeFolder.mutate({ folderId: folderDeleteTarget.id })} disabled={removeFolder.isPending}>{removeFolder.isPending ? "正在删除…" : "确认删除"}</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={Boolean(fileDeleteTarget)} onOpenChange={(open) => { if (!open) setFileDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>删除“{fileDeleteTarget?.fileName}”？</AlertDialogTitle><AlertDialogDescription>文件会从班级网盘和云端永久删除，此操作不可撤销。</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>取消</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => fileDeleteTarget && removeFile.mutate({ fileId: fileDeleteTarget.id })} disabled={removeFile.isPending}>{removeFile.isPending ? "正在删除…" : "确认删除"}</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
