import type { Prisma } from "@prisma/client";
import type { FeedPost } from "@/types";

/**
 * Shared Post select — the canonical `FeedPost` shape used by the timeline,
 * post detail, replies, and the REST API.
 */
export const feedPostSelect = {
  id: true,
  content: true,
  type: true,
  sensitiveType: true,
  likeCount: true,
  repostCount: true,
  quoteCount: true,
  replyCount: true,
  bookmarkCount: true,
  viewCount: true,
  createdAt: true,
  editedAt: true,
  author: {
    select: {
      profile: {
        select: {
          username: true,
          displayName: true,
          avatarUrl: true,
          isVerified: true,
        },
      },
    },
  },
  media: {
    select: { id: true, url: true, type: true, width: true, height: true },
  },
} satisfies Prisma.PostSelect;

export type FeedPostRow = {
  id: string;
  content: string | null;
  type: FeedPost["type"];
  sensitiveType: FeedPost["sensitiveType"];
  likeCount: number;
  repostCount: number;
  quoteCount: number;
  replyCount: number;
  bookmarkCount: number;
  viewCount: number;
  createdAt: Date;
  editedAt: Date | null;
  author: { profile: FeedPost["author"] | null };
  media: FeedPost["media"];
};

export function toFeedPost(row: FeedPostRow): FeedPost {
  return {
    id: row.id,
    content: row.content,
    type: row.type,
    sensitiveType: row.sensitiveType,
    likeCount: row.likeCount,
    repostCount: row.repostCount,
    quoteCount: row.quoteCount,
    replyCount: row.replyCount,
    bookmarkCount: row.bookmarkCount,
    viewCount: row.viewCount,
    createdAt: row.createdAt.toISOString(),
    editedAt: row.editedAt?.toISOString() ?? null,
    author: row.author.profile!,
    media: row.media,
    likedByMe: false,
    repostedByMe: false,
    bookmarkedByMe: false,
  };
}
