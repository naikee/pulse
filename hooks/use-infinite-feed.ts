"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import type { FeedPage } from "@/types";

export function useInfiniteFeed(tab: string, initialData?: FeedPage) {
  return useInfiniteQuery({
    queryKey: ["feed", tab],
    initialPageParam: null as string | null,
    ...(initialData
      ? { initialData: { pages: [initialData], pageParams: [null] } }
      : {}),
    queryFn: async ({ pageParam }): Promise<FeedPage> => {
      const params = new URLSearchParams();
      params.set("tab", tab);
      if (pageParam) params.set("cursor", pageParam);
      const res = await fetch(`/api/v1/feeds?${params.toString()}`);
      if (!res.ok) throw new Error(`Feed request failed: ${res.status}`);
      return res.json();
    },
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? null,
    refetchOnWindowFocus: false,
  });
}
