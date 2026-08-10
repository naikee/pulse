"use client";

import { useEffect, useMemo, useRef } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Loader2, RefreshCw } from "lucide-react";
import type { NotificationPage, NotificationItem } from "@/features/notifications/api";
import { NotificationItem as NotificationItemComponent } from "./notification-item";

interface NotificationListProps {
  initialNotifications?: NotificationPage;
}

export function NotificationList({ initialNotifications }: NotificationListProps) {
  const query = useInfiniteQuery({
    queryKey: ["notifications"],
    queryFn: async ({ pageParam }): Promise<NotificationPage> => {
      const params = new URLSearchParams();
      if (pageParam) params.set("cursor", pageParam);
      const res = await fetch(`/api/v1/notifications?${params.toString()}`);
      if (!res.ok) throw new Error(`Notifications request failed: ${res.status}`);
      return res.json();
    },
    initialPageParam: null as string | null,
    ...(initialNotifications
      ? { initialData: { pages: [initialNotifications], pageParams: [null] } }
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

  const notifications = useMemo(() => {
    const map = new Map<string, NotificationItem>();
    for (const page of query.data?.pages ?? []) {
      for (const n of page.data) map.set(n.id, n);
    }
    return [...map.values()];
  }, [query.data]);

  if (query.isError) {
    return (
      <div className="flex flex-col items-center gap-3 px-4 py-16 text-center">
        <p className="text-sm text-muted-foreground">Couldn&apos;t load notifications.</p>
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
      {notifications.length === 0 && !isFetchingNextPage ? (
        <div className="px-4 py-16 text-center">
          <p className="text-sm text-muted-foreground">You&apos;re all caught up!</p>
        </div>
      ) : (
        <div className="divide-y divide-border">
          {notifications.map((n) => (
            <NotificationItemComponent key={n.id} notification={n} />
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
