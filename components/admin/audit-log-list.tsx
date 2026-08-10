"use client";

import { useEffect, useMemo, useRef } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Loader2, RefreshCw } from "lucide-react";
import { formatRelativeTime } from "@/lib/utils";
import type { AuditEntry } from "@/features/admin/api";

interface AuditLogListProps {
  initialEntries?: {
    data: AuditEntry[];
    meta: { nextCursor: string | null; hasMore: boolean; count: number };
  };
}

export function AuditLogList({ initialEntries }: AuditLogListProps) {
  const sentinelRef = useRef<HTMLDivElement>(null);

  const query = useInfiniteQuery({
    queryKey: ["admin", "audit"],
    queryFn: async ({ pageParam }): Promise<{ data: AuditEntry[]; meta: { nextCursor: string | null; hasMore: boolean; count: number } }> => {
      const params = new URLSearchParams();
      if (pageParam) params.set("cursor", pageParam);
      const res = await fetch(`/api/v1/admin/audit?${params.toString()}`);
      if (!res.ok) throw new Error(`Audit request failed: ${res.status}`);
      return res.json();
    },
    initialPageParam: null as string | null,
    ...(initialEntries
      ? { initialData: { pages: [initialEntries], pageParams: [null] } }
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

  const entries = useMemo(() => {
    const map = new Map<string, AuditEntry>();
    for (const page of query.data?.pages ?? []) {
      for (const e of page.data) map.set(e.id, e);
    }
    return [...map.values()];
  }, [query.data]);

  if (query.isError) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center">
        <p className="text-sm text-muted-foreground">Couldn&apos;t load audit log.</p>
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

  if (entries.length === 0) {
    return (
      <div className="py-16 text-center">
        <p className="text-sm text-muted-foreground">No audit entries yet.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="overflow-hidden rounded-xl border border-border">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Action</th>
              <th className="px-4 py-2.5 font-semibold">Actor</th>
              <th className="px-4 py-2.5 font-semibold">Target</th>
              <th className="px-4 py-2.5 font-semibold">When</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {entries.map((entry) => (
              <tr key={entry.id}>
                <td className="px-4 py-2.5 font-mono text-xs">{entry.action}</td>
                <td className="px-4 py-2.5 text-xs text-muted-foreground">
                  {entry.actor ? `@${entry.actor.username}` : "system"}
                </td>
                <td className="px-4 py-2.5">
                  <span className="text-xs text-muted-foreground">
                    {entry.entityType ? `${entry.entityType}:${entry.entityId?.slice(0, 8)}` : "—"}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-xs text-muted-foreground">
                  {formatRelativeTime(entry.createdAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {isFetchingNextPage && (
        <div className="flex justify-center py-4">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-hidden="true" />
        </div>
      )}
      <div ref={sentinelRef} aria-hidden="true" className="h-px" />
    </div>
  );
}
