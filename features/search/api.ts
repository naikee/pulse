import { db } from "@/server/db/prisma";
import type { Prisma } from "@prisma/client";
import type {
  FeedPost,
  PaginatedResult,
  SearchHashtag,
  SearchUser,
  SuggestedUser,
  TrendingHashtag,
} from "@/types";
import { encodeCursor, requireValidCursor } from "@/lib/api";
import { feedPostSelect, toFeedPost } from "@/features/posts/select";
import { withInteractionState } from "@/features/engagement/api";
import { publicPostWhere, getBlockedUserIds } from "@/features/timeline/api";

const TRENDING_WINDOW_DAYS = 7;
const DEFAULT_SUGGESTIONS = 5;

// ─── Users ───────────────────────────────────────────────────────────────────

export async function searchUsers(
  query: string,
  viewerId: string | undefined,
  cursor?: string,
  limit = 20
): Promise<PaginatedResult<SearchUser>> {
  const where: Prisma.ProfileWhereInput = {
    OR: [
      { username: { contains: query.toLowerCase() } },
      { displayName: { contains: query } },
    ],
  };

  if (cursor) where.createdAt = { lt: requireValidCursor(cursor) };

  const [rows, blocked] = await Promise.all([
    db.profile.findMany({
      where,
      select: {
        id: true,
        userId: true,
        username: true,
        displayName: true,
        avatarUrl: true,
        isVerified: true,
        isProtected: true,
        followersCount: true,
        createdAt: true,
      },
      orderBy: [{ followersCount: "desc" }, { username: "asc" }],
      take: limit + 1,
    }),
    viewerId ? getBlockedUserIds(viewerId) : Promise.resolve([]),
  ]);

  const blockedSet = new Set(blocked);
  const visible = rows.filter((r) => !blockedSet.has(r.userId));
  const hasMore = visible.length > limit;
  const items = hasMore ? visible.slice(0, limit) : visible;

  let followingIds = new Set<string>();
  if (viewerId && items.length > 0) {
    const follows = await db.follow.findMany({
      where: { followerId: viewerId, followingId: { in: items.map((r) => r.userId) } },
      select: { followingId: true },
    });
    followingIds = new Set(follows.map((f) => f.followingId));
  }

  return {
    items: items.map((r) => ({
      userId: r.userId,
      username: r.username,
      displayName: r.displayName,
      avatarUrl: r.avatarUrl,
      isVerified: r.isVerified,
      isProtected: r.isProtected,
      followersCount: r.followersCount,
      isFollowing: viewerId ? followingIds.has(r.userId) : false,
    })),
    hasMore,
    nextCursor: hasMore && items.length > 0 ? encodeCursor(items[items.length - 1]!.createdAt) : null,
  };
}

// ─── Posts / Media ───────────────────────────────────────────────────────────

async function searchPostsByWhere(
  where: Prisma.PostWhereInput,
  viewerId: string | undefined,
  cursor?: string,
  limit = 20
): Promise<PaginatedResult<FeedPost>> {
  const finalWhere: Prisma.PostWhereInput = { ...where };
  if (cursor) finalWhere.createdAt = { lt: requireValidCursor(cursor) };

  const rows = await db.post.findMany({
    where: finalWhere,
    select: feedPostSelect,
    orderBy: { createdAt: "desc" },
    take: limit + 1,
  });

  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return {
    items: await withInteractionState(items.filter((r) => r.author.profile).map(toFeedPost), viewerId),
    hasMore,
    nextCursor: hasMore && items.length > 0 ? encodeCursor(items[items.length - 1]!.createdAt) : null,
  };
}

export async function searchPosts(
  query: string,
  viewerId: string | undefined,
  cursor?: string,
  limit = 20
): Promise<PaginatedResult<FeedPost>> {
  const base = await publicPostWhere(viewerId);
  return searchPostsByWhere({ ...base, content: { contains: query, mode: "insensitive" } }, viewerId, cursor, limit);
}

