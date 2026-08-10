"use client";

import { useEffect, useRef } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Loader2, RefreshCw } from "lucide-react";
import type { FeedPost } from "@/types";
import { PostCard } from "@/components/post/post-card";

interface HashtagPostsProps {
  tag: string;
  initialData: { data: FeedPost[]; meta: { nextCursor: string | null; hasMore: boolean; count: number } };
}

export function HashtagPosts({ tag, initialData }: HashtagPostsProps) {
  const query = useInfiniteQuery({
    queryKey: ["hashtag-posts", tag],
    queryFn: async ({ pageParam }): Promise<{ data: FeedPost[]; meta: { nextCursor: string | null; hasMore: boolean; count: number } }> => {
      const params = new URLSearchParams();
      if (pageParam) params.set("cursor", pageParam);
      const res = await fetch(`/api/v1/hashtags/${encodeURIComponent(tag)}/posts?${params.toString()}`);
      if (!res.ok) throw new Error(`Posts request failed: ${res.status}`);
      return res.json();
    },
    initialPageParam: null as string | null,
    initialData: { pages: [initialData], pageParams: [null] },
    getNextPageParam: (lastPage) => lastPage.meta?.nextCursor ?? null,
    refetchOnWindowFocus: false,
  });

  const posts = (() => {
    const map = new Map<string, FeedPost>();
    for (const page of query.data?.pages ?? []) {
      for (const p of page.data) map.set(p.id, p);
    }
    return [...map.values()];
  })();

  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && query.hasNextPage && !query.isFetchingNextPage) {
          query.fetchNextPage();
        }
      },
      { rootMargin: "600px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [query]);

  if (query.isError) {
    return (
      <div className="flex flex-col items-center gap-3 px-4 py-16 text-center">
        <p className="text-sm text-muted-foreground">Couldn&apos;t load posts.</p>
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

  if (posts.length === 0 && !query.isFetchingNextPage) {
    return (
      <div className="px-4 py-16 text-center text-sm text-muted-foreground">
        No posts with #{tag} yet.
      </div>
    );
  }

  return (
    <div>
      <div className="divide-y divide-border">
        {posts.map((post) => (
          <PostCard key={post.id} post={post} />
        ))}
      </div>
      {query.isFetchingNextPage && (
        <div className="flex justify-center py-6">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-hidden="true" />
        </div>
      )}
      <div ref={sentinelRef} aria-hidden="true" className="h-px" />
    </div>
  );
}
