import { useCallback, useEffect, useRef, useState, type TouchEvent } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Download, Expand, Minimize, Type, ZoomIn, ZoomOut } from "lucide-react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/TextLayer.css";
import "react-pdf/dist/Page/AnnotationLayer.css";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { StudentPreviewBanner } from "@/components/StudentPreviewBanner";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { errorMessage } from "@/lib/format";
import { readPdfProgress, savePdfProgress } from "@/lib/pdfProgress";
import { getSessionToken } from "@/lib/session";
import { isStudentPreview, withStudentPreview, withoutStudentPreview } from "@/lib/studentPreview";
import { trpc } from "@/providers/trpc";

pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
const PDF_OPTIONS = { cMapUrl: "/cmaps/", cMapPacked: true, standardFontDataUrl: "/standard_fonts/" };

export default function PdfReaderPage() {
  const { materialId: rawId } = useParams();
  const materialId = Number(rawId);
  const [searchParams] = useSearchParams();
  const classId = Number(searchParams.get("classId"));
  const navigate = useNavigate();
  const { user } = useCurrentUser();
  const previewAsStudent = isStudentPreview(searchParams, user?.role === "admin");
  const backPath = Number.isInteger(classId) && classId > 0 ? withStudentPreview(`/classes/${classId}?tab=materials`, previewAsStudent) : "/classes";
  const utils = trpc.useUtils();
  const fileQuery = trpc.materials.url.useQuery({ materialId, download: false, asStudent: previewAsStudent }, { enabled: Boolean(user) && Number.isInteger(materialId) && materialId > 0, retry: false, staleTime: 5 * 60_000 });
  const progressQuery = trpc.materials.progress.useQuery({ materialId, asStudent: previewAsStudent }, { enabled: Boolean(user) && Number.isInteger(materialId) && materialId > 0, retry: false, staleTime: 30_000 });
  const saveProgress = trpc.materials.saveProgress.useMutation({
    onSuccess: (data) => {
      utils.materials.progress.setData({ materialId }, { page: data.page, totalPages: data.totalPages, completedAt: data.completedAt, updatedAt: new Date() });
      if (Number.isInteger(classId) && classId > 0) void utils.classes.get.invalidate({ classId });
    },
  });
  const saveProgressRef = useRef(saveProgress.mutate);
  useEffect(() => { saveProgressRef.current = saveProgress.mutate; }, [saveProgress.mutate]);
  const progressReady = progressQuery.isFetched || progressQuery.isError;
  const materialUrl = fileQuery.data?.url;
  const pdfQuery = useQuery({
    queryKey: ["material-pdf-content", materialId, materialUrl],
    enabled: Boolean(materialUrl),
    retry: false,
    staleTime: 5 * 60_000,
    gcTime: 0,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      const token = getSessionToken();
      const response = await fetch(materialUrl!, {
        credentials: "include",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        signal,
      });
      if (!response.ok) {
        if (response.status === 401) throw new Error("登录状态已失效，请重新登录后再阅读");
        if (response.status === 403) {
          const payload = await response.json().catch(() => null) as { error?: string } | null;
          throw new Error(payload?.error || "请先验证培训班访问密码");
        }
        if (response.status === 404) throw new Error("课件不存在，或所属培训班已归档");
        throw new Error(`课件加载失败（${response.status}），请稍后重试`);
      }
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (!bytes.byteLength) throw new Error("课件内容为空，请联系管理员重新上传");
      return { data: bytes };
    },
  });
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageInput, setPageInput] = useState("1");
  const [scale, setScale] = useState(1);
  const [progress, setProgress] = useState(0);
  const [renderError, setRenderError] = useState("");
  const [containerWidth, setContainerWidth] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [manualTextLayer, setManualTextLayer] = useState(false);
  const documentLoadedRef = useRef(false);
  const fallbackTimerRef = useRef<number | null>(null);
  const markMissingTextRef = useRef<() => void>(() => {});
  const containerRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const restoredProgress = useRef(false);
  const restoringToPage = useRef<number | null>(null);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setContainerWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, [fileQuery.data?.url]);

  useEffect(() => {
    if (fallbackTimerRef.current !== null) window.clearTimeout(fallbackTimerRef.current);
    fallbackTimerRef.current = null;
  }, [currentPage, materialId]);

  useEffect(() => {
    if (!fullscreen) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setFullscreen(false); };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [fullscreen]);

  // Reset per-document state when the route points at another material.
  useEffect(() => {
    if (!Number.isInteger(materialId) || materialId <= 0) return;
    restoredProgress.current = false;
    restoringToPage.current = null;
    documentLoadedRef.current = false;
    setNumPages(0);
    setCurrentPage(1);
    setPageInput("1");
    setProgress(0);
    setRenderError("");
  }, [materialId]);

  // Restore the bookmark once both the document and the current user are known.
  useEffect(() => {
    if (restoredProgress.current || numPages <= 0 || !user?.id || !progressReady) return;
    const saved = previewAsStudent ? null : progressQuery.data ? progressQuery.data.page : readPdfProgress(user.id, materialId);
    if (saved && saved > 1) {
      const target = Math.min(saved, numPages);
      restoringToPage.current = target;
      setCurrentPage(target);
    }
    restoredProgress.current = true;
  }, [materialId, numPages, previewAsStudent, progressQuery.data, progressReady, user?.id]);

  // Persist to the database (cross-device) and to localStorage (instant fallback).
  useEffect(() => {
    if (!restoredProgress.current || !numPages) return;
    if (restoringToPage.current !== null) {
      if (currentPage !== restoringToPage.current) return;
      restoringToPage.current = null;
    }
    if (previewAsStudent) return;
    savePdfProgress(user?.id, materialId, currentPage);
    const timeout = window.setTimeout(() => {
      saveProgressRef.current({ materialId, page: currentPage, totalPages: numPages });
    }, 600);
    return () => window.clearTimeout(timeout);
  }, [currentPage, materialId, numPages, previewAsStudent, user?.id]);

  useEffect(() => {
    setPageInput(String(currentPage));
  }, [currentPage]);

  // A new page starts at the top of the viewport rather than at the scroll
  // position left over from the previous page.
  useEffect(() => {
    containerRef.current?.scrollTo({ top: 0, behavior: "auto" });
  }, [currentPage]);

  const previous = useCallback(() => setCurrentPage((page) => Math.max(1, page - 1)), []);
  const next = useCallback(() => setCurrentPage((page) => Math.min(numPages || 1, page + 1)), [numPages]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      if (event.key === "ArrowLeft") { event.preventDefault(); previous(); }
      if (event.key === "ArrowRight") { event.preventDefault(); next(); }
      if (event.key === "+" || event.key === "=") setScale((value) => Math.min(2, value + 0.2));
      if (event.key === "-") setScale((value) => Math.max(0.6, value - 0.2));
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [next, previous]);

  function touchEnd(event: TouchEvent) {
    if (!touchStart.current) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - touchStart.current.x;
    const dy = touch.clientY - touchStart.current.y;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx > 0) previous(); else next();
    }
    touchStart.current = null;
  }

  function toggleFullscreen() {
    setFullscreen((value) => !value);
  }

  // Some WPS/Quartz PDFs contain malformed embedded fonts. PDF.js can draw the
  // page graphics but silently skip some text glyphs. The text layer is still
  // present, so sample the canvas under each span and reveal only the spans
  // whose glyphs are missing from the canvas.
  function markMissingText() {
    const root = pageRef.current;
    if (!root) return;
    const canvas = root.querySelector(".react-pdf__Page__canvas") as HTMLCanvasElement | null;
    const spans = root.querySelectorAll(".react-pdf__Page__textContent span");
    if (!canvas || !spans.length) return;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return;
    const canvasRect = canvas.getBoundingClientRect();
    if (!canvasRect.width || !canvasRect.height) return;
    const scaleX = canvas.width / canvasRect.width;
    const scaleY = canvas.height / canvasRect.height;
    let sampled = 0;
    for (const span of Array.from(spans).slice(0, 400)) {
      if (!span.textContent?.trim()) continue;
      const rect = span.getBoundingClientRect();
      if (rect.width < 3 || rect.height < 3) continue;
      const x = Math.max(0, Math.floor((rect.left - canvasRect.left) * scaleX));
      const y = Math.max(0, Math.floor((rect.top - canvasRect.top) * scaleY));
      const width = Math.min(canvas.width - x, Math.max(1, Math.ceil(rect.width * scaleX)));
      const height = Math.min(canvas.height - y, Math.max(1, Math.ceil(rect.height * scaleY)));
      if (width < 1 || height < 1) continue;
      try {
        const data = context.getImageData(x, y, width, height).data;
        let min = 255;
        let max = 0;
        for (let index = 0; index < data.length; index += 4) {
          const luminance = 0.299 * data[index] + 0.587 * data[index + 1] + 0.114 * data[index + 2];
          if (luminance < min) min = luminance;
          if (luminance > max) max = luminance;
        }
        span.classList.toggle("pdf-text-fallback-visible", max - min <= 28);
        sampled += 1;
      } catch {
        return;
      }
    }
    if (sampled < 4) {
      for (const span of spans) span.classList.remove("pdf-text-fallback-visible");
    }
  }

  markMissingTextRef.current = markMissingText;

  const scheduleMissingTextCheck = useCallback(() => {
    if (fallbackTimerRef.current !== null) window.clearTimeout(fallbackTimerRef.current);
    fallbackTimerRef.current = window.setTimeout(() => {
      markMissingTextRef.current();
      fallbackTimerRef.current = null;
    }, 700);
  }, []);

  async function download() {
    setDownloading(true);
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
      setDownloading(false);
    }
  }

  const sidePadding = containerWidth < 640 ? 16 : 40;
  const pageWidth = Math.max(248, Math.min(1600, (containerWidth || 360) - sidePadding)) * scale;
  const controlClass = "text-slate-700 hover:bg-slate-100 hover:text-slate-950";

  return (
    <div ref={rootRef} className={`flex flex-col overflow-hidden bg-slate-100 text-slate-900 ${fullscreen ? "fixed inset-0 z-[100] h-dvh" : "h-dvh min-h-dvh"}`}>
      <div className="fixed inset-x-0 top-0 z-[110] h-0.5 bg-slate-200" aria-hidden="true">
        <div className="loading-track h-full w-full bg-primary" style={{ transform: `scaleX(${progress})`, opacity: progress >= 1 ? 0 : 1 }} />
      </div>
      {previewAsStudent && <div className="z-20 shrink-0 border-b border-amber-200 bg-white px-2 pt-2 sm:px-4"><StudentPreviewBanner onExit={() => navigate(withoutStudentPreview(Number.isInteger(classId) && classId > 0 ? `/classes/${classId}?tab=materials&preview=student` : "/classes"))} /></div>}
      <header className="z-20 flex min-h-16 shrink-0 items-center gap-1 border-b border-slate-200 bg-white px-2 sm:px-4">
        <Button variant="ghost" size="icon" className={controlClass} onClick={() => navigate(backPath)} aria-label="返回培训课件"><ArrowLeft /></Button>
        <div className="min-w-0 flex-1 px-1">
          <p className="truncate text-sm font-semibold">{fileQuery.data?.fileName ?? "课程资料"}</p>
          <p className="hidden text-xs text-slate-500 sm:block">方向键翻页 · +/- 缩放 · 输入页码跳转</p>
        </div>
        <Button variant="ghost" size="icon" className={controlClass} onClick={() => setScale((value) => Math.max(0.6, value - 0.2))} disabled={scale <= 0.6} aria-label="缩小"><ZoomOut /></Button>
        <span className="hidden min-w-12 text-center text-xs sm:inline">{Math.round(scale * 100)}%</span>
        <Button variant="ghost" size="icon" className={controlClass} onClick={() => setScale((value) => Math.min(2, value + 0.2))} disabled={scale >= 2} aria-label="放大"><ZoomIn /></Button>
        <Button variant="ghost" size="icon" className={controlClass} onClick={download} disabled={downloading} aria-label="下载 PDF"><Download /></Button>
        <Button variant="ghost" size="icon" className={controlClass} onClick={() => setManualTextLayer((value) => !value)} aria-label={manualTextLayer ? "隐藏文字层" : "显示文字层"} title="字体异常时可手动显示文字层"><Type /></Button>
        <Button variant="ghost" size="icon" className={controlClass} onClick={toggleFullscreen} aria-label={fullscreen ? "退出全屏" : "全屏阅读"}>{fullscreen ? <Minimize /> : <Expand />}</Button>
      </header>

      <div
        ref={containerRef}
        className="min-h-0 flex-1 overflow-auto overscroll-contain bg-slate-100 px-2 py-4 sm:px-4"
        onTouchStart={(event) => { touchStart.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }; }}
        onTouchEnd={touchEnd}
      >
        {fileQuery.isLoading || (fileQuery.data && pdfQuery.isLoading) ? (
          <div className="flex h-full flex-col items-center justify-center" role="status"><p className="text-sm">正在安全加载课件…</p><p className="mt-2 text-xs text-slate-500">文件仅在验证登录和班级授权后读取</p></div>
        ) : fileQuery.isError || !fileQuery.data ? (
          <div className="flex h-full flex-col items-center justify-center text-center"><p className="font-semibold">无法打开课件</p><p className="mt-2 max-w-md text-sm text-slate-500">{fileQuery.error ? errorMessage(fileQuery.error) : "文件地址无效"}</p><div className="mt-5 flex gap-2"><Button variant="outline" className="border-slate-300 bg-white text-slate-900 hover:bg-slate-100" onClick={() => fileQuery.refetch()}>重试</Button><Button onClick={() => navigate(backPath)}>返回培训课件</Button></div></div>
        ) : pdfQuery.isError || !pdfQuery.data ? (
          <div className="flex h-full flex-col items-center justify-center text-center"><p className="font-semibold">课件加载失败</p><p className="mt-2 max-w-md text-sm text-slate-500">{pdfQuery.error ? errorMessage(pdfQuery.error) : "未能读取课件内容"}</p><div className="mt-5 flex gap-2"><Button variant="outline" className="border-slate-300 bg-white text-slate-900 hover:bg-slate-100" onClick={() => pdfQuery.refetch()}>重试</Button><Button onClick={() => navigate(backPath)}>返回培训课件</Button></div></div>
        ) : !progressReady ? (
          <div className="flex h-full flex-col items-center justify-center" role="status"><p className="text-sm">正在恢复阅读进度…</p><p className="mt-2 text-xs text-slate-500">从账号中读取上次阅读位置</p></div>
        ) : renderError ? (
          <div className="flex h-full flex-col items-center justify-center text-center"><p className="font-semibold">PDF 解析失败</p><p className="mt-2 max-w-md px-4 text-sm text-slate-500">{renderError}</p><div className="mt-5 flex gap-2"><Button variant="outline" className="border-slate-300 bg-white text-slate-900 hover:bg-slate-100" onClick={() => { setRenderError(""); pdfQuery.refetch(); }}>重新加载</Button><Button onClick={download}>尝试下载阅读</Button></div></div>
        ) : (
          <div className="flex min-h-full justify-center">
            <Document
              file={pdfQuery.data}
              options={PDF_OPTIONS}
              loading={<div className="flex min-h-[50vh] items-center justify-center text-sm" role="status">正在解析 PDF…</div>}
              onLoadProgress={({ loaded, total }: { loaded: number; total: number }) => setProgress(total ? Math.min(0.95, loaded / total) : 0.25)}
              onLoadSuccess={({ numPages: pages }) => {
                setNumPages(pages);
                if (documentLoadedRef.current) {
                  setProgress(1);
                  return;
                }
                documentLoadedRef.current = true;
                const saved = previewAsStudent ? null : progressQuery.data ? progressQuery.data.page : (user?.id ? readPdfProgress(user.id, materialId) : null);
                const target = saved && saved > 1 ? Math.min(saved, pages) : 1;
                restoringToPage.current = target !== 1 ? target : null;
                setCurrentPage(target);
                restoredProgress.current = Boolean(user?.id);
                setProgress(1);
                setRenderError("");
              }}
              onLoadError={(error) => { setRenderError(errorMessage(error)); setProgress(1); }}
              className="flex justify-center"
            >
              <div ref={pageRef} key={currentPage} className={`reader-page ${manualTextLayer ? "reader-text-fallback-all" : ""}`}>
                <Page
                  pageNumber={currentPage}
                  width={pageWidth}
                  onRenderSuccess={scheduleMissingTextCheck}
                  onRenderTextLayerSuccess={scheduleMissingTextCheck}
                  loading={<div className="flex h-96 items-center justify-center bg-[#f4f4f2] text-sm text-[#252a34]">正在渲染第 {currentPage} 页…</div>}
                />
              </div>
            </Document>
          </div>
        )}
      </div>

      <footer className="z-20 flex min-h-20 shrink-0 flex-wrap items-center justify-center gap-2 border-t border-slate-200 bg-white px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-2 sm:gap-4">
        <Button variant="ghost" className={controlClass} onClick={previous} disabled={currentPage <= 1 || !numPages}><ChevronLeft />上一页</Button>
        <form
          className="flex min-h-11 items-center gap-2 rounded-md px-1"
          onSubmit={(event) => {
            event.preventDefault();
            const target = Math.trunc(Number(pageInput));
            if (!Number.isFinite(target)) {
              setPageInput(String(currentPage));
              return;
            }
            const clamped = Math.min(Math.max(1, target), numPages || 1);
            setCurrentPage(clamped);
            setPageInput(String(clamped));
          }}
        >
          <label htmlFor="pdf-page-input" className="sr-only">跳转到页码</label>
          <input
            id="pdf-page-input"
            type="number"
            inputMode="numeric"
            min={1}
            max={numPages || undefined}
            value={pageInput}
            onChange={(event) => setPageInput(event.target.value)}
            className="h-9 w-16 rounded-md border border-slate-300 bg-white px-2 text-center text-sm font-semibold text-slate-900 outline-none focus:border-primary"
            aria-label="跳转到页码"
          />
          <span className="text-xs text-slate-500">/ {numPages || "—"}</span>
        </form>
        <Button variant="ghost" size="sm" className={controlClass} onClick={() => setScale(1)} title="恢复 100% 缩放" aria-label="恢复 100% 缩放">{Math.round(scale * 100)}%</Button>
        <Button variant="ghost" className={controlClass} onClick={next} disabled={currentPage >= numPages || !numPages}>下一页<ChevronRight /></Button>
      </footer>
    </div>
  );
}
