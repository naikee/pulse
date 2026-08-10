import { db } from "@/server/db/prisma";
import type { Prisma } from "@prisma/client";
import type { FeedPost, PaginatedResult } from "@/types";
import { BadRequest, Forbidden, NotFound, encodeCursor, requireValidCursor } from "@/lib/api";
import { extractHashtags, extractMentions } from "@/lib/content/extract";
import { feedPostSelect, toFeedPost } from "./select";
import { withInteractionState } from "@/features/engagement/api";

export interface CreatePostInput {
  authorId: string;
  content: string;
  isDraft?: boolean;
  scheduledFor?: Date | null;
}

/**
 * Create a post in a single transaction: content row, hashtag indexing,
 * mention notifications, and the author's denormalized counter.
 */
export async function createPost(
  { authorId, content, isDraft = false, scheduledFor = null }: CreatePostInput,
  options: { maxLength?: number } = {}
): Promise<FeedPost> {
  const maxLength = options.maxLength ?? 1000;
  const trimmed = content.trim();
  if (trimmed.length === 0) throw BadRequest("Post cannot be empty");
  if (trimmed.length > maxLength) throw BadRequest(`Post cannot exceed ${maxLength} characters`);

  const hashtags = extractHashtags(trimmed);
  const mentions = extractMentions(trimmed);

  return db.$transaction(async (tx) => {
    const post = await tx.post.create({
      data: { authorId, content: trimmed, isDraft, scheduledFor },
      select: feedPostSelect,
    });

    for (const name of hashtags) {
      const hashtag = await tx.hashtag.upsert({
        where: { name },
        create: { name, postCount: 1 },
        update: { postCount: { increment: 1 }, lastUsedAt: new Date() },
      });
      await tx.postHashtag.create({ data: { postId: post.id, hashtagId: hashtag.id } });
    }

    if (mentions.length > 0) {
      const mentioned = await tx.profile.findMany({
        where: { username: { in: mentions } },
        select: { userId: true },
      });
      for (const target of mentioned) {
        if (target.userId === authorId) continue;
        await tx.notification.create({
          data: {
            type: "MENTION",
            actorId: authorId,
            postId: post.id,
            userId: target.userId,
          },
        });
      }
    }

    await tx.profile.update({
      where: { userId: authorId },
      data: { postsCount: { increment: 1 } },
    });

    return toFeedPost(post);
  });
}

export interface CreateReplyInput {
  authorId: string;
  postId: string;
  content: string;
}

/**
 * Reply to a post. Enforces the parent's reply privacy (everyone / followers /
 * mentioned) and notifies the parent author.
 */
export async function createReply(
  { authorId, postId, content }: CreateReplyInput,
  options: { maxLength?: number } = {}
): Promise<FeedPost> {
  const maxLength = options.maxLength ?? 1000;
  const trimmed = content.trim();
  if (trimmed.length === 0) throw BadRequest("Reply cannot be empty");
  if (trimmed.length > maxLength) throw BadRequest(`Reply cannot exceed ${maxLength} characters`);

  return db.$transaction(async (tx) => {
    const parent = await tx.post.findUnique({
      where: { id: postId },
      select: {
        id: true,
        authorId: true,
        content: true,
        deletedAt: true,
        isDraft: true,
        replyPrivacy: true,
        visibility: true,
      },
    });
    if (!parent || parent.deletedAt || parent.isDraft) throw NotFound("Post not found");

    if (parent.replyPrivacy === "FOLLOWERS") {
      const follows = await tx.follow.findUnique({
        where: { followerId_followingId: { followerId: authorId, followingId: parent.authorId } },
        select: { id: true },
      });
      if (!follows && parent.authorId !== authorId) {
        throw Forbidden("Only followers can reply to this post");
      }
    }

    if (parent.replyPrivacy === "MENTIONED") {
      const mentioned = extractMentions(parent.content ?? "");
      const profile = await tx.profile.findUnique({
        where: { userId: authorId },
        select: { username: true },
      });
      if (!profile || !mentioned.includes(profile.username.toLowerCase())) {
        throw Forbidden("Only mentioned users can reply to this post");
      }
    }

    const reply = await tx.post.create({
      data: { authorId, content: trimmed, replyToId: parent.id },
      select: feedPostSelect,
    });

    await tx.post.update({
      where: { id: parent.id },
      data: { replyCount: { increment: 1 } },
    });

    if (parent.authorId !== authorId) {
      await tx.notification.create({
        data: {
          type: "REPLY",
          actorId: authorId,
          postId: parent.id,
          replyId: reply.id,
          userId: parent.authorId,
        },
      });
    }

    return toFeedPost(reply);
  });
}

