"use client";

import { useEffect, useMemo, useRef } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { Loader2, RefreshCw } from "lucide-react";
import type { ConversationItem } from "@/features/messages/api";
import { ConversationItem as ConversationRow } from "./conversation-item";

interface ConversationListProps {
  initialConversations?: {
    data: ConversationItem[];
    meta: { nextCursor: string | null; hasMore: boolean; count: number };
  };
  className?: string;
}

export function ConversationList({ initialConversations, className }: ConversationListProps) {
  const pathname = usePathname();

  const query = useInfiniteQuery({
    queryKey: ["conversations"],
    queryFn: async ({ pageParam }): Promise<{ data: ConversationItem[]; meta: { nextCursor: string | null; hasMore: boolean; count: number } }> => {
      const params = new URLSearchParams();
      if (pageParam) params.set("cursor", pageParam);
      const res = await fetch(`/api/v1/conversations?${params.toString()}`);
      if (!res.ok) throw new Error(`Conversations request failed: ${res.status}`);
      return res.json();
    },
    initialPageParam: null as string | null,
    ...(initialConversations
      ? { initialData: { pages: [initialConversations], pageParams: [null] } }
      : {}),
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? null,
    refetchInterval: 15_000,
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

  const conversations = useMemo(() => {
    const map = new Map<string, ConversationItem>();
    for (const page of query.data?.pages ?? []) {
      for (const c of page.data) map.set(c.id, c);
    }
    return [...map.values()];
  }, [query.data]);

  if (query.isError) {
    return (
      <div className="flex flex-col items-center gap-3 px-4 py-16 text-center">
        <p className="text-sm text-muted-foreground">Couldn&apos;t load conversations.</p>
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
    <div className={className}>
      {conversations.length === 0 ? (
        <div className="px-4 py-16 text-center">
          <p className="text-sm text-muted-foreground">No conversations yet.</p>
        </div>
      ) : (
        <div className="divide-y divide-border">
          {conversations.map((c) => (
            <ConversationRow
              key={c.id}
              conversation={c}
              active={pathname === `/messages/${c.id}`}
            />
          ))}
        </div>
      )}

      {isFetchingNextPage && (
        <div className="flex justify-center py-4">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-hidden="true" />
        </div>
      )}

      <div ref={sentinelRef} aria-hidden="true" className="h-px" />
    </div>
  );
}
