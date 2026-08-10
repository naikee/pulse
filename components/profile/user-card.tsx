"use client";

import Link from "next/link";
import { Shield } from "lucide-react";
import { formatCount } from "@/lib/utils";
import type { ProfilePublic } from "@/types";

interface UserCardProps {
  profile: ProfilePublic;
}

export function UserCard({ profile }: UserCardProps) {
  return (
    <Link
      href={`/profile/${profile.username}`}
      className="flex items-center gap-3 rounded-lg p-3 hover:bg-muted transition-colors"
    >
      {/* Avatar */}
      {profile.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- user media is hosted on arbitrary domains (OAuth providers, S3)
        <img
          src={profile.avatarUrl}
          alt=""
          className="h-10 w-10 rounded-full object-cover"
        />
      ) : (
        <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center">
          <span className="text-sm font-medium text-muted-foreground">
            {profile.displayName[0]}
          </span>
        </div>
      )}

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1">
          <span className="font-semibold text-sm text-foreground truncate">
            {profile.displayName}
          </span>
          {profile.isVerified && (
            <Shield className="h-4 w-4 text-primary fill-primary shrink-0" />
          )}
        </div>
        <p className="text-sm text-muted-foreground truncate">
          @{profile.username}
        </p>
      </div>

      {/* Stats */}
      <div className="text-sm text-muted-foreground">
        {formatCount(profile.postsCount)} posts
      </div>
    </Link>
  );
}
