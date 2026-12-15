import { ExternalLink } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

export type PreviewImage = {
  src: string;
  alt: string;
  caption: string;
};

/**
 * 案例引导图的大图预览。
 *
 * 宽度取视口 80%（移动端接近全宽），图片本身限制在 80vw × 80vh 内并保持
 * 原始比例，避免截图被缩小或出现滚动条；同时提供“查看原图”入口，
 * 方便学员在新标签页里放大查看细节。
 */
export function ImagePreviewDialog({
  image,
  onClose,
}: {
  image: PreviewImage | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={Boolean(image)} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="w-[calc(100vw-1.5rem)] max-w-[calc(100vw-1.5rem)] gap-2 p-2 sm:w-[80vw] sm:max-w-[80vw] sm:p-3">
        {image && (
          <>
            <DialogTitle className="sr-only">{image.caption}</DialogTitle>
            <DialogDescription className="sr-only">{image.alt}</DialogDescription>
            <div className="flex max-h-[80vh] items-center justify-center overflow-hidden rounded-md bg-muted/30">
              <img
                src={image.src}
                alt={image.alt}
                className="max-h-[80vh] w-auto max-w-full object-contain"
              />
            </div>
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-1 pb-1 text-center text-xs leading-5 text-muted-foreground">
              <span>{image.caption}</span>
              <a
                href={image.src}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
              >
                查看原图
                <ExternalLink className="size-3" />
              </a>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
