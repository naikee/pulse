"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Edit3,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Trash2,
  UserMinus,
} from "lucide-react";
import type { FeedPost, ListDetail, ListMemberWithProfile } from "@/types";
import { formatCount } from "@/lib/utils";
import { PostCard } from "@/components/post/post-card";

interface ListDetailClientProps {
  list: ListDetail;
}

type Tab = "posts" | "members";

export function ListDetailClient({ list }: ListDetailClientProps) {
  const [tab, setTab] = useState<Tab>("posts");

  const postsQuery = useInfiniteQuery({
    queryKey: ["list-posts", list.id] as const,
    queryFn: async ({ pageParam }): Promise<{ data: FeedPost[]; meta: { nextCursor: string | null; hasMore: boolean; count: number } }> => {
      const params = new URLSearchParams();
      if (pageParam) params.set("cursor", pageParam);
      const res = await fetch(`/api/v1/lists/${list.id}/posts?${params.toString()}`);
      if (!res.ok) throw new Error(`Posts request failed: ${res.status}`);
      return res.json();
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.meta?.nextCursor ?? null,
    refetchOnWindowFocus: false,
  });

  const membersQuery = useInfiniteQuery({
    queryKey: ["list-members", list.id] as const,
    queryFn: async ({ pageParam }): Promise<{ data: ListMemberWithProfile[]; meta: { nextCursor: string | null; hasMore: boolean; count: number } }> => {
      const params = new URLSearchParams();
      if (pageParam) params.set("cursor", pageParam);
      const res = await fetch(`/api/v1/lists/${list.id}/members?${params.toString()}`);
      if (!res.ok) throw new Error(`Members request failed: ${res.status}`);
      return res.json();
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.meta?.nextCursor ?? null,
    refetchOnWindowFocus: false,
  });

  return (
    <div className="mx-auto max-w-xl border-x border-border">
      {/* Header */}
      <div className="border-b border-border px-4 py-4">
        <div className="flex items-center gap-2">
          <h1 className="text-lg font-bold">{list.name}</h1>
          {list.isPrivate && (
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
              <Lock className="h-3 w-3" aria-hidden="true" />
              Private
            </span>
          )}
        </div>
        {list.description && (
          <p className="mt-1 text-sm text-muted-foreground">{list.description}</p>
        )}
        <p className="mt-1 text-xs text-muted-foreground">
          {formatCount(list.memberCount)} members · Created by {list.owner.displayName}
        </p>
      </div>

      {/* Tabs */}
      <div role="tablist" aria-label="List content" className="flex border-b border-border">
        {(["posts", "members"] as const).map((t) => {
          const active = tab === t;
          return (
            <button
              key={t}
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t)}
              className="relative flex-1 px-4 py-3 text-sm font-medium transition hover:bg-accent/50"
            >
              <span className={active ? "text-foreground" : "text-muted-foreground"}>
                {t === "posts" ? "Posts" : "Members"}
              </span>
              {active && (
                <span className="absolute inset-x-0 bottom-0 mx-auto h-1 w-12 rounded-full bg-primary" />
              )}
            </button>
          );
        })}
      </div>

      {/* Owner controls */}
      {list.isOwner && <OwnerControls list={list} />}

      {/* Content */}
      {tab === "posts" ? (
        <PostsTab
          isError={postsQuery.isError}
          isFetchingNextPage={postsQuery.isFetchingNextPage}
          hasNextPage={postsQuery.hasNextPage}
          pages={postsQuery.data?.pages ?? []}
          fetchNextPage={postsQuery.fetchNextPage}
          refetch={postsQuery.refetch}
        />
      ) : (
        <MembersTab
          isError={membersQuery.isError}
          isFetchingNextPage={membersQuery.isFetchingNextPage}
          hasNextPage={membersQuery.hasNextPage}
          pages={membersQuery.data?.pages ?? []}
          fetchNextPage={membersQuery.fetchNextPage}
          refetch={membersQuery.refetch}
          listId={list.id}
          isOwner={list.isOwner}
        />
      )}
    </div>
  );
}

// ─── Owner Controls ──────────────────────────────────────────────────────────

