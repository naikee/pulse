"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import type { VerificationItem } from "@/features/admin/api";
import { AdminVerificationItem } from "./verification-item";

type StatusFilter = "ALL" | "PENDING" | "APPROVED" | "REJECTED";

const FILTERS: StatusFilter[] = ["ALL", "PENDING", "APPROVED", "REJECTED"];

interface AdminVerificationListProps {
  initialVerifications?: {
    data: VerificationItem[];
    meta: { nextCursor: string | null; hasMore: boolean; count: number };
  };
}

export function AdminVerificationList({ initialVerifications }: AdminVerificationListProps) {
  const [status, setStatus] = useState<StatusFilter>("PENDING");
  const queryClient = useQueryClient();
  const sentinelRef = useRef<HTMLDivElement>(null);

  const query = useInfiniteQuery({
    queryKey: ["admin", "verifications", status],
    queryFn: async ({ pageParam }): Promise<{ data: VerificationItem[]; meta: { nextCursor: string | null; hasMore: boolean; count: number } }> => {
      const params = new URLSearchParams();
      if (status !== "ALL") params.set("status", status);
      if (pageParam) params.set("cursor", pageParam);
      const res = await fetch(`/api/v1/admin/verifications?${params.toString()}`);
      if (!res.ok) throw new Error(`Verifications request failed: ${res.status}`);
      return res.json();
    },
    initialPageParam: null as string | null,
    ...(initialVerifications
      ? { initialData: { pages: [initialVerifications], pageParams: [null] } }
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

  const verifications = useMemo(() => {
    const map = new Map<string, VerificationItem>();
    for (const page of query.data?.pages ?? []) {
      for (const v of page.data) map.set(v.id, v);
    }
    return [...map.values()];
  }, [query.data]);

  const reviewMutation = useMutation({
    mutationFn: async ({ id, status: s }: { id: string; status: "APPROVED" | "REJECTED" }) => {
      const res = await fetch(`/api/v1/admin/verifications/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: s }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error?.message ?? "Failed to review request");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "verifications"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "stats"] });
      toast.success("Request reviewed");
    },
    onError: (error) => toast.error(error.message),
  });

  function handleFilter(f: StatusFilter) {
    setStatus(f);
    queryClient.invalidateQueries({ queryKey: ["admin", "verifications", f] });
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
          <p className="text-sm text-muted-foreground">Couldn&apos;t load verification requests.</p>
          <button
            onClick={() => query.refetch()}
            className="flex items-center gap-2 rounded-full border border-border px-4 py-1.5 text-sm font-semibold hover:bg-accent"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {!query.isError && verifications.length === 0 && (
        <div className="py-16 text-center">
          <p className="text-sm text-muted-foreground">
            No {status !== "ALL" ? `${status.toLowerCase()} ` : ""}requests.
          </p>
        </div>
      )}

      {!query.isError && verifications.length > 0 && (
        <div className="flex flex-col gap-3">
          {verifications.map((v) => (
            <AdminVerificationItem
              key={v.id}
              request={v}
              actions={
                v.status === "PENDING" ? (
                  <div className="flex flex-col gap-1.5">
                    <button
                      onClick={() => reviewMutation.mutate({ id: v.id, status: "APPROVED" })}
                      disabled={reviewMutation.isPending}
                      className="rounded-lg bg-green-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => reviewMutation.mutate({ id: v.id, status: "REJECTED" })}
                      disabled={reviewMutation.isPending}
                      className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                    >
                      Reject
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
