"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import type { FeedPage, FeedPost } from "@/types";
import { useInfiniteFeed } from "@/hooks/use-infinite-feed";
import { PostCard } from "@/components/post/post-card";
import { cn } from "@/lib/utils";

const TABS = [
  { value: "following", label: "Following" },
  { value: "recommended", label: "For you" },
] as const;

interface FeedViewProps {
  initialFeed: FeedPage;
  defaultTab?: (typeof TABS)[number]["value"];
}

export function FeedView({ initialFeed, defaultTab = "following" }: FeedViewProps) {
  const [tab, setTab] = useState<(typeof TABS)[number]["value"]>(defaultTab);
  const initialData = tab === defaultTab ? initialFeed : undefined;
  const query = useInfiniteFeed(tab, initialData);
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

  const posts = useMemo(() => {
    const map = new Map<string, FeedPost>();
    for (const page of query.data?.pages ?? []) {
      for (const post of page.data) map.set(post.id, post);
    }
    return [...map.values()];
  }, [query.data]);

  return (
    <div className="mx-auto max-w-xl border-x border-border">
      <div className="sticky top-0 z-10 border-b border-border bg-background/80 backdrop-blur">
        <h1 className="px-4 pt-3 text-lg font-bold">Home</h1>
        <div role="tablist" aria-label="Feed" className="mt-2 flex">
          {TABS.map((item) => {
            const active = tab === item.value;
            return (
              <button
                key={item.value}
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.value)}
                className={cn(
                  "relative flex-1 px-4 py-3 text-sm font-medium transition",
                  active ? "text-foreground" : "text-muted-foreground hover:bg-accent/50"
                )}
              >
                {item.label}
                {active && (
                  <span className="absolute inset-x-0 bottom-0 mx-auto h-1 w-12 rounded-full bg-primary" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {query.isError ? (
        <div className="flex flex-col items-center gap-3 px-4 py-16 text-center">
          <p className="text-sm text-muted-foreground">Couldn&apos;t load this feed.</p>
          <button
            onClick={() => query.refetch()}
            className="flex items-center gap-2 rounded-full border border-border px-4 py-1.5 text-sm font-semibold hover:bg-accent"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Retry
          </button>
        </div>
      ) : posts.length === 0 ? (
        <div className="px-4 py-16 text-center">
          <h2 className="text-lg font-bold">Nothing here yet</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {tab === "following"
              ? "Follow people to see their posts here."
              : "Engaging posts will appear here as they happen."}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-border">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} />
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
