"use client";

import { useState, useTransition } from "react";
import { UserPlus, UserMinus, Loader2 } from "lucide-react";
import { followUser } from "@/actions/profile";
import { cn } from "@/lib/utils";

interface FollowButtonProps {
  username: string;
  isFollowing: boolean;
  isOwnProfile: boolean;
  onFollowChange?: (following: boolean) => void;
}

export function FollowButton({
  username,
  isFollowing: initialFollowing,
  isOwnProfile,
  onFollowChange,
}: FollowButtonProps) {
  const [following, setFollowing] = useState(initialFollowing);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (isOwnProfile) return null;

  const handleClick = () => {
    setError(null);
    startTransition(async () => {
      const result = await followUser(username);
      if (result.success && result.data) {
        setFollowing(result.data.isFollowing);
        onFollowChange?.(result.data.isFollowing);
      } else if (result.error) {
        setError(result.error);
      }
    });
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={handleClick}
        disabled={isPending}
        className={cn(
          "flex items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold transition-colors",
          following
            ? "border border-border bg-background hover:border-destructive/50 hover:text-destructive"
            : "bg-foreground text-background hover:opacity-90"
        )}
      >
        {isPending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : following ? (
          <UserMinus className="h-4 w-4" />
        ) : (
          <UserPlus className="h-4 w-4" />
        )}
        {isPending ? "..." : following ? "Following" : "Follow"}
      </button>
      {error && <span className="text-xs text-destructive">{error}</span>}
    </div>
  );
}
