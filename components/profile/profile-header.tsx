"use client";

import Link from "next/link";
import { MapPin, Link as LinkIcon, Calendar, Shield } from "lucide-react";
import { FollowButton } from "./follow-button";
import { EditProfileDialog } from "./edit-profile-dialog";
import { UserModeration } from "@/components/moderation/user-moderation";
import { ReportDialog } from "@/components/moderation/report-dialog";
import { formatCount, formatDate } from "@/lib/utils";
import type { ProfilePublic } from "@/types";
import { useState } from "react";

interface ProfileHeaderProps {
  profile: ProfilePublic;
  isOwnProfile: boolean;
  isFollowing: boolean;
}

export function ProfileHeader({
  profile,
  isOwnProfile,
  isFollowing,
}: ProfileHeaderProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [localProfile, setLocalProfile] = useState(profile);

  const handleSaved = (updates: Partial<ProfilePublic>) => {
    setLocalProfile((prev) => ({ ...prev, ...updates }));
    setIsEditing(false);
  };

  return (
    <>
      {/* Banner */}
      <div className="relative w-full aspect-[3/1] bg-muted overflow-hidden">
        {localProfile.bannerUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- user media is hosted on arbitrary domains (OAuth providers, S3)
          <img
            src={localProfile.bannerUrl}
            alt="Profile banner"
            className="h-full w-full object-cover"
          />
        )}
      </div>

      {/* Profile Info */}
      <div className="px-4 pb-4">
        {/* Avatar & Follow */}
        <div className="flex items-end justify-between -mt-12 mb-3">
          <div className="relative h-32 w-32 rounded-full border-4 border-background bg-muted overflow-hidden">
            {localProfile.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- user media is hosted on arbitrary domains (OAuth providers, S3)
              <img
                src={localProfile.avatarUrl}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="h-full w-full flex items-center justify-center">
                <span className="text-4xl font-bold text-muted-foreground">
                  {localProfile.displayName[0]}
                </span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 mb-2">
            {isOwnProfile ? (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="rounded-full border border-border bg-background px-5 py-2 text-sm font-semibold hover:bg-muted transition-colors"
              >
                Edit profile
              </button>
            ) : (
              <>
                <FollowButton
                  username={localProfile.username}
                  isFollowing={isFollowing}
                  isOwnProfile={isOwnProfile}
                />
                <UserModeration username={localProfile.username} isOwnProfile={false} className="flex items-center gap-1.5" />
                <ReportDialog
                  targetType="USER"
                  targetId={localProfile.userId}
                  className="rounded-full border border-border p-2 text-muted-foreground transition hover:bg-accent hover:text-foreground"
                />
              </>
            )}
          </div>
        </div>

        {/* Name & Verification */}
        <div className="flex items-center gap-1.5">
          <h1 className="text-xl font-bold text-foreground">
            {localProfile.displayName}
          </h1>
          {localProfile.isVerified && (
            <Shield className="h-5 w-5 text-primary fill-primary" />
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          @{localProfile.username}
        </p>

        {/* Bio */}
        {localProfile.bio && (
          <p className="mt-3 text-sm text-foreground whitespace-pre-wrap">
            {localProfile.bio}
          </p>
        )}

        {/* Meta */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-3 text-sm text-muted-foreground">
          {localProfile.location && (
            <span className="flex items-center gap-1">
              <MapPin className="h-4 w-4" />
              {localProfile.location}
            </span>
          )}
          {localProfile.website && (
            <a
              href={localProfile.website}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-primary hover:underline"
            >
              <LinkIcon className="h-4 w-4" />
              {localProfile.website.replace(/^https?:\/\//, "")}
            </a>
          )}
          <span className="flex items-center gap-1">
            <Calendar className="h-4 w-4" />
            Joined {formatDate(localProfile.createdAt)}
          </span>
        </div>

        {/* Stats */}
        <div className="flex items-center gap-4 mt-3 text-sm">
          <Link
            href={`/profile/${localProfile.username}/following`}
            className="hover:underline"
          >
            <span className="font-bold text-foreground">
              {formatCount(localProfile.followingCount)}
            </span>
            <span className="text-muted-foreground ml-1">Following</span>
          </Link>
          <Link
            href={`/profile/${localProfile.username}/followers`}
            className="hover:underline"
          >
            <span className="font-bold text-foreground">
              {formatCount(localProfile.followersCount)}
            </span>
            <span className="text-muted-foreground ml-1">
              {localProfile.followersCount === 1 ? "Follower" : "Followers"}
            </span>
          </Link>
          <span>
            <span className="font-bold text-foreground">
              {formatCount(localProfile.postsCount)}
            </span>
            <span className="text-muted-foreground ml-1">Posts</span>
          </span>
        </div>
      </div>

      {/* Edit Dialog */}
      {isOwnProfile && (
        <EditProfileDialog
          profile={localProfile}
          isOpen={isEditing}
          onClose={() => setIsEditing(false)}
          onSaved={handleSaved}
        />
      )}
    </>
  );
}
