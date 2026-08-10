"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, RefreshCw } from "lucide-react";
import type { MessageItem } from "@/features/messages/api";
import { MessageBubble } from "./message-bubble";
import { MessageComposer } from "./message-composer";

interface MessageThreadProps {
  conversationId: string;
  currentUserId: string;
  initialMessages?: {
    data: MessageItem[];
    meta: { nextCursor: string | null; hasMore: boolean; count: number };
  };
}

const SCROLL_THRESHOLD = 80;

export function MessageThread({ conversationId, currentUserId, initialMessages }: MessageThreadProps) {
  const queryClient = useQueryClient();
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickToBottomRef = useRef(true);
  const prevScrollHeightRef = useRef<number | null>(null);

  const query = useInfiniteQuery({
    queryKey: ["messages", conversationId],
    queryFn: async ({ pageParam }): Promise<{
      data: MessageItem[];
      meta: { nextCursor: string | null; hasMore: boolean; count: number };
    }> => {
      const params = new URLSearchParams();
      if (pageParam) params.set("cursor", pageParam);
      const res = await fetch(`/api/v1/conversations/${conversationId}/messages?${params.toString()}`);
      if (!res.ok) throw new Error(`Messages request failed: ${res.status}`);
      return res.json();
    },
    initialPageParam: null as string | null,
    ...(initialMessages
      ? { initialData: { pages: [initialMessages], pageParams: [null] } }
      : {}),
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? null,
    refetchInterval: 5_000,
    refetchOnWindowFocus: false,
  });

  const messages = useMemo(() => {
    const map = new Map<string, MessageItem>();
    for (const page of query.data?.pages ?? []) {
      for (const m of page.data) map.set(m.id, m);
    }
    return [...map.values()].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }, [query.data]);

  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query;

  const markRead = useCallback(() => {
    fetch(`/api/v1/conversations/${conversationId}/read`, { method: "PUT" })
      .then(() => {
        queryClient.invalidateQueries({ queryKey: ["conversations"] });
      })
      .catch(() => {});
  }, [conversationId, queryClient]);

  // Mark read on mount
  useEffect(() => {
    markRead();
  }, [markRead]);

  // Mark read on new incoming message from other
  const prevNewestIdRef = useRef<string | null>(null);
  useEffect(() => {
    const last = messages[messages.length - 1];
    if (!last) return;
    if (last.id === prevNewestIdRef.current) return;
    prevNewestIdRef.current = last.id;
    if (last.senderId !== currentUserId) {
      markRead();
    }
  }, [messages, currentUserId, markRead]);

  // Scroll to bottom on initial load
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (stickToBottomRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length]);

  // Scroll to bottom on new message if user was at bottom
  const lastMessageId = messages[messages.length - 1]?.id;
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (stickToBottomRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [lastMessageId]);

  // Preserve scroll when loading older messages
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || prevScrollHeightRef.current === null) return;
    const delta = el.scrollHeight - prevScrollHeightRef.current;
    el.scrollTop += delta;
    prevScrollHeightRef.current = null;
  }, [messages.length]);

  function handleScroll() {
    const el = scrollRef.current;
    if (!el) return;
    stickToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < SCROLL_THRESHOLD;
  }

  function loadOlder() {
    const el = scrollRef.current;
    if (!el || !hasNextPage || isFetchingNextPage) return;
    prevScrollHeightRef.current = el.scrollHeight;
    fetchNextPage();
  }

  if (query.isError) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <p className="text-sm text-muted-foreground">Couldn&apos;t load messages.</p>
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
    <div className="flex flex-1 flex-col overflow-hidden">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-4 py-4"
      >
        {hasNextPage && (
          <button
            onClick={loadOlder}
            disabled={isFetchingNextPage}
            className="mx-auto mb-4 flex items-center gap-2 rounded-full border border-border px-4 py-1.5 text-xs font-medium text-muted-foreground hover:bg-accent disabled:opacity-50"
          >
            {isFetchingNextPage ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : null}
            Load older messages
          </button>
        )}

        {messages.length === 0 && !query.isLoading ? (
          <div className="flex h-full items-center justify-center">
            <p className="text-sm text-muted-foreground">No messages yet. Say hello!</p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {messages.map((msg) => (
              <MessageBubble
                key={msg.id}
                message={msg}
                mine={msg.senderId === currentUserId}
              />
            ))}
          </div>
        )}

        {query.isLoading && (
          <div className="flex justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-hidden="true" />
          </div>
        )}
      </div>

      <MessageComposer conversationId={conversationId} />
    </div>
  );
}
