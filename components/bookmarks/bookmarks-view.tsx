"use client";

import { useEffect, useMemo, useRef } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Loader2, RefreshCw } from "lucide-react";
import type { FeedPost } from "@/types";
import { PostCard } from "@/components/post/post-card";

interface BookmarksViewProps {
  initialBookmarks?: {
    data: FeedPost[];
    meta: { nextCursor: string | null; hasMore: boolean; count: number };
  };
}

export function BookmarksView({ initialBookmarks }: BookmarksViewProps) {
  const sentinelRef = useRef<HTMLDivElement>(null);

  const query = useInfiniteQuery({
    queryKey: ["bookmarks"],
    queryFn: async ({ pageParam }): Promise<{ data: FeedPost[]; meta: { nextCursor: string | null; hasMore: boolean; count: number } }> => {
      const params = new URLSearchParams();
      if (pageParam) params.set("cursor", pageParam);
      const res = await fetch(`/api/v1/bookmarks?${params.toString()}`);
      if (!res.ok) throw new Error(`Bookmarks request failed: ${res.status}`);
      return res.json();
    },
    initialPageParam: null as string | null,
    ...(initialBookmarks
      ? { initialData: { pages: [initialBookmarks], pageParams: [null] } }
      : {}),
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? null,
    refetchOnWindowFocus: false,
  });

  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query;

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

  const posts = useMemo(() => {
    const map = new Map<string, FeedPost>();
    for (const page of query.data?.pages ?? []) {
      for (const p of page.data) map.set(p.id, p);
    }
    return [...map.values()];
  }, [query.data]);

  if (query.isError) {
    return (
      <div className="flex flex-col items-center gap-3 px-4 py-16 text-center">
        <p className="text-sm text-muted-foreground">Couldn&apos;t load bookmarks.</p>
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
      {posts.length === 0 && !isFetchingNextPage ? (
        <div className="px-4 py-16 text-center">
          <p className="text-sm text-muted-foreground">
            You haven&apos;t bookmarked any posts yet. Tap the bookmark icon on a post to save it here.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-border">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      )}

      {isFetchingNextPage && (
        <div className="flex justify-center py-6">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-hidden="true" />
        </div>
      )}

      <div ref={sentinelRef} aria-hidden="true" className="h-px" />
    </div>
  );
}
