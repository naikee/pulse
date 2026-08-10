"use client";

import { useState } from "react";
import Link from "next/link";
import { RefreshCw, Shield, TrendingUp } from "lucide-react";
import type { SuggestedUser, TrendingHashtag } from "@/types";
import { formatCount } from "@/lib/utils";
import { FollowButton } from "@/components/profile/follow-button";

interface ExploreViewProps {
  initialHashtags: TrendingHashtag[];
  initialSuggested: SuggestedUser[];
  viewerUsername?: string;
}

export function ExploreView({ initialHashtags, initialSuggested, viewerUsername }: ExploreViewProps) {
  const [hashtags, setHashtags] = useState(initialHashtags);
  const [suggested, setSuggested] = useState(initialSuggested);
  const [loading, setLoading] = useState(false);

  async function refresh() {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/trends");
      if (res.ok) {
        const json = await res.json();
        setHashtags(json.data?.hashtags ?? []);
        setSuggested(json.data?.suggestedUsers ?? []);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6 px-4 py-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-bold text-foreground">
          <TrendingUp className="h-4 w-4 text-primary" aria-hidden="true" />
          Trends for you
        </h2>
        <button
          onClick={refresh}
          disabled={loading}
          className="flex items-center gap-1 rounded-full border border-border px-3 py-1 text-xs font-semibold transition hover:bg-accent disabled:opacity-50"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          Refresh
        </button>
      </div>

      {hashtags.length === 0 ? (
        <p className="text-sm text-muted-foreground">No trends yet — post with hashtags to get started.</p>
      ) : (
        <div className="divide-y divide-border rounded-xl border border-border">
          {hashtags.map((tag, i) => (
            <Link
              key={tag.name}
              href={`/hashtag/${encodeURIComponent(tag.name)}`}
              className="block p-3 transition hover:bg-accent/50"
            >
              <p className="text-xs text-muted-foreground">#{i + 1} · Trending</p>
              <p className="mt-0.5 font-semibold text-primary">#{tag.name}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">{formatCount(tag.postCount)} posts</p>
            </Link>
          ))}
        </div>
      )}

      {suggested.length > 0 && (
        <>
          <h2 className="flex items-center gap-2 text-sm font-bold text-foreground">
            <Shield className="h-4 w-4 text-primary" aria-hidden="true" />
            Who to follow
          </h2>
          <div className="divide-y divide-border rounded-xl border border-border">
            {suggested.map((u) => (
              <div key={u.userId} className="flex items-center gap-3 p-3">
                {u.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={u.avatarUrl} alt="" className="h-10 w-10 rounded-full object-cover" />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
                    <span className="text-sm font-medium text-muted-foreground">{u.displayName[0]}</span>
                  </div>
                )}
                <Link href={`/profile/${u.username}`} className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <p className="truncate text-sm font-semibold text-foreground">{u.displayName}</p>
                    {u.isVerified && <Shield className="h-4 w-4 shrink-0 fill-primary text-primary" />}
                  </div>
                  <p className="truncate text-sm text-muted-foreground">
                    @{u.username} · {formatCount(u.followersCount)} followers
                  </p>
                </Link>
                <FollowButton
                  username={u.username}
                  isFollowing={u.isFollowing}
                  isOwnProfile={viewerUsername === u.username}
                />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
