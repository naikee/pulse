"use client";

import { useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Bookmark, Heart, MessageCircle, Repeat2 } from "lucide-react";
import type { FeedPost } from "@/types";
import { cn, formatCount } from "@/lib/utils";

type Action = "like" | "repost" | "bookmark";

interface PostActionsProps {
  post: FeedPost;
  className?: string;
}

interface CountState {
  active: boolean;
  count: number;
}

export function PostActions({ post, className }: PostActionsProps) {
  const queryClient = useQueryClient();
  const [like, setLike] = useState<CountState>({ active: post.likedByMe, count: post.likeCount });
  const [repost, setRepost] = useState<CountState>({ active: post.repostedByMe, count: post.repostCount });
  const [bookmark, setBookmark] = useState<CountState>({ active: post.bookmarkedByMe, count: post.bookmarkCount });
  const [pending, setPending] = useState<Action | null>(null);

  function invalidateQueries() {
    queryClient.invalidateQueries({ queryKey: ["feed"] });
    queryClient.invalidateQueries({ queryKey: ["post", post.id] });
    queryClient.invalidateQueries({ queryKey: ["replies"] });
    queryClient.invalidateQueries({ queryKey: ["bookmarks"] });
  }

  async function run(action: Action) {
    if (pending) return;
    const current = action === "like" ? like : action === "repost" ? repost : bookmark;
    const optimistic: CountState = {
      active: !current.active,
      count: Math.max(0, current.count + (current.active ? -1 : 1)),
    };
    const setter = action === "like" ? setLike : action === "repost" ? setRepost : setBookmark;

    setter(optimistic);
    setPending(action);

    const rollback = () => setter(current);
    try {
      const res = await fetch(`/api/v1/posts/${post.id}/${action}`, {
        method: optimistic.active ? "POST" : "DELETE",
        headers: { "Content-Type": "application/json" },
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        toast.error(body?.error?.message ?? `Failed to ${action} post`);
        rollback();
        return;
      }
      const { data } = await res.json();
      if (action === "like") setLike({ active: data.active, count: data.likeCount });
      else if (action === "repost") setRepost({ active: data.active, count: data.repostCount });
      else setBookmark({ active: data.active, count: data.bookmarkCount });
      invalidateQueries();
    } catch {
      rollback();
      toast.error("Network error");
    } finally {
      setPending(null);
    }
  }

  return (
    <div
      className={cn(
        "mt-2 flex max-w-md items-center justify-between text-muted-foreground",
        className
      )}
    >
      <Link
        href={`/post/${post.id}`}
        className="flex items-center gap-1.5 rounded-full px-2 py-1 text-xs transition hover:bg-primary/10 hover:text-primary"
        aria-label={`${post.replyCount} replies`}
      >
        <MessageCircle className="h-4 w-4" aria-hidden="true" />
        {formatCount(post.replyCount)}
      </Link>

      <button
        onClick={() => run("repost")}
        disabled={pending !== null}
        className={cn(
          "flex items-center gap-1.5 rounded-full px-2 py-1 text-xs transition hover:bg-green-500/10",
          repost.active ? "text-green-500" : "hover:text-green-500",
          "disabled:opacity-50"
        )}
        aria-label="Repost"
        aria-pressed={repost.active}
      >
        <Repeat2 className="h-4 w-4" aria-hidden="true" />
        {formatCount(repost.count)}
      </button>

      <button
        onClick={() => run("like")}
        disabled={pending !== null}
        className={cn(
          "flex items-center gap-1.5 rounded-full px-2 py-1 text-xs transition hover:bg-red-500/10",
          like.active ? "text-red-500" : "hover:text-red-500",
          "disabled:opacity-50"
        )}
        aria-label="Like"
        aria-pressed={like.active}
      >
        <Heart className={cn("h-4 w-4", like.active && "fill-current")} aria-hidden="true" />
        {formatCount(like.count)}
      </button>

      <button
        onClick={() => run("bookmark")}
        disabled={pending !== null}
        className={cn(
          "flex items-center gap-1.5 rounded-full px-2 py-1 text-xs transition hover:bg-primary/10",
          bookmark.active ? "text-primary" : "hover:text-primary",
          "disabled:opacity-50"
        )}
        aria-label="Bookmark"
        aria-pressed={bookmark.active}
      >
        <Bookmark className={cn("h-4 w-4", bookmark.active && "fill-current")} aria-hidden="true" />
        {formatCount(bookmark.count)}
      </button>
    </div>
  );
}
