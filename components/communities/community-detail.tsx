"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Edit3,
  Globe,
  Loader2,
  Lock,
  Pin,
  Plus,
  Shield,
  Trash2,
  UserMinus,
  EyeOff,
} from "lucide-react";
import type { CommunityDetail, CommunityMemberWithProfile, CommunityPin, FeedPost } from "@/types";
import { formatCount } from "@/lib/utils";
import { PostCard } from "@/components/post/post-card";

interface CommunityDetailClientProps {
  community: CommunityDetail;
  initialPosts: { data: FeedPost[]; meta: { nextCursor: string | null; hasMore: boolean; count: number } };
}

type Tab = "posts" | "members" | "rules";

export function CommunityDetailClient({ community, initialPosts }: CommunityDetailClientProps) {
  const [tab, setTab] = useState<Tab>("posts");
  const canModerate = community.isOwner || community.myRole === "ADMIN" || community.myRole === "MODERATOR";

  const postsQuery = useInfiniteQuery({
    queryKey: ["community-posts", community.slug] as const,
    queryFn: async ({ pageParam }): Promise<{ data: FeedPost[]; meta: { nextCursor: string | null; hasMore: boolean; count: number } }> => {
      const params = new URLSearchParams();
      if (pageParam) params.set("cursor", pageParam);
      const res = await fetch(`/api/v1/communities/${community.slug}/posts?${params.toString()}`);
      if (!res.ok) throw new Error(`Posts request failed: ${res.status}`);
      return res.json();
    },
    initialPageParam: null as string | null,
    ...(initialPosts ? { initialData: { pages: [initialPosts], pageParams: [null] } } : {}),
    getNextPageParam: (lastPage) => lastPage.meta?.nextCursor ?? null,
    refetchOnWindowFocus: false,
  });

  return (
    <div>
      {/* Header */}
      <CommunityHeader community={community} />

      {community.isMember && canModerate && <ModControls community={community} />}
      {community.isMember && !canModerate && (
        <div className="border-b border-border bg-muted/30 px-4 py-3 text-center">
          <p className="text-sm text-muted-foreground">
            You are a member of this community{community.myRole ? ` (${community.myRole.toLowerCase()})` : ""}.
          </p>
        </div>
      )}

      {/* Tabs */}
      <div role="tablist" aria-label="Community content" className="flex border-b border-border">
        {(["posts", "members", "rules"] as const).map((t) => {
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
                {t === "posts" ? "Posts" : t === "members" ? "Members" : "Rules"}
              </span>
              {active && (
                <span className="absolute inset-x-0 bottom-0 mx-auto h-1 w-12 rounded-full bg-primary" />
              )}
            </button>
          );
        })}
      </div>

      {tab === "posts" && (
        <PostsTab
          community={community}
          isError={postsQuery.isError}
          isFetchingNextPage={postsQuery.isFetchingNextPage}
          hasNextPage={postsQuery.hasNextPage}
          pages={postsQuery.data?.pages ?? []}
          fetchNextPage={postsQuery.fetchNextPage}
        />
      )}
      {tab === "members" && <MembersTab community={community} />}
      {tab === "rules" && <RulesTab community={community} canModerate={canModerate} />}
    </div>
  );
}

// ─── Header ──────────────────────────────────────────────────────────────────

const VISIBILITY_META = {
  PUBLIC: { label: "Public", icon: Globe, desc: "Anyone can find and join this community" },
  PRIVATE: { label: "Private", icon: Lock, desc: "Membership requires approval" },
  HIDDEN: { label: "Hidden", icon: EyeOff, desc: "Invite only" },
} as const;