function OwnerControls({ list }: { list: ListDetail }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [addUsername, setAddUsername] = useState("");
  const [addLoading, setAddLoading] = useState(false);

  // Edit state
  const [editName, setEditName] = useState(list.name);
  const [editDescription, setEditDescription] = useState(list.description ?? "");
  const [editPrivate, setEditPrivate] = useState(list.isPrivate);
  const [editSaving, setEditSaving] = useState(false);

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    const username = addUsername.trim();
    if (!username || addLoading) return;
    setAddLoading(true);
    try {
      const userRes = await fetch(`/api/v1/users/${username}`);
      if (!userRes.ok) {
        toast.error("User not found");
        return;
      }
      const { data: { profile } } = await userRes.json();
      const res = await fetch(`/api/v1/lists/${list.id}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: profile.userId }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        toast.error(body?.error?.message ?? "Failed to add member");
        return;
      }
      toast.success(`Added @${username}`);
      setAddUsername("");
      queryClient.invalidateQueries({ queryKey: ["list-members", list.id] });
      router.refresh();
    } catch {
      toast.error("Network error");
    } finally {
      setAddLoading(false);
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editName.trim() || editSaving) return;
    setEditSaving(true);
    try {
      const res = await fetch(`/api/v1/lists/${list.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          description: editDescription.trim() || undefined,
          isPrivate: editPrivate,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        toast.error(body?.error?.message ?? "Failed to update list");
        return;
      }
      toast.success("List updated");
      setEditing(false);
      queryClient.invalidateQueries({ queryKey: ["list-posts", list.id] });
      router.refresh();
    } catch {
      toast.error("Network error");
    } finally {
      setEditSaving(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm("Delete this list? This cannot be undone.")) return;
    const res = await fetch(`/api/v1/lists/${list.id}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Failed to delete list");
      return;
    }
    toast.success("List deleted");
    router.push("/lists");
    router.refresh();
  }

  return (
    <div className="border-b border-border bg-muted/30 px-4 py-4 space-y-4">
      {/* Add member form */}
      <form onSubmit={handleAddMember} className="flex gap-2">
        <input
          value={addUsername}
          onChange={(e) => setAddUsername(e.target.value)}
          placeholder="Add a member by username…"
          className="flex-1 rounded-lg border border-border bg-background px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-primary"
          disabled={addLoading}
        />
        <button
          type="submit"
          disabled={!addUsername.trim() || addLoading}
          className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm font-semibold transition hover:bg-accent disabled:opacity-50"
        >
          {addLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Add
        </button>
      </form>

      {/* Edit / Delete buttons */}
      <div className="flex items-center gap-2">
        {!editing && (
          <>
            <button
              onClick={() => setEditing(true)}
              className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm font-semibold transition hover:bg-accent"
            >
              <Edit3 className="h-4 w-4" aria-hidden="true" />
              Edit list
            </button>
            <button
              onClick={handleDelete}
              className="flex items-center gap-1.5 rounded-full border border-red-200 px-3 py-1.5 text-sm font-semibold text-red-600 transition hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Delete
            </button>
          </>
        )}
      </div>

      {/* Inline edit form */}
      {editing && (
        <form onSubmit={handleSaveEdit} className="space-y-3 rounded-lg border border-border bg-background p-3">
          <div>
            <label htmlFor="edit-list-name" className="mb-1 block text-xs font-medium">Name</label>
            <input
              id="edit-list-name"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              maxLength={100}
              className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div>
            <label htmlFor="edit-list-desc" className="mb-1 block text-xs font-medium">Description</label>
            <textarea
              id="edit-list-desc"
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
              maxLength={300}
              rows={2}
              className="w-full resize-none rounded-lg border border-border bg-background px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <label className="flex items-center justify-between gap-3 text-xs font-medium">
            <span>Private</span>
            <input
              type="checkbox"
              checked={editPrivate}
              onChange={(e) => setEditPrivate(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
          </label>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={!editName.trim() || editSaving}
              className="flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-50"
            >
              {editSaving && <Loader2 className="h-3 w-3 animate-spin" />}
              Save
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:bg-accent"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

// ─── Posts Tab ───────────────────────────────────────────────────────────────

function PostsTab({
  isError,
  isFetchingNextPage,
  hasNextPage,
  pages,
  fetchNextPage,
  refetch,
}: {
  isError: boolean;
  isFetchingNextPage: boolean;
  hasNextPage: boolean | undefined;
  pages: { data: FeedPost[]; meta: { nextCursor: string | null; hasMore: boolean; count: number } }[];
  fetchNextPage: () => void;
  refetch: () => void;
}) {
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

  const posts = (() => {
    const map = new Map<string, FeedPost>();
    for (const page of pages) {
      for (const p of page.data) map.set(p.id, p);
    }
    return [...map.values()];
  })();

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-3 px-4 py-16 text-center">
        <p className="text-sm text-muted-foreground">Couldn&apos;t load posts.</p>
        <button
          onClick={refetch}
          className="flex items-center gap-2 rounded-full border border-border px-4 py-1.5 text-sm font-semibold hover:bg-accent"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Retry
        </button>
      </div>
    );
  }

  if (posts.length === 0 && !isFetchingNextPage) {
    return (
      <div className="px-4 py-16 text-center text-sm text-muted-foreground">
        No posts from list members yet.
      </div>
    );
  }

  return (
    <div>
      <div className="divide-y divide-border">
        {posts.map((post) => (
          <PostCard key={post.id} post={post} />
        ))}
      </div>
      {isFetchingNextPage && (
        <div className="flex justify-center py-6">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-hidden="true" />
        </div>
      )}
      <div ref={sentinelRef} aria-hidden="true" className="h-px" />
    </div>
  );
}

// ─── Members Tab ─────────────────────────────────────────────────────────────

function MembersTab({
  isError,
  isFetchingNextPage,
  hasNextPage,
  pages,
  fetchNextPage,
  refetch,
  listId,
  isOwner,
}: {
  isError: boolean;
  isFetchingNextPage: boolean;
  hasNextPage: boolean | undefined;
  pages: { data: ListMemberWithProfile[]; meta: { nextCursor: string | null; hasMore: boolean; count: number } }[];
  fetchNextPage: () => void;
  refetch: () => void;
  listId: string;
  isOwner: boolean;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [removingId, setRemovingId] = useState<string | null>(null);

  async function handleRemove(userId: string) {
    if (removingId) return;
    setRemovingId(userId);
    try {
      const res = await fetch(`/api/v1/lists/${listId}/members/${userId}`, { method: "DELETE" });
      if (!res.ok) {
        toast.error("Failed to remove member");
        return;
      }
      toast.success("Member removed");
      queryClient.invalidateQueries({ queryKey: ["list-members", listId] });
      router.refresh();
    } catch {
      toast.error("Network error");
    } finally {
      setRemovingId(null);
    }
  }

  const members = (() => {
    const map = new Map<string, ListMemberWithProfile>();
    for (const page of pages) {
      for (const m of page.data) map.set(m.id, m);
    }
    return [...map.values()];
  })();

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

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-3 px-4 py-16 text-center">
        <p className="text-sm text-muted-foreground">Couldn&apos;t load members.</p>
        <button
          onClick={refetch}
          className="flex items-center gap-2 rounded-full border border-border px-4 py-1.5 text-sm font-semibold hover:bg-accent"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Retry
        </button>
      </div>
    );
  }

  if (members.length === 0 && !isFetchingNextPage) {
    return (
      <div className="px-4 py-16 text-center text-sm text-muted-foreground">
        No members yet.
      </div>
    );
  }

  return (
    <div>
      <div className="divide-y divide-border">
        {members.map((m) => (
          <div key={m.id} className="flex items-center gap-3 px-4 py-3">
            {m.user.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={m.user.avatarUrl}
                alt=""
                className="h-10 w-10 rounded-full object-cover"
              />
            ) : (
              <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center">
                <span className="text-sm font-medium text-muted-foreground">
                  {m.user.displayName[0]}
                </span>
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-foreground truncate">{m.user.displayName}</p>
              <p className="text-sm text-muted-foreground truncate">@{m.user.username}</p>
            </div>
            {isOwner && m.userId !== listId && (
              <button
                onClick={() => handleRemove(m.userId)}
                disabled={removingId === m.userId}
                className="flex items-center gap-1 rounded-full border border-border px-2 py-1 text-xs font-semibold text-muted-foreground transition hover:bg-accent hover:text-foreground disabled:opacity-50"
                title="Remove from list"
              >
                {removingId === m.userId ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <UserMinus className="h-3 w-3" />
                )}
              </button>
            )}
          </div>
        ))}
      </div>
      {isFetchingNextPage && (
        <div className="flex justify-center py-6">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-hidden="true" />
        </div>
      )}
      <div ref={sentinelRef} aria-hidden="true" className="h-px" />
    </div>
  );
}
