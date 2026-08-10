"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, Eye } from "lucide-react";
import type { FeedPost } from "@/types";
import { PostContent } from "@/components/post/post-content";
import { PostMediaGrid } from "@/components/post/post-media-grid";

const LABELS = {
  SENSITIVE: "Sensitive content",
  NSFW: "Not safe for work",
  SPOILER: "Spoiler",
} as const;

export function SensitiveContent({ post }: { post: FeedPost }) {
  const [revealed, setRevealed] = useState(false);

  if (revealed) {
    return (
      <Link href={`/post/${post.id}`} className="mt-0.5 block">
        {post.content && (
          <PostContent content={post.content} className="text-[15px] leading-relaxed" />
        )}
        {post.media.length > 0 && (
          <PostMediaGrid media={post.media} className="mt-2" />
        )}
      </Link>
    );
  }

  return (
    <button
      onClick={() => setRevealed(true)}
      className="mt-1 flex w-full flex-col items-center gap-1.5 rounded-xl border border-border bg-muted/40 px-4 py-6 text-center transition hover:bg-accent"
    >
      <AlertTriangle className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
      <span className="text-sm font-semibold text-foreground">
        {LABELS[post.sensitiveType ?? "SENSITIVE"]}
      </span>
      <span className="text-xs text-muted-foreground">Tap to reveal</span>
      <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-xs font-semibold">
        <Eye className="h-3 w-3" aria-hidden="true" />
        Show content
      </span>
    </button>
  );
}