/** Fetch a single post (detail view). Returns null when missing/soft-deleted. */
export async function getPost(id: string, viewerId?: string): Promise<FeedPost | null> {
  const post = await db.post.findUnique({
    where: { id },
    select: { ...feedPostSelect, deletedAt: true, isDraft: true },
  });
  if (!post || post.deletedAt || post.isDraft) return null;
  const feedPost = toFeedPost(post);
  const enriched = await withInteractionState([feedPost], viewerId);
  return enriched[0] ?? feedPost;
}

/** Cursor-paginated replies (newest first). */
export async function getReplies(
  postId: string,
  cursor?: string,
  limit = 20,
  viewerId?: string
): Promise<PaginatedResult<FeedPost>> {
  const where: Prisma.PostWhereInput = {
    replyToId: postId,
    deletedAt: null,
    isDraft: false,
  };
  if (cursor) where.createdAt = { lt: requireValidCursor(cursor) };

  const rows = await db.post.findMany({
    where,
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

export interface EditPostInput {
  postId: string;
  authorId: string;
  content: string;
}

/**
 * Edit an author's own post within the premium edit window. Saves an immutable
 * PostEdit snapshot of the previous content, re-indexes hashtags, and bumps
 * `editedAt`. Non-premium users have a 0-minute window (no editing).
 */
export async function editPost(
  { postId, authorId, content }: EditPostInput,
  options: { editWindowMinutes?: number; maxLength?: number } = {}
): Promise<FeedPost> {
  const editWindowMinutes = options.editWindowMinutes ?? 0;
  const maxLength = options.maxLength ?? 1000;
  const trimmed = content.trim();
  if (trimmed.length === 0) throw BadRequest("Post cannot be empty");
  if (trimmed.length > maxLength) throw BadRequest(`Post cannot exceed ${maxLength} characters`);
  if (editWindowMinutes <= 0) throw Forbidden("Editing requires an active Premium subscription");

  const existing = await db.post.findUnique({
    where: { id: postId },
    select: { id: true, authorId: true, content: true, createdAt: true, deletedAt: true, isDraft: true },
  });
  if (!existing || existing.deletedAt || existing.isDraft) throw NotFound("Post not found");
  if (existing.authorId !== authorId) throw Forbidden("You can only edit your own posts");

  const deadline = new Date(existing.createdAt.getTime() + editWindowMinutes * 60 * 1000);
  if (Date.now() > deadline.getTime()) {
    throw Forbidden(`The edit window has closed (${editWindowMinutes} minutes after posting)`);
  }

  if (existing.content === trimmed) {
    const unchanged = await db.post.findUnique({ where: { id: postId }, select: feedPostSelect });
    if (!unchanged) throw NotFound("Post not found");
    return toFeedPost(unchanged);
  }

  const hashtags = extractHashtags(trimmed);

  return db.$transaction(async (tx) => {
    await tx.postEdit.create({
      data: { postId, content: existing.content ?? "" },
    });

    const post = await tx.post.update({
      where: { id: postId },
      data: { content: trimmed, editedAt: new Date() },
      select: feedPostSelect,
    });

    const oldLinks = await tx.postHashtag.findMany({
      where: { postId },
      select: { hashtagId: true },
    });
    const oldIds = new Set(oldLinks.map((l) => l.hashtagId));
    const newIds = new Set<string>();
    for (const name of hashtags) {
      const existing = await tx.hashtag.findUnique({ where: { name }, select: { id: true } });
      if (!existing) {
        const created = await tx.hashtag.create({ data: { name, postCount: 1 } });
        newIds.add(created.id);
        await tx.postHashtag.create({ data: { postId, hashtagId: created.id } });
      } else {
        newIds.add(existing.id);
        await tx.postHashtag.upsert({
          where: { postId_hashtagId: { postId, hashtagId: existing.id } },
          create: { postId, hashtagId: existing.id },
          update: {},
        });
        if (!oldIds.has(existing.id)) {
          await tx.hashtag.update({
            where: { id: existing.id },
            data: { postCount: { increment: 1 }, lastUsedAt: new Date() },
          });
        } else {
          await tx.hashtag.update({
            where: { id: existing.id },
            data: { lastUsedAt: new Date() },
          });
        }
      }
    }
    const removedIds = [...oldIds].filter((id) => !newIds.has(id));
    for (const id of removedIds) {
      await tx.hashtag.update({
        where: { id },
        data: { postCount: { decrement: 1 } },
      });
    }
    if (removedIds.length > 0) {
      await tx.postHashtag.deleteMany({
        where: { postId, hashtagId: { in: removedIds } },
      });
    }

    return toFeedPost(post);
  });
}
