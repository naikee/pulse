"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, RefreshCw, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AdminUser } from "@/features/admin/api";
import { AdminUserItem } from "./user-item";

interface AdminUserListProps {
  initialUsers?: {
    data: AdminUser[];
    meta: { nextCursor: string | null; hasMore: boolean; count: number };
  };
}

const ROLE_OPTIONS = ["USER", "MODERATOR", "ADMIN"] as const;

export function AdminUserList({ initialUsers }: AdminUserListProps) {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [banTarget, setBanTarget] = useState<AdminUser | null>(null);
  const [banReason, setBanReason] = useState("");
  const [banDays, setBanDays] = useState("");
  const queryClient = useQueryClient();
  const sentinelRef = useRef<HTMLDivElement>(null);

  const listQuery = useInfiniteQuery({
    queryKey: ["admin", "users", query],
    queryFn: async ({ pageParam }): Promise<{ data: AdminUser[]; meta: { nextCursor: string | null; hasMore: boolean; count: number } }> => {
      const params = new URLSearchParams();
      if (query) params.set("q", query);
      if (pageParam) params.set("cursor", pageParam);
      const res = await fetch(`/api/v1/admin/users?${params.toString()}`);
      if (!res.ok) throw new Error(`Users request failed: ${res.status}`);
      return res.json();
    },
    initialPageParam: null as string | null,
    ...(initialUsers
      ? { initialData: { pages: [initialUsers], pageParams: [null] } }
      : {}),
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? null,
    refetchOnWindowFocus: false,
  });

  const { hasNextPage, isFetchingNextPage, fetchNextPage } = listQuery;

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

  const users = useMemo(() => {
    const map = new Map<string, AdminUser>();
    for (const page of listQuery.data?.pages ?? []) {
      for (const u of page.data) map.set(u.id, u);
    }
    return [...map.values()];
  }, [listQuery.data]);

  function submitSearch() {
    setQuery(search.trim());
    listQuery.refetch();
  }

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
    queryClient.invalidateQueries({ queryKey: ["admin", "stats"] });
  };

  const banMutation = useMutation({
    mutationFn: async ({ id, reason, days }: { id: string; reason: string; days?: number }) => {
      const res = await fetch(`/api/v1/admin/users/${id}/ban`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason, ...(days ? { durationDays: days } : {}) }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error?.message ?? "Failed to ban user");
      }
    },
    onSuccess: () => {
      toast.success("User banned");
      setBanTarget(null);
      setBanReason("");
      setBanDays("");
      invalidate();
    },
    onError: (error) => toast.error(error.message),
  });

  const unbanMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/v1/admin/users/${id}/ban`, { method: "DELETE" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error?.message ?? "Failed to unban user");
      }
    },
    onSuccess: () => {
      toast.success("User unbanned");
      invalidate();
    },
    onError: (error) => toast.error(error.message),
  });

  const roleMutation = useMutation({
    mutationFn: async ({ id, role }: { id: string; role: string }) => {
      const res = await fetch(`/api/v1/admin/users/${id}/role`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error?.message ?? "Failed to update role");
      }
    },
    onSuccess: () => {
      toast.success("Role updated");
      invalidate();
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <div>
      <div className="mb-4 flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submitSearch()}
            placeholder="Search by name, email, or username..."
            className="h-10 w-full rounded-xl border border-border bg-background pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <button
          onClick={submitSearch}
          className="h-10 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          Search
        </button>
      </div>

      {listQuery.isError && (
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <p className="text-sm text-muted-foreground">Couldn&apos;t load users.</p>
          <button
            onClick={() => listQuery.refetch()}
            className="flex items-center gap-2 rounded-full border border-border px-4 py-1.5 text-sm font-semibold hover:bg-accent"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {!listQuery.isError && users.length === 0 && (
        <div className="py-16 text-center">
          <p className="text-sm text-muted-foreground">No users found.</p>
        </div>
      )}

      {!listQuery.isError && users.length > 0 && (
        <div className="flex flex-col gap-3">
          {users.map((user) => (
            <AdminUserItem
              key={user.id}
              user={user}
              actions={
                <div className="flex flex-col items-end gap-1.5">
                  {!user.banned ? (
                    <button
                      onClick={() => setBanTarget(user)}
                      className="rounded-lg bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-500/20 dark:text-red-400"
                    >
                      Ban
                    </button>
                  ) : (
                    <button
                      onClick={() => unbanMutation.mutate(user.id)}
                      disabled={unbanMutation.isPending}
                      className="rounded-lg bg-green-500/10 px-3 py-1.5 text-xs font-semibold text-green-600 hover:bg-green-500/20 disabled:opacity-50 dark:text-green-400"
                    >
                      Unban
                    </button>
                  )}
                  <select
                    value={user.role}
                    onChange={(e) => roleMutation.mutate({ id: user.id, role: e.target.value })}
                    disabled={roleMutation.isPending}
                    className="h-8 rounded-lg border border-border bg-background px-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-ring"
                    aria-label={`Change role for ${user.profile?.username ?? user.id}`}
                  >
                    {ROLE_OPTIONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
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

      {banTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-5">
            <h2 className="text-base font-bold">Ban {banTarget.profile?.username ?? banTarget.email ?? "user"}</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {banTarget.role === "ADMIN" ? "Warning: banning an administrator." : "The user will be unable to log in."}
            </p>
            <div className="mt-4 flex flex-col gap-3">
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Reason
                <input
                  value={banReason}
                  onChange={(e) => setBanReason(e.target.value)}
                  placeholder="Why is this user being banned?"
                  className="h-10 rounded-lg border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Duration (optional)
                <select
                  value={banDays}
                  onChange={(e) => setBanDays(e.target.value)}
                  className="h-10 rounded-lg border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">Permanent</option>
                  <option value="1">1 day</option>
                  <option value="7">7 days</option>
                  <option value="30">30 days</option>
                  <option value="365">1 year</option>
                </select>
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => {
                  setBanTarget(null);
                  setBanReason("");
                  setBanDays("");
                }}
                className="rounded-lg border border-border px-4 py-2 text-sm font-semibold hover:bg-accent"
              >
                Cancel
              </button>
              <button
                onClick={() =>
                  banMutation.mutate({
                    id: banTarget.id,
                    reason: banReason.trim() || "Banned by admin",
                    ...(banDays ? { days: Number(banDays) } : {}),
                  })
                }
                disabled={banMutation.isPending || !banReason.trim()}
                className={cn(
                  "rounded-lg px-4 py-2 text-sm font-semibold text-white",
                  banReason.trim() ? "bg-red-600 hover:bg-red-700" : "bg-red-600/40",
                  "disabled:cursor-not-allowed"
                )}
              >
                {banMutation.isPending ? "Banning..." : "Ban User"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
