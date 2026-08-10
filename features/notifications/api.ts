import type { Prisma } from "@prisma/client";
import { db } from "@/server/db/prisma";
import type { PaginatedResult } from "@/types";
import { encodeCursor, requireValidCursor } from "@/lib/api";

export const notificationSelect = {
  id: true,
  type: true,
  readAt: true,
  createdAt: true,
  actor: {
    select: {
      id: true,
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
  post: {
    select: {
      id: true,
      content: true,
      type: true,
      createdAt: true,
      author: {
        select: {
          profile: {
            select: { username: true, displayName: true },
          },
        },
      },
    },
  },
  reply: {
    select: {
      id: true,
      content: true,
      type: true,
      createdAt: true,
    },
  },
} satisfies Prisma.NotificationSelect;

type NotificationRow = {
  id: string;
  type: "LIKE" | "REPLY" | "MENTION" | "REPOST" | "QUOTE" | "FOLLOW" | "BOOKMARK" | "MESSAGE" | "VERIFICATION" | "COMMUNITY" | "PREMIUM" | "SYSTEM";
  readAt: Date | null;
  createdAt: Date;
  actor: {
    id: string;
    profile: {
      username: string;
      displayName: string;
      avatarUrl: string | null;
      isVerified: boolean;
    } | null;
  } | null;
  post: {
    id: string;
    content: string | null;
    type: string;
    createdAt: Date;
    author: {
      profile: { username: string; displayName: string } | null;
    };
  } | null;
  reply: {
    id: string;
    content: string | null;
    type: string;
    createdAt: Date;
  } | null;
};

export interface NotificationItem {
  id: string;
  type: string;
  readAt: string | null;
  createdAt: string;
  actor: {
    username: string;
    displayName: string;
    avatarUrl: string | null;
    isVerified: boolean;
  } | null;
  post: {
    id: string;
    content: string | null;
    type: string;
    createdAt: string;
  } | null;
  reply: {
    id: string;
    content: string | null;
    type: string;
    createdAt: string;
  } | null;
}

export interface NotificationPage {
  data: NotificationItem[];
  meta: {
    nextCursor: string | null;
    hasMore: boolean;
    count: number;
    unreadCount?: number;
  };
}

function toNotificationItem(row: NotificationRow): NotificationItem {
  return {
    id: row.id,
    type: row.type,
    readAt: row.readAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    actor: row.actor?.profile ?? null,
    post: row.post ? {
      id: row.post.id,
      content: row.post.content,
      type: row.post.type,
      createdAt: row.post.createdAt.toISOString(),
    } : null,
    reply: row.reply ? {
      id: row.reply.id,
      content: row.reply.content,
      type: row.reply.type,
      createdAt: row.reply.createdAt.toISOString(),
    } : null,
  };
}

export async function getNotifications(
  userId: string,
  cursor?: string,
  limit = 30
): Promise<PaginatedResult<NotificationItem>> {
  const where: Prisma.NotificationWhereInput = { userId };
  if (cursor) where.createdAt = { lt: requireValidCursor(cursor) };

  const rows = await db.notification.findMany({
    where,
    select: notificationSelect,
    orderBy: { createdAt: "desc" },
    take: limit + 1,
  });

  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return {
    items: items.map(toNotificationItem),
    hasMore,
    nextCursor: hasMore && items.length > 0 ? encodeCursor(items[items.length - 1]!.createdAt) : null,
  };
}

export async function getUnreadCount(userId: string): Promise<number> {
  return db.notification.count({
    where: { userId, readAt: null },
  });
}

export async function markNotificationsRead(
  userId: string,
  ids?: string[]
): Promise<void> {
  const where: Prisma.NotificationWhereInput = { userId, readAt: null };
  if (ids && ids.length > 0) where.id = { in: ids };

  await db.notification.updateMany({
    where,
    data: { readAt: new Date() },
  });
}
