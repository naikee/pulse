"use client";

import { useEffect, useMemo, useRef } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Loader2, RefreshCw } from "lucide-react";
import type { FeedPage, FeedPost } from "@/types";
import { PostCard } from "@/components/post/post-card";

interface ReplyListProps {
  postId: string;
  initialReplies?: FeedPage;
}

export function ReplyList({ postId, initialReplies }: ReplyListProps) {
  const query = useInfiniteQuery({
    queryKey: ["replies", postId],
    queryFn: async ({ pageParam }): Promise<FeedPage> => {
      const params = new URLSearchParams();
      if (pageParam) params.set("cursor", pageParam);
      const res = await fetch(`/api/v1/posts/${postId}/replies?${params.toString()}`);
      if (!res.ok) throw new Error(`Replies request failed: ${res.status}`);
      return res.json();
    },
    initialPageParam: null as string | null,
    ...(initialReplies
      ? { initialData: { pages: [initialReplies], pageParams: [null] } }
      : {}),
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? null,
    refetchOnWindowFocus: false,
  });

  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query;
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { rootMargin: "600px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const replies = useMemo(() => {
    const map = new Map<string, FeedPost>();
    for (const page of query.data?.pages ?? []) {
      for (const reply of page.data) map.set(reply.id, reply);
    }
    return [...map.values()];
  }, [query.data]);

  if (query.isError) {
    return (
      <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
        <p className="text-sm text-muted-foreground">Couldn&apos;t load replies.</p>
        <button
          onClick={() => query.refetch()}
          className="flex items-center gap-2 rounded-full border border-border px-4 py-1.5 text-sm font-semibold hover:bg-accent"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Retry
        </button>
      </div>
    );
  }

  return (
    <div>
      {replies.length === 0 && !query.isFetchingNextPage ? (
        <p className="px-4 py-12 text-center text-sm text-muted-foreground">
          No replies yet — start the conversation.
        </p>
      ) : (
        <div className="divide-y divide-border">
          {replies.map((reply) => (
            <PostCard key={reply.id} post={reply} />
          ))}
        </div>
      )}

      {query.isFetchingNextPage && (
        <div className="flex justify-center py-6">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-hidden="true" />
        </div>
      )}

      <div ref={sentinelRef} aria-hidden="true" className="h-px" />
    </div>
  );
}
