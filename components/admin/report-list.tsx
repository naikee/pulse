"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ReportItem } from "@/features/admin/api";
import { AdminReportItem } from "./report-item";

type StatusFilter = "ALL" | "PENDING" | "REVIEWING" | "ACTIONED" | "DISMISSED";

const FILTERS: StatusFilter[] = ["ALL", "PENDING", "REVIEWING", "ACTIONED", "DISMISSED"];

interface AdminReportListProps {
  initialReports?: {
    data: ReportItem[];
    meta: { nextCursor: string | null; hasMore: boolean; count: number };
  };
}

export function AdminReportList({ initialReports }: AdminReportListProps) {
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const queryClient = useQueryClient();
  const sentinelRef = useRef<HTMLDivElement>(null);

  const query = useInfiniteQuery({
    queryKey: ["admin", "reports", status],
    queryFn: async ({ pageParam }): Promise<{ data: ReportItem[]; meta: { nextCursor: string | null; hasMore: boolean; count: number } }> => {
      const params = new URLSearchParams();
      if (status !== "ALL") params.set("status", status);
      if (pageParam) params.set("cursor", pageParam);
      const res = await fetch(`/api/v1/admin/reports?${params.toString()}`);
      if (!res.ok) throw new Error(`Reports request failed: ${res.status}`);
      return res.json();
    },
    initialPageParam: null as string | null,
    ...(initialReports
      ? { initialData: { pages: [initialReports], pageParams: [null] } }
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

  const reports = useMemo(() => {
    const map = new Map<string, ReportItem>();
    for (const page of query.data?.pages ?? []) {
      for (const r of page.data) map.set(r.id, r);
    }
    return [...map.values()];
  }, [query.data]);

  const resolveMutation = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: "ACTIONED" | "DISMISSED" | "REVIEWING" }) => {
      const res = await fetch(`/api/v1/admin/reports/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: action }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error?.message ?? "Failed to update report");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "reports"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "stats"] });
      toast.success("Report updated");
    },
    onError: (error) => toast.error(error.message),
  });

  function handleFilter(f: StatusFilter) {
    setStatus(f);
    queryClient.invalidateQueries({ queryKey: ["admin", "reports", f] });
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => handleFilter(f)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-semibold transition",
              status === f
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-muted-foreground hover:bg-accent"
            )}
          >
            {f}
          </button>
        ))}
      </div>

      {query.isError && (
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <p className="text-sm text-muted-foreground">Couldn&apos;t load reports.</p>
          <button
            onClick={() => query.refetch()}
            className="flex items-center gap-2 rounded-full border border-border px-4 py-1.5 text-sm font-semibold hover:bg-accent"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {!query.isError && reports.length === 0 && (
        <div className="py-16 text-center">
          <p className="text-sm text-muted-foreground">No reports{status !== "ALL" ? ` with status ${status}` : ""}.</p>
        </div>
      )}

      {!query.isError && reports.length > 0 && (
        <div className="flex flex-col gap-3">
          {reports.map((report) => (
            <AdminReportItem
              key={report.id}
              report={report}
              actions={
                report.status === "PENDING" || report.status === "REVIEWING" ? (
                  <div className="flex flex-col gap-1.5">
                    <button
                      onClick={() => resolveMutation.mutate({ id: report.id, action: "ACTIONED" })}
                      disabled={resolveMutation.isPending}
                      className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                    >
                      Resolve
                    </button>
                    <button
                      onClick={() => resolveMutation.mutate({ id: report.id, action: "DISMISSED" })}
                      disabled={resolveMutation.isPending}
                      className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-accent disabled:opacity-50"
                    >
                      Dismiss
                    </button>
                  </div>
                ) : undefined
              }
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
