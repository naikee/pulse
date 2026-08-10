import type { Prisma } from "@prisma/client";
import { db } from "@/server/db/prisma";
import type { FeedPost, PaginatedResult } from "@/types";
import { encodeCursor, NotFound, requireValidCursor } from "@/lib/api";
import { feedPostSelect, toFeedPost } from "@/features/posts/select";

export interface ToggleResult {
  active: boolean;
  count: number;
}

/** Post rows for a viewer: map of postId -> interaction flags. */
export type InteractionState = Map<string, { liked: boolean; reposted: boolean; bookmarked: boolean }>;

async function notify(
  recipientId: string,
  actorId: string,
  type: "LIKE" | "REPOST" | "BOOKMARK",
  postId: string
): Promise<void> {
  if (recipientId === actorId) return;
  try {
    await db.notification.create({ data: { userId: recipientId, actorId, type, postId } });
  } catch (error) {
    console.error("[engagement] notification create failed:", error);
  }
}

// ─── Like ────────────────────────────────────────────────────────────────────

export async function toggleLike(userId: string, postId: string): Promise<ToggleResult> {
  const post = await db.post.findUnique({
    where: { id: postId, deletedAt: null, isDraft: false },
    select: { id: true, likeCount: true, authorId: true },
  });
  if (!post) throw NotFound("Post not found");

  const existing = await db.like.findUnique({
    where: { userId_postId: { userId, postId } },
    select: { id: true },
  });

  if (existing) {
    await db.$transaction([
      db.like.delete({ where: { userId_postId: { userId, postId } } }),
      db.post.update({
        where: { id: postId },
        data: { likeCount: Math.max(0, post.likeCount - 1) },
      }),
    ]);
    return { active: false, count: Math.max(0, post.likeCount - 1) };
  }

  await db.$transaction([
    db.like.create({ data: { userId, postId } }),
    db.post.update({ where: { id: postId }, data: { likeCount: post.likeCount + 1 } }),
  ]);
  await notify(post.authorId, userId, "LIKE", postId);
  return { active: true, count: post.likeCount + 1 };
}

// ─── Repost ──────────────────────────────────────────────────────────────────

export async function toggleRepost(userId: string, postId: string): Promise<ToggleResult> {
  const post = await db.post.findUnique({
    where: { id: postId, deletedAt: null, isDraft: false },
    select: { id: true, repostCount: true, authorId: true },
  });
  if (!post) throw NotFound("Post not found");

  const existing = await db.repost.findUnique({
    where: { userId_postId: { userId, postId } },
    select: { id: true },
  });

  if (existing) {
    await db.$transaction([
      db.repost.delete({ where: { userId_postId: { userId, postId } } }),
      db.post.update({
        where: { id: postId },
        data: { repostCount: Math.max(0, post.repostCount - 1) },
      }),
    ]);
    return { active: false, count: Math.max(0, post.repostCount - 1) };
  }

  await db.$transaction([
    db.repost.create({ data: { userId, postId } }),
    db.post.update({ where: { id: postId }, data: { repostCount: post.repostCount + 1 } }),
  ]);
  await notify(post.authorId, userId, "REPOST", postId);
  return { active: true, count: post.repostCount + 1 };
}

// ─── Bookmark ────────────────────────────────────────────────────────────────

export async function toggleBookmark(userId: string, postId: string): Promise<ToggleResult> {
  const post = await db.post.findUnique({
    where: { id: postId, deletedAt: null, isDraft: false },
    select: { id: true, bookmarkCount: true, authorId: true },
  });
  if (!post) throw NotFound("Post not found");

  const existing = await db.bookmark.findUnique({
    where: { userId_postId: { userId, postId } },
    select: { id: true },
  });

  if (existing) {
    await db.$transaction([
      db.bookmark.delete({ where: { userId_postId: { userId, postId } } }),
      db.post.update({
        where: { id: postId },
        data: { bookmarkCount: Math.max(0, post.bookmarkCount - 1) },
      }),
    ]);
    return { active: false, count: Math.max(0, post.bookmarkCount - 1) };
  }

  await db.$transaction([
    db.bookmark.create({ data: { userId, postId } }),
    db.post.update({ where: { id: postId }, data: { bookmarkCount: post.bookmarkCount + 1 } }),
  ]);
  await notify(post.authorId, userId, "BOOKMARK", postId);
  return { active: true, count: post.bookmarkCount + 1 };
}

// ─── Interaction state ───────────────────────────────────────────────────────

export async function getInteractionState(
  userId: string,
  postIds: string[]
): Promise<InteractionState> {
  const state: InteractionState = new Map();
  if (postIds.length === 0) return state;

  const uniqueIds = [...new Set(postIds)];
  const [likes, reposts, bookmarks] = await Promise.all([
    db.like.findMany({
      where: { userId, postId: { in: uniqueIds } },
      select: { postId: true },
    }),
    db.repost.findMany({
      where: { userId, postId: { in: uniqueIds } },
      select: { postId: true },
    }),
    db.bookmark.findMany({
      where: { userId, postId: { in: uniqueIds } },
      select: { postId: true },
    }),
  ]);

  const liked = new Set(likes.map((l) => l.postId));
  const reposted = new Set(reposts.map((r) => r.postId));
  const bookmarked = new Set(bookmarks.map((b) => b.postId));

  for (const id of uniqueIds) {
    state.set(id, {
      liked: liked.has(id),
      reposted: reposted.has(id),
      bookmarked: bookmarked.has(id),
    });
  }
  return state;
}

/** Enrich a list of feed posts with the viewer's like/repost/bookmark state. */
export async function withInteractionState(
  posts: FeedPost[],
  viewerId: string | undefined
): Promise<FeedPost[]> {
  if (!viewerId || posts.length === 0) return posts;
  const state = await getInteractionState(
    viewerId,
    posts.map((p) => p.id)
  );
  return posts.map((post) => {
    const flags = state.get(post.id);
    if (!flags) return post;
    return { ...post, likedByMe: flags.liked, repostedByMe: flags.reposted, bookmarkedByMe: flags.bookmarked };
  });
}

// ─── Bookmarks feed ──────────────────────────────────────────────────────────

export async function getBookmarkedPosts(
  userId: string,
  cursor?: string,
  limit = 20
): Promise<PaginatedResult<FeedPost>> {
  const where: Prisma.BookmarkWhereInput = {
    userId,
    post: { is: { deletedAt: null, isDraft: false } },
  };
  if (cursor) where.createdAt = { lt: requireValidCursor(cursor) };

  const rows = await db.bookmark.findMany({
    where,
    select: { createdAt: true, post: { select: feedPostSelect } },
    orderBy: { createdAt: "desc" },
    take: limit + 1,
  });

  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const posts = items
    .filter((row) => row.post.author.profile)
    .map((row) => ({ ...toFeedPost(row.post), bookmarkedByMe: true }));

  return {
    items: posts,
    hasMore,
    nextCursor: hasMore && posts.length > 0 ? encodeCursor(items[items.length - 1]!.createdAt) : null,
  };
}