function CommunityHeader({ community }: { community: CommunityDetail }) {
  const router = useRouter();
  const [acting, setActing] = useState(false);
  const meta = VISIBILITY_META[community.visibility];
  const Icon = meta.icon;

  async function toggleJoin() {
    if (acting) return;
    setActing(true);
    try {
      const res = await fetch(`/api/v1/communities/${community.slug}/${community.isMember ? "leave" : "join"}`, {
        method: community.isMember ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        toast.error(body?.error?.message ?? "Request failed");
        return;
      }
      toast.success(community.isMember ? "Left community" : "Joined community");
      router.refresh();
    } catch {
      toast.error("Network error");
    } finally {
      setActing(false);
    }
  }

  return (
    <div className="border-b border-border px-4 py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          {community.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={community.avatarUrl} alt="" className="h-16 w-16 rounded-2xl object-cover" />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted">
              <span className="text-2xl font-bold text-muted-foreground">{community.name[0]}</span>
            </div>
          )}
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold">{community.name}</h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                <Icon className="h-3 w-3" aria-hidden="true" />
                {meta.label}
              </span>
            </div>
            <p className="text-sm text-muted-foreground">
              Created by {community.owner.displayName}
            </p>
          </div>
        </div>
        {!community.isOwner && (
          <button
            onClick={toggleJoin}
            disabled={acting}
            className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold transition disabled:opacity-50 ${
              community.isMember
                ? "border border-border hover:bg-accent"
                : "bg-primary text-primary-foreground hover:bg-primary/90"
            }`}
          >
            {acting && <Loader2 className="h-4 w-4 animate-spin" />}
            {community.isMember ? "Leave" : "Join"}
          </button>
        )}
      </div>

      {community.description && (
        <p className="mt-3 text-sm text-muted-foreground">{community.description}</p>
      )}
      <div className="mt-2 flex items-center gap-4 text-xs text-muted-foreground">
        <span>{formatCount(community.memberCount)} members</span>
        <span>{formatCount(community.postCount)} posts</span>
      </div>
    </div>
  );
}

// ─── Mod controls ────────────────────────────────────────────────────────────

function ModControls({ community }: { community: CommunityDetail }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(community.name);
  const [editDesc, setEditDesc] = useState(community.description ?? "");
  const [editVisibility, setEditVisibility] = useState(community.visibility);
  const [saving, setSaving] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editName.trim() || saving) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/communities/${community.slug}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          description: editDesc.trim() || undefined,
          visibility: editVisibility,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        toast.error(body?.error?.message ?? "Failed to update community");
        return;
      }
      toast.success("Community updated");
      setEditing(false);
      router.refresh();
    } catch {
      toast.error("Network error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Delete ${community.name}? This cannot be undone.`)) return;
    const res = await fetch(`/api/v1/communities/${community.slug}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Failed to delete community");
      return;
    }
    toast.success("Community deleted");
    router.push("/communities");
    router.refresh();
  }

  return (
    <div className="border-b border-border bg-muted/30 px-4 py-3">
      {!editing ? (
        <div className="flex items-center gap-2">
          <button
            onClick={() => setEditing(true)}
            className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm font-semibold transition hover:bg-accent"
          >
            <Edit3 className="h-4 w-4" aria-hidden="true" />
            Edit community
          </button>
          {community.isOwner && (
            <button
              onClick={handleDelete}
              className="flex items-center gap-1.5 rounded-full border border-red-200 px-3 py-1.5 text-sm font-semibold text-red-600 transition hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Delete
            </button>
          )}
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-3 rounded-lg border border-border bg-background p-3">
          <div>
            <label htmlFor="edit-community-name" className="mb-1 block text-xs font-medium">Name</label>
            <input
              id="edit-community-name"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              maxLength={100}
              className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div>
            <label htmlFor="edit-community-desc" className="mb-1 block text-xs font-medium">Description</label>
            <textarea
              id="edit-community-desc"
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              maxLength={500}
              rows={2}
              className="w-full resize-none rounded-lg border border-border bg-background px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div className="flex items-center gap-3 text-xs font-medium">
            <span>Visibility</span>
            <div className="flex gap-1.5">
              {(["PUBLIC", "PRIVATE", "HIDDEN"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setEditVisibility(v)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                    editVisibility === v
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:bg-accent"
                  }`}
                >
                  {v[0] + v.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={!editName.trim() || saving}
              className="flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-50"
            >
              {saving && <Loader2 className="h-3 w-3 animate-spin" />}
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

// ─── Posts tab ───────────────────────────────────────────────────────────────

function PostsTab({
  community,
  isError,
  isFetchingNextPage,
  hasNextPage,
  pages,
  fetchNextPage,
}: {
  community: CommunityDetail;
  isError: boolean;
  isFetchingNextPage: boolean;
  hasNextPage: boolean | undefined;
  pages: { data: FeedPost[]; meta: { nextCursor: string | null; hasMore: boolean; count: number } }[];
  fetchNextPage: () => void;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [content, setContent] = useState("");
  const [posting, setPosting] = useState(false);
  const [pinned, setPinned] = useState<CommunityPin[]>([]);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const canModerate = community.isOwner || community.myRole === "ADMIN" || community.myRole === "MODERATOR";

  useEffect(() => {
    fetch(`/api/v1/communities/${community.slug}/pins`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => json && setPinned(json.data.pins ?? []))
      .catch(() => {});
  }, [community.slug]);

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

  async function handlePost(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim() || posting) return;
    setPosting(true);
    try {
      const res = await fetch(`/api/v1/communities/${community.slug}/posts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: content.trim() }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        toast.error(body?.error?.message ?? "Failed to post");
        return;
      }
      setContent("");
      queryClient.invalidateQueries({ queryKey: ["community-posts", community.slug] });
      router.refresh();
    } catch {
      toast.error("Network error");
    } finally {
      setPosting(false);
    }
  }

  async function handlePin(post: FeedPost) {
    const res = await fetch(`/api/v1/communities/${community.slug}/pins`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ postId: post.id }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      toast.error(body?.error?.message ?? "Failed to pin");
      return;
    }
    toast.success("Pinned");
    fetch(`/api/v1/communities/${community.slug}/pins`)
      .then((r) => r.json())
      .then((json) => setPinned(json.data.pins ?? []));
  }

  async function handleUnpin(pinId: string) {
    const res = await fetch(`/api/v1/communities/${community.slug}/pins`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pinId }),
    });
    if (!res.ok) {
      toast.error("Failed to unpin");
      return;
    }
    toast.success("Unpinned");
    fetch(`/api/v1/communities/${community.slug}/pins`)
      .then((r) => r.json())
      .then((json) => setPinned(json.data.pins ?? []));
  }

  return (
    <div>
      {community.isMember && (
        <form onSubmit={handlePost} className="border-b border-border p-4">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            maxLength={1000}
            rows={2}
            placeholder={`Post in ${community.name}…`}
            className="w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary"
          />
          <div className="mt-2 flex justify-end">
            <button
              type="submit"
              disabled={!content.trim() || posting}
              className="flex items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              {posting && <Loader2 className="h-4 w-4 animate-spin" />}
              Post
            </button>
          </div>
        </form>
      )}

      {pinned.length > 0 && (
        <div className="border-b border-border">
          <div className="flex items-center gap-1.5 bg-primary/5 px-4 py-2 text-xs font-semibold text-primary">
            <Pin className="h-3 w-3" aria-hidden="true" />
            Pinned
          </div>
          <div className="divide-y divide-border">
            {pinned.map((pin) => (
              <div key={pin.id} className="relative">
                <PostCard post={pin.post} />
                {canModerate && (
                  <button
                    onClick={() => handleUnpin(pin.id)}
                    className="absolute right-2 top-2 rounded-full border border-border bg-background/80 px-2 py-0.5 text-[11px] font-semibold text-muted-foreground transition hover:bg-accent"
                  >
                    Unpin
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {isError ? (
        <div className="px-4 py-16 text-center text-sm text-muted-foreground">
          Couldn&apos;t load posts.
        </div>
      ) : posts.length === 0 && !isFetchingNextPage ? (
        <div className="px-4 py-16 text-center text-sm text-muted-foreground">
          No posts yet{community.isMember ? " — be the first to post" : ""}.
        </div>
      ) : (
        <div>
          <div className="divide-y divide-border">
            {posts.map((post) => (
              <div key={post.id} className="relative">
                <PostCard post={post} />
                {canModerate && (
                  <button
                    onClick={() => handlePin(post)}
                    className="absolute right-2 top-2 flex items-center gap-1 rounded-full border border-border bg-background/80 px-2 py-0.5 text-[11px] font-semibold text-muted-foreground transition hover:bg-accent"
                  >
                    <Pin className="h-3 w-3" aria-hidden="true" />
                    Pin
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
      )}
    </div>
  );
}

// ─── Members tab ─────────────────────────────────────────────────────────────

function MembersTab({ community }: { community: CommunityDetail }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [members, setMembers] = useState<CommunityMemberWithProfile[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [acting, setActing] = useState<string | null>(null);
  const loadedRef = useRef(false);
  const canModerate = community.isOwner || community.myRole === "ADMIN" || community.myRole === "MODERATOR";

  const load = async (cursorOverride?: string | null) => {
    const params = new URLSearchParams();
    if (cursorOverride ?? cursor) params.set("cursor", cursorOverride ?? cursor!);
    const res = await fetch(`/api/v1/communities/${community.slug}/members?${params.toString()}`);
    if (!res.ok) throw new Error(`Members request failed: ${res.status}`);
    return res.json();
  };

  useEffect(() => {
    if (loadedRef.current) return;
    loadedRef.current = true;
    load(null)
      .then((json) => {
        setMembers(json.data ?? []);
        setCursor(json.meta?.nextCursor ?? null);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadMore() {
    if (!cursor || loading) return;
    setLoading(true);
    try {
      const json = await load(cursor);
      setMembers((prev) => [...prev, ...(json.data ?? [])]);
      setCursor(json.meta?.nextCursor ?? null);
    } catch {
      toast.error("Failed to load members");
    } finally {
      setLoading(false);
    }
  }

  async function changeRole(userId: string, role: string) {
    if (acting) return;
    setActing(userId);
    try {
      const res = await fetch(`/api/v1/communities/${community.slug}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, role }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        toast.error(body?.error?.message ?? "Failed to update role");
        return;
      }
      toast.success("Role updated");
      queryClient.invalidateQueries({ queryKey: ["community-posts", community.slug] });
      router.refresh();
    } catch {
      toast.error("Network error");
    } finally {
      setActing(null);
    }
  }

  async function remove(userId: string) {
    if (acting) return;
    setActing(userId);
    try {
      const res = await fetch(`/api/v1/communities/${community.slug}/members`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        toast.error(body?.error?.message ?? "Failed to remove member");
        return;
      }
      toast.success("Member removed");
      setMembers((prev) => prev.filter((m) => m.userId !== userId));
      router.refresh();
    } catch {
      toast.error("Network error");
    } finally {
      setActing(null);
    }
  }

  return (
    <div>
      <div className="divide-y divide-border">
        {members.map((m) => (
          <div key={m.id} className="flex items-center gap-3 px-4 py-3">
            {m.user.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={m.user.avatarUrl} alt="" className="h-10 w-10 rounded-full object-cover" />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
                <span className="text-sm font-medium text-muted-foreground">{m.user.displayName[0]}</span>
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-sm font-semibold text-foreground">{m.user.displayName}</p>
                {m.role === "ADMIN" && (
                  <Shield className="h-3.5 w-3.5 text-primary" aria-label="Admin" />
                )}
                {m.role === "MODERATOR" && (
                  <Shield className="h-3.5 w-3.5 text-muted-foreground" aria-label="Moderator" />
                )}
              </div>
              <p className="truncate text-sm text-muted-foreground">@{m.user.username}</p>
            </div>
            {canModerate && m.userId !== community.ownerId && (
              <div className="flex items-center gap-1.5">
                {m.role !== "MODERATOR" && (
                  <button
                    onClick={() => changeRole(m.userId, "MODERATOR")}
                    disabled={acting === m.userId}
                    className="rounded-full border border-border px-2 py-1 text-xs font-semibold text-muted-foreground transition hover:bg-accent disabled:opacity-50"
                  >
                    Make mod
                  </button>
                )}
                {m.role !== "MEMBER" && (
                  <button
                    onClick={() => changeRole(m.userId, "MEMBER")}
                    disabled={acting === m.userId}
                    className="rounded-full border border-border px-2 py-1 text-xs font-semibold text-muted-foreground transition hover:bg-accent disabled:opacity-50"
                  >
                    Demote
                  </button>
                )}
                <button
                  onClick={() => remove(m.userId)}
                  disabled={acting === m.userId}
                  className="flex items-center gap-1 rounded-full border border-border px-2 py-1 text-xs font-semibold text-muted-foreground transition hover:bg-accent hover:text-foreground disabled:opacity-50"
                  title="Remove from community"
                >
                  {acting === m.userId ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <UserMinus className="h-3 w-3" />
                  )}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
      {members.length === 0 && !loading && (
        <div className="px-4 py-16 text-center text-sm text-muted-foreground">No members yet.</div>
      )}
      {cursor && (
        <div className="flex justify-center py-4">
          <button
            onClick={loadMore}
            disabled={loading}
            className="flex items-center gap-2 rounded-full border border-border px-4 py-1.5 text-sm font-semibold transition hover:bg-accent disabled:opacity-50"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Load more
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Rules tab ───────────────────────────────────────────────────────────────

function RulesTab({ community, canModerate }: { community: CommunityDetail; canModerate: boolean }) {
  const router = useRouter();
  const [rules, setRules] = useState(community.rules);
  const [text, setText] = useState("");
  const [adding, setAdding] = useState(false);

  async function addRule(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || adding) return;
    setAdding(true);
    try {
      const res = await fetch(`/api/v1/communities/${community.slug}/rules`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text.trim() }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        toast.error(body?.error?.message ?? "Failed to add rule");
        return;
      }
      const { data } = await res.json();
      setRules((prev) => [...prev, data.rule]);
      setText("");
    } catch {
      toast.error("Network error");
    } finally {
      setAdding(false);
    }
  }

  async function deleteRule(ruleId: string) {
    const res = await fetch(`/api/v1/communities/${community.slug}/rules/${ruleId}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Failed to delete rule");
      return;
    }
    setRules((prev) => prev.filter((r) => r.id !== ruleId));
    toast.success("Rule deleted");
    router.refresh();
  }

  return (
    <div>
      {canModerate && (
        <form onSubmit={addRule} className="border-b border-border p-4">
          <div className="flex gap-2">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={300}
              placeholder="Add a rule…"
              className="flex-1 rounded-lg border border-border bg-background px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-primary"
            />
            <button
              type="submit"
              disabled={!text.trim() || adding}
              className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm font-semibold transition hover:bg-accent disabled:opacity-50"
            >
              {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Add
            </button>
          </div>
        </form>
      )}
      {rules.length === 0 ? (
        <div className="px-4 py-16 text-center text-sm text-muted-foreground">
          No rules yet{canModerate ? " — add rules to set expectations." : "."}
        </div>
      ) : (
        <ol className="divide-y divide-border">
          {rules.map((rule, i) => (
            <li key={rule.id} className="flex items-start gap-3 px-4 py-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold text-muted-foreground">
                {i + 1}
              </span>
              <div className="flex-1">
                <p className="text-sm text-foreground">{rule.text}</p>
                {canModerate && (
                  <button
                    onClick={() => deleteRule(rule.id)}
                    className="mt-1 rounded-full border border-border px-2 py-0.5 text-[11px] font-semibold text-muted-foreground transition hover:bg-accent hover:text-red-500"
                  >
                    Delete
                  </button>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
