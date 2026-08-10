import { db } from "@/server/db/prisma";
import type { ProfilePublic, FollowWithFollowing, FollowWithFollower, PaginatedResult } from "@/types";
import type { Prisma } from "@prisma/client";
import { encodeCursor, requireValidCursor } from "@/lib/api";

export async function getProfileByUsername(username: string): Promise<ProfilePublic | null> {
  const profile = await db.profile.findUnique({
    where: { username: username.toLowerCase() },
    select: {
      id: true,
      userId: true,
      username: true,
      displayName: true,
      bio: true,
      website: true,
      location: true,
      avatarUrl: true,
      bannerUrl: true,
      isVerified: true,
      isProtected: true,
      followersCount: true,
      followingCount: true,
      postsCount: true,
      likesCount: true,
      createdAt: true,
    },
  });
  return profile;
}

export async function isFollowing(followerId: string, followingId: string): Promise<boolean> {
  const follow = await db.follow.findUnique({
    where: { followerId_followingId: { followerId, followingId } },
  });
  return !!follow;
}

export async function isBlocked(blockerId: string, blockedId: string): Promise<boolean> {
  const block = await db.block.findUnique({
    where: { blockerId_blockedId: { blockerId, blockedId } },
  });
  return !!block;
}

export async function getFollowers(
  profileId: string,
  cursor?: string,
  limit = 20
): Promise<PaginatedResult<FollowWithFollower>> {
  const where: Prisma.FollowWhereInput = {
    followingId: profileId,
  };

  if (cursor) {
    where.createdAt = { lt: requireValidCursor(cursor) };
  }

  const items = await db.follow.findMany({
    where,
    take: limit + 1,
    orderBy: { createdAt: "desc" },
    include: {
      follower: {
        include: { profile: true },
      },
    },
  });

  const hasMore = items.length > limit;
  const sliced = items.slice(0, limit);

  const mapped: FollowWithFollower[] = sliced.map((item) => ({
    id: item.id,
    followerId: item.followerId,
    followingId: item.followingId,
    createdAt: item.createdAt,
    follower: {
      username: item.follower.profile?.username ?? "unknown",
      displayName: item.follower.profile?.displayName ?? item.follower.name ?? "User",
      avatarUrl: item.follower.profile?.avatarUrl ?? null,
      isVerified: item.follower.profile?.isVerified ?? false,
    },
  }));

  return {
    items: mapped,
    hasMore,
    nextCursor: hasMore
      ? encodeCursor(sliced[sliced.length - 1]!.createdAt)
      : null,
  };
}

export async function getFollowing(
  profileId: string,
  cursor?: string,
  limit = 20
): Promise<PaginatedResult<FollowWithFollowing>> {
  const where: Prisma.FollowWhereInput = {
    followerId: profileId,
  };

  if (cursor) {
    where.createdAt = { lt: requireValidCursor(cursor) };
  }

  const items = await db.follow.findMany({
    where,
    take: limit + 1,
    orderBy: { createdAt: "desc" },
    include: {
      following: {
        include: { profile: true },
      },
    },
  });

  const hasMore = items.length > limit;
  const sliced = items.slice(0, limit);

  const mapped: FollowWithFollowing[] = sliced.map((item) => ({
    id: item.id,
    followerId: item.followerId,
    followingId: item.followingId,
    createdAt: item.createdAt,
    following: {
      username: item.following.profile?.username ?? "unknown",
      displayName: item.following.profile?.displayName ?? item.following.name ?? "User",
      avatarUrl: item.following.profile?.avatarUrl ?? null,
      isVerified: item.following.profile?.isVerified ?? false,
    },
  }));

  return {
    items: mapped,
    hasMore,
    nextCursor: hasMore
      ? encodeCursor(sliced[sliced.length - 1]!.createdAt)
      : null,
  };
}

export async function recordProfileView(
  profileId: string,
  viewerId: string | null
): Promise<void> {
  await db.profileView.create({
    data: { profileId, viewerId },
  });
}