export async function searchMedia(
  query: string,
  viewerId: string | undefined,
  cursor?: string,
  limit = 20
): Promise<PaginatedResult<FeedPost>> {
  const base = await publicPostWhere(viewerId);
  return searchPostsByWhere(
    {
      ...base,
      content: { contains: query, mode: "insensitive" },
      media: { some: {} },
    },
    viewerId,
    cursor,
    limit
  );
}

// ─── Hashtags ────────────────────────────────────────────────────────────────

export async function searchHashtags(query: string, limit = 10): Promise<SearchHashtag[]> {
  const rows = await db.hashtag.findMany({
    where: { name: { contains: query.toLowerCase() } },
    select: { name: true, postCount: true, lastUsedAt: true },
    orderBy: [{ postCount: "desc" }, { lastUsedAt: "desc" }],
    take: limit,
  });
  return rows.map((r) => ({
    name: r.name,
    postCount: r.postCount,
    lastUsedAt: r.lastUsedAt.toISOString(),
  }));
}

export async function getHashtagInfo(tag: string): Promise<SearchHashtag | null> {
  const row = await db.hashtag.findUnique({
    where: { name: tag.toLowerCase() },
    select: { name: true, postCount: true, lastUsedAt: true },
  });
  if (!row) return null;
  return { name: row.name, postCount: row.postCount, lastUsedAt: row.lastUsedAt.toISOString() };
}

export async function getHashtagPosts(
  tag: string,
  viewerId: string | undefined,
  cursor?: string,
  limit = 20
): Promise<PaginatedResult<FeedPost>> {
  const base = await publicPostWhere(viewerId);
  return searchPostsByWhere(
    {
      ...base,
      hashtags: { some: { hashtag: { name: tag.toLowerCase() } } },
    },
    viewerId,
    cursor,
    limit
  );
}

// ─── Trending ────────────────────────────────────────────────────────────────

export async function getTrendingHashtags(limit = 10): Promise<TrendingHashtag[]> {
  const since = new Date(Date.now() - TRENDING_WINDOW_DAYS * 24 * 60 * 60 * 1000);
  const rows = await db.hashtag.findMany({
    where: { lastUsedAt: { gte: since } },
    select: { name: true, postCount: true, lastUsedAt: true },
    orderBy: [{ postCount: "desc" }, { lastUsedAt: "desc" }],
    take: limit,
  });
  return rows.map((r) => ({
    name: r.name,
    postCount: r.postCount,
    lastUsedAt: r.lastUsedAt.toISOString(),
  }));
}

export async function getSuggestedUsers(
  viewerId: string | undefined,
  limit = DEFAULT_SUGGESTIONS
): Promise<SuggestedUser[]> {
  const blocked = viewerId ? await getBlockedUserIds(viewerId) : [];
  const blockedSet = new Set(blocked);

  const rows = await db.profile.findMany({
    where: viewerId
      ? { userId: { not: viewerId }, NOT: { userId: { in: blocked } } }
      : undefined,
    select: {
      userId: true,
      username: true,
      displayName: true,
      avatarUrl: true,
      isVerified: true,
      followersCount: true,
    },
    orderBy: { followersCount: "desc" },
    take: limit + 10,
  });

  const visible = rows.filter((r) => !blockedSet.has(r.userId)).slice(0, limit);

  let followingIds = new Set<string>();
  if (viewerId && visible.length > 0) {
    const follows = await db.follow.findMany({
      where: { followerId: viewerId, followingId: { in: visible.map((r) => r.userId) } },
      select: { followingId: true },
    });
    followingIds = new Set(follows.map((f) => f.followingId));
  }

  return visible.map((r) => ({
    userId: r.userId,
    username: r.username,
    displayName: r.displayName,
    avatarUrl: r.avatarUrl,
    isVerified: r.isVerified,
    followersCount: r.followersCount,
    isFollowing: viewerId ? followingIds.has(r.userId) : false,
  }));
}
