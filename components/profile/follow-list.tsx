"use client";

import { useState } from "react";
import { UserCard } from "./user-card";
import type { FollowWithFollower, FollowWithFollowing } from "@/types";

interface FollowListProps {
  initialItems: (FollowWithFollower | FollowWithFollowing)[];
  nextCursor: string | null;
  type: "followers" | "following";
  profileUsername: string;
}

export function FollowList({
  initialItems,
  nextCursor: initialCursor,
  type,
  profileUsername,
}: FollowListProps) {
  const [items, setItems] = useState(initialItems);
  const [cursor, setCursor] = useState(initialCursor);
  const [loading, setLoading] = useState(false);

  const loadMore = async () => {
    if (!cursor || loading) return;
    setLoading(true);

    try {
      const res = await fetch(
        `/api/v1/users/${profileUsername}/${type}?cursor=${cursor}`
      );
      if (!res.ok) throw new Error(`Request failed: ${res.status}`);

      const json = await res.json();

      if (json.data) {
        setItems((prev) => [...prev, ...json.data]);
        setCursor(json.meta?.nextCursor ?? null);
      }
    } catch (error) {
      console.error("[FollowList]", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="divide-y divide-border">
      {items.map((item) => {
        const profile =
          type === "followers"
            ? (item as FollowWithFollower).follower
            : (item as FollowWithFollowing).following;
        return (
          <UserCard
            key={item.id}
            profile={{
              ...profile,
              id: profile.username,
              userId: "",
              bio: null,
              website: null,
              location: null,
              avatarUrl: profile.avatarUrl,
              bannerUrl: null,
              isVerified: profile.isVerified,
              isProtected: false,
              followersCount: 0,
              followingCount: 0,
              postsCount: 0,
              likesCount: 0,
              createdAt: new Date(),
            }}
          />
        );
      })}

      {cursor && (
        <div className="p-4 text-center">
          <button
            type="button"
            onClick={loadMore}
            disabled={loading}
            className="text-sm text-primary hover:underline disabled:opacity-50"
          >
            {loading ? "Loading..." : "Load more"}
          </button>
        </div>
      )}

      {items.length === 0 && (
        <div className="py-12 text-center text-sm text-muted-foreground">
          No {type} yet
        </div>
      )}
    </div>
  );
}
