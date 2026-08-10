import { cn } from "@/lib/utils";
import type { FeedPostMedia } from "@/types";

interface PostMediaGridProps {
  media: FeedPostMedia[];
  className?: string;
}

export function PostMediaGrid({ media, className }: PostMediaGridProps) {
  const images = media.filter((m) => m.type === "IMAGE").slice(0, 4);
  if (images.length === 0) return null;

  const gridClass =
    images.length === 1
      ? "grid-cols-1"
      : images.length === 2
        ? "grid-cols-2"
        : "grid-cols-2";

  return (
    <div className={cn("grid gap-1 overflow-hidden rounded-xl", gridClass, className)}>
      {images.map((img) => (
        <div
          key={img.id}
          className={cn(
            "relative overflow-hidden bg-muted",
            images.length === 1 && "aspect-[16/9]",
            images.length > 1 && "aspect-square"
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={img.url}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover"
          />
        </div>
      ))}
    </div>
  );
}
