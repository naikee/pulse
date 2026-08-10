"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Loader2, ShieldOff, VolumeX, UserRoundX } from "lucide-react";
import type { ModerationUser } from "@/types";

type ListKind = "blocked" | "muted";

interface PrivacyListsProps {
  initialBlocked: ModerationUser[];
  initialMuted: ModerationUser[];
}

export function PrivacyLists({ initialBlocked, initialMuted }: PrivacyListsProps) {
  const [blocked, setBlocked] = useState(initialBlocked);
  const [muted, setMuted] = useState(initialMuted);
  const [busy, setBusy] = useState<{ kind: ListKind; userId: string } | null>(null);
  const [loadingMore, setLoadingMore] = useState<ListKind | null>(null);
  const cursors = useRef<{ blocked: string | null; muted: string | null }>({
    blocked: null,
    muted: null,
  });

  async function loadMore(kind: ListKind) {
    const cursor = cursors.current[kind];
    if (!cursor || loadingMore) return;
    setLoadingMore(kind);
    try {
      const res = await fetch(`/api/v1/moderation/${kind}?cursor=${cursor}`);
      if (!res.ok) return;
      const json = await res.json();
      const setter = kind === "blocked" ? setBlocked : setMuted;
      setter((prev) => [...prev, ...(json.data ?? [])]);
      cursors.current[kind] = json.meta?.nextCursor ?? null;
    } finally {
      setLoadingMore(null);
    }
  }

  async function remove(kind: ListKind, userId: string, username: string) {
    if (busy) return;
    setBusy({ kind, userId });
    try {
      const res = await fetch(`/api/v1/users/${username}/${kind === "blocked" ? "block" : "mute"}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!res.ok) return;
      const setter = kind === "blocked" ? setBlocked : setMuted;
      setter((prev) => prev.filter((u) => u.userId !== userId));
    } finally {
      setBusy(null);
    }
  }

  useEffect(() => {
    if (cursors.current.blocked) return;
    fetch("/api/v1/moderation/blocked?limit=20")
      .then((r) => r.json())
      .then((json) => {
        if (Array.isArray(json.data)) {
          setBlocked(json.data);
          cursors.current.blocked = json.meta?.nextCursor ?? null;
        }
      })
      .catch(() => {});
    fetch("/api/v1/moderation/muted?limit=20")
      .then((r) => r.json())
      .then((json) => {
        if (Array.isArray(json.data)) {
          setMuted(json.data);
          cursors.current.muted = json.meta?.nextCursor ?? null;
        }
      })
      .catch(() => {});
  }, []);

  const renderList = (kind: ListKind, items: ModerationUser[], label: string) => (
    <section className="rounded-xl border border-border">
      <h2 className="flex items-center gap-2 border-b border-border px-4 py-3 text-sm font-bold">
        {kind === "blocked" ? (
          <ShieldOff className="h-4 w-4 text-red-500" aria-hidden="true" />
        ) : (
          <VolumeX className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        )}
        {label}
        <span className="text-xs font-normal text-muted-foreground">({items.length})</span>
      </h2>
      {items.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">Nothing here.</p>
      ) : (
        <div className="divide-y divide-border">
          {items.map((u) => (
            <div key={u.userId} className="flex items-center gap-3 px-4 py-3">
              {u.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={u.avatarUrl} alt="" className="h-9 w-9 rounded-full object-cover" />
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-muted">
                  <span className="text-xs font-medium text-muted-foreground">{u.displayName[0]}</span>
                </div>
              )}
              <Link href={`/profile/${u.username}`} className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-foreground">{u.displayName}</p>
                <p className="truncate text-xs text-muted-foreground">@{u.username}</p>
              </Link>
              <button
                onClick={() => remove(kind, u.userId, u.username)}
                disabled={busy?.kind === kind && busy.userId === u.userId}
                className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-semibold transition hover:bg-accent disabled:opacity-50"
              >
                {busy?.kind === kind && busy.userId === u.userId ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : kind === "blocked" ? (
                  <UserRoundX className="h-3.5 w-3.5" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )}
                {kind === "blocked" ? "Unblock" : "Unmute"}
              </button>
            </div>
          ))}
        </div>
      )}
      {cursors.current[kind] && (
        <button
          onClick={() => loadMore(kind)}
          disabled={loadingMore === kind}
          className="w-full border-t border-border px-4 py-2.5 text-sm font-semibold text-primary transition hover:bg-accent/50 disabled:opacity-50"
        >
          {loadingMore === kind ? "Loading…" : "Load more"}
        </button>
      )}
    </section>
  );

  return (
    <div className="space-y-6">
      {renderList("blocked", blocked, "Blocked accounts")}
      {renderList("muted", muted, "Muted accounts")}
    </div>
  );
}
