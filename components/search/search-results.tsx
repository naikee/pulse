"use client";

import Link from "next/link";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Loader2, RefreshCw, Shield } from "lucide-react";
import type { FeedPost, SearchHashtag, SearchUser } from "@/types";
import { formatCount, formatRelativeTime } from "@/lib/utils";
import { PostCard } from "@/components/post/post-card";
import { FollowButton } from "@/components/profile/follow-button";

type SearchType = "posts" | "users" | "hashtags" | "media";

interface SearchPageData {
  data: unknown[];
  meta: { nextCursor: string | null; hasMore: boolean; count: number; type: string };
}

interface SearchResultsProps {
  query: string;
  type: SearchType;
  initialData: SearchPageData;
  viewerUsername?: string;
}

export function SearchResults({ query, type, initialData, viewerUsername }: SearchResultsProps) {
  const resultsQuery = useInfiniteQuery<SearchPageData>({
    queryKey: ["search", type, query],
    queryFn: async ({ pageParam }) => {
      const params = new URLSearchParams({ q: query, type, limit: "20" });
      if (pageParam) params.set("cursor", String(pageParam));
      const res = await fetch(`/api/v1/search?${params.toString()}`);
      if (!res.ok) throw new Error(`Search request failed: ${res.status}`);
      return res.json();
    },
    initialPageParam: null as string | null,
    initialData: { pages: [initialData], pageParams: [null] },
    getNextPageParam: (lastPage) => lastPage.meta?.nextCursor ?? null,
    refetchOnWindowFocus: false,
  });

  const items = (resultsQuery.data?.pages ?? []).flatMap((page) => page.data ?? []);

  if (resultsQuery.isError) {
    return (
      <div className="flex flex-col items-center gap-3 px-4 py-16 text-center">
        <p className="text-sm text-muted-foreground">Couldn&apos;t load results.</p>
        <button
          onClick={() => resultsQuery.refetch()}
          className="flex items-center gap-2 rounded-full border border-border px-4 py-1.5 text-sm font-semibold hover:bg-accent"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Retry
        </button>
      </div>
    );
  }

  if (items.length === 0 && !resultsQuery.isFetchingNextPage) {
    return (
      <div className="px-4 py-16 text-center text-sm text-muted-foreground">
        No results for “{query}”.
      </div>
    );
  }

  return (
    <div>
      {type === "hashtags" ? (
        <HashtagRows items={items as unknown[]} />
      ) : type === "users" ? (
        <UserRows items={items as unknown[]} viewerUsername={viewerUsername} />
      ) : (
        <PostRows items={items as unknown[]} />
      )}
      {resultsQuery.isFetchingNextPage && (
        <div className="flex justify-center py-6">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-hidden="true" />
        </div>
      )}
      {resultsQuery.hasNextPage && (
        <div className="flex justify-center py-4">
          <button
            onClick={() => resultsQuery.fetchNextPage()}
            disabled={resultsQuery.isFetchingNextPage}
            className="rounded-full border border-border px-4 py-1.5 text-sm font-semibold transition hover:bg-accent disabled:opacity-50"
          >
            Load more
          </button>
        </div>
      )}
    </div>
  );
}

function HashtagRows({ items }: { items: unknown[] }) {
  return (
    <div className="divide-y divide-border">
      {items.map((item) => {
        const h = item as SearchHashtag;
        return (
          <Link key={h.name} href={`/hashtag/${encodeURIComponent(h.name)}`} className="block p-4 transition hover:bg-accent/50">
            <p className="font-semibold text-primary">#{h.name}</p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {formatCount(h.postCount)} posts · Last used {formatRelativeTime(h.lastUsedAt)}
            </p>
          </Link>
        );
      })}
    </div>
  );
}

function UserRows({ items, viewerUsername }: { items: unknown[]; viewerUsername?: string }) {
  return (
    <div className="divide-y divide-border">
      {items.map((item) => {
        const u = item as SearchUser;
        return (
          <div key={u.userId} className="flex items-center gap-3 px-4 py-3">
            {u.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={u.avatarUrl} alt="" className="h-10 w-10 rounded-full object-cover" />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
                <span className="text-sm font-medium text-muted-foreground">{u.displayName[0]}</span>
              </div>
            )}
            <Link href={`/profile/${u.username}`} className="min-w-0 flex-1">
              <div className="flex items-center gap-1">
                <p className="truncate text-sm font-semibold text-foreground">{u.displayName}</p>
                {u.isVerified && <Shield className="h-4 w-4 shrink-0 fill-primary text-primary" />}
              </div>
              <p className="truncate text-sm text-muted-foreground">
                @{u.username} · {formatCount(u.followersCount)} followers
              </p>
            </Link>
            <FollowButton
              username={u.username}
              isFollowing={u.isFollowing}
              isOwnProfile={viewerUsername === u.username}
            />
          </div>
        );
      })}
    </div>
  );
}

function PostRows({ items }: { items: unknown[] }) {
  return (
    <div className="divide-y divide-border">
      {items.map((item) => {
        const post = item as FeedPost;
        return <PostCard key={post.id} post={post} />;
      })}
    </div>
  );
}
