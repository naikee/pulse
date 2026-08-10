import { db } from "@/server/db/prisma";
import type { Prisma } from "@prisma/client";
import type { FeedPost, PaginatedResult } from "@/types";
import {
  encodeCursor,
  requireValidCursor,
  BadRequest,
} from "@/lib/api";
import {
  decodeRankCursor,
  encodeRankCursor,
  engagementScore,
  RECOMMENDED_WINDOW,
  TRENDING_WINDOW,
} from "@/lib/rank/feed-ranking";
import type { FeedTab } from "@/server/schemas";
import { feedPostSelect, toFeedPost } from "@/features/posts/select";
import { withInteractionState } from "@/features/engagement/api";

/** Upper bound of candidates scanned per ranked request. */
const MAX_RANKED_CANDIDATES = 400;

const FEED_SELECT = feedPostSelect;

/** Users the viewer blocked plus users who blocked the viewer. */
export async function getBlockedUserIds(viewerId: string): Promise<string[]> {
  const [blockedByMe, blockedMe] = await Promise.all([
    db.block.findMany({ where: { blockerId: viewerId }, select: { blockedId: true } }),
    db.block.findMany({ where: { blockedId: viewerId }, select: { blockerId: true } }),
  ]);
  return [
    ...new Set([
      ...blockedByMe.map((b) => b.blockedId),
      ...blockedMe.map((b) => b.blockerId),
    ]),
  ];
}

/** Base predicate shared by every feed: live, public, top-level posts. */
export async function publicPostWhere(viewerId?: string): Promise<Prisma.PostWhereInput> {
  const where: Prisma.PostWhereInput = {
    deletedAt: null,
    isDraft: false,
    visibility: "PUBLIC",
    scheduledFor: null,
    replyToId: null,
  };
  if (viewerId) {
    const blocked = await getBlockedUserIds(viewerId);
    if (blocked.length > 0) where.authorId = { notIn: blocked };
  }
  return where;
}

/** Cursor-paginated, chronological feed (following + latest). */
async function chronologicalFeed(
  where: Prisma.PostWhereInput,
  cursor: string | undefined,
  limit: number
): Promise<PaginatedResult<FeedPost>> {
  const fullWhere: Prisma.PostWhereInput = { ...where };
  if (cursor) fullWhere.createdAt = { lt: requireValidCursor(cursor) };

  const rows = await db.post.findMany({
    where: fullWhere,
    select: FEED_SELECT,
    orderBy: { createdAt: "desc" },
    take: limit + 1,
  });

  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return {
    items: items.filter((r) => r.author.profile).map(toFeedPost),
    hasMore,
    nextCursor: hasMore && items.length > 0 ? encodeCursor(items[items.length - 1]!.createdAt) : null,
  };
}

/** Ranked feed (recommended + trending) over a rolling window. */
async function rankedFeed(
  where: Prisma.PostWhereInput,
  cursor: string | undefined,
  limit: number,
  window: number
): Promise<PaginatedResult<FeedPost>> {
  const since = new Date(Date.now() - window);
  const rows = await db.post.findMany({
    where: { ...where, createdAt: { gte: since } },
    select: FEED_SELECT,
    orderBy: { createdAt: "desc" },
    take: MAX_RANKED_CANDIDATES,
  });

  const scored = rows
    .filter((r) => r.author.profile)
    .map((row) => ({ row, score: engagementScore(row) }));

  scored.sort((a, b) => b.score - a.score || b.row.createdAt.getTime() - a.row.createdAt.getTime());

  let ranked = scored;
  if (cursor) {
    const decoded = decodeRankCursor(cursor);
    if (!decoded) throw BadRequest("Invalid cursor");
    ranked = ranked.filter(
      (x) =>
        x.score < decoded.score ||
        (x.score === decoded.score && x.row.createdAt.getTime() < decoded.createdAt.getTime())
    );
  }

  const hasMore = ranked.length > limit;
  const page = hasMore ? ranked.slice(0, limit) : ranked;
  return {
    items: page.map((x) => toFeedPost(x.row)),
    hasMore,
    nextCursor:
      hasMore && page.length > 0
        ? encodeRankCursor(page[page.length - 1]!.score, page[page.length - 1]!.row.createdAt)
        : null,
  };
}

export async function getFollowingFeed(
  viewerId: string,
  cursor?: string,
  limit = 20
): Promise<PaginatedResult<FeedPost>> {
  const base = await publicPostWhere(viewerId);
  const follows = await db.follow.findMany({
    where: { followerId: viewerId },
    select: { followingId: true },
  });
  const authorIds = [...new Set([viewerId, ...follows.map((f) => f.followingId)])];
  return chronologicalFeed({ ...base, authorId: { in: authorIds } }, cursor, limit);
}

export async function getLatestFeed(
  viewerId: string,
  cursor?: string,
  limit = 20
): Promise<PaginatedResult<FeedPost>> {
  const base = await publicPostWhere(viewerId);
  return chronologicalFeed(base, cursor, limit);
}

export async function getRecommendedFeed(
  viewerId: string,
  cursor?: string,
  limit = 20
): Promise<PaginatedResult<FeedPost>> {
  const base = await publicPostWhere(viewerId);
  return rankedFeed(base, cursor, limit, RECOMMENDED_WINDOW);
}

export async function getTrendingFeed(
  viewerId: string,
  cursor?: string,
  limit = 20
): Promise<PaginatedResult<FeedPost>> {
  const base = await publicPostWhere(viewerId);
  return rankedFeed(base, cursor, limit, TRENDING_WINDOW);
}

export async function getFeed(
  tab: FeedTab,
  viewerId: string,
  cursor?: string,
  limit = 20
): Promise<PaginatedResult<FeedPost>> {
  let result: PaginatedResult<FeedPost>;
  switch (tab) {
    case "following":
      result = await getFollowingFeed(viewerId, cursor, limit);
      break;
    case "recommended":
      result = await getRecommendedFeed(viewerId, cursor, limit);
      break;
    case "trending":
      result = await getTrendingFeed(viewerId, cursor, limit);
      break;
    case "latest":
      result = await getLatestFeed(viewerId, cursor, limit);
      break;
  }
  result.items = await withInteractionState(result.items, viewerId);
  return result;
}
