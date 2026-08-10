import type { Prisma } from "@prisma/client";
import { db } from "@/server/db/prisma";
import type { PaginatedResult } from "@/types";
import { encodeCursor, requireValidCursor } from "@/lib/api";
import { Forbidden, NotFound } from "@/lib/api";

const conversationSelect = {
  id: true,
  type: true,
  title: true,
  avatarUrl: true,
  lastMessageAt: true,
  members: {
    select: {
      userId: true,
      lastReadAt: true,
      muted: true,
      user: {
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
    },
  },
  messages: {
    orderBy: { createdAt: "desc" },
    take: 1,
    select: { id: true, content: true, type: true, createdAt: true, senderId: true },
  },
} satisfies Prisma.ConversationSelect;

type ConversationRow = {
  id: string;
  type: "DIRECT" | "GROUP";
  title: string | null;
  avatarUrl: string | null;
  lastMessageAt: Date;
  members: Array<{
    userId: string;
    lastReadAt: Date;
    muted: boolean;
    user: {
      profile: {
        username: string;
        displayName: string;
        avatarUrl: string | null;
        isVerified: boolean;
      } | null;
    };
  }>;
  messages: Array<{
    id: string;
    content: string | null;
    type: string;
    createdAt: Date;
    senderId: string;
  }>;
};

export interface ConversationItem {
  id: string;
  type: "DIRECT" | "GROUP";
  title: string | null;
  avatarUrl: string | null;
  lastMessageAt: string;
  unreadCount: number;
  otherMember: {
    username: string;
    displayName: string;
    avatarUrl: string | null;
    isVerified: boolean;
  } | null;
  lastMessage: {
    id: string;
    content: string | null;
    type: string;
    createdAt: string;
    senderId: string;
  } | null;
}

const messageSelect = {
  id: true,
  type: true,
  content: true,
  replyToId: true,
  editedAt: true,
  deletedAt: true,
  createdAt: true,
  senderId: true,
  sender: {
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
} satisfies Prisma.MessageSelect;

type MessageRow = {
  id: string;
  type: "TEXT" | "IMAGE" | "VIDEO" | "AUDIO";
  content: string | null;
  replyToId: string | null;
  editedAt: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
  senderId: string;
  sender: {
    profile: {
      username: string;
      displayName: string;
      avatarUrl: string | null;
      isVerified: boolean;
    } | null;
  };
};

export interface MessageItem {
  id: string;
  type: string;
  content: string | null;
  replyToId: string | null;
  editedAt: string | null;
  deletedAt: string | null;
  createdAt: string;
  senderId: string;
  sender: {
    username: string;
    displayName: string;
    avatarUrl: string | null;
    isVerified: boolean;
  } | null;
}

function toConversationItem(row: ConversationRow, userId: string, unreadCount: number): ConversationItem {
  const other = row.members.find((m) => m.userId !== userId)?.user.profile ?? null;
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    avatarUrl: row.avatarUrl,
    lastMessageAt: row.lastMessageAt.toISOString(),
    unreadCount,
    otherMember: other,
    lastMessage: row.messages[0]
      ? {
          id: row.messages[0].id,
          content: row.messages[0].content,
          type: row.messages[0].type,
          createdAt: row.messages[0].createdAt.toISOString(),
          senderId: row.messages[0].senderId,
        }
      : null,
  };
}

function toMessageItem(row: MessageRow): MessageItem {
  return {
    id: row.id,
    type: row.type,
    content: row.content,
    replyToId: row.replyToId,
    editedAt: row.editedAt?.toISOString() ?? null,
    deletedAt: row.deletedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    senderId: row.senderId,
    sender: row.sender.profile,
  };
}

/** Guard that `userId` is a member of `conversationId`, returning the member row or throwing 403/404. */
async function requireMembership(userId: string, conversationId: string) {
  const conversation = await db.conversation.findUnique({
    where: { id: conversationId },
    select: { id: true },
  });
  if (!conversation) throw NotFound("Conversation not found");

  const member = await db.conversationMember.findUnique({
    where: { conversationId_userId: { conversationId, userId } },
    select: { id: true, lastReadAt: true },
  });
  if (!member) throw Forbidden("You are not a member of this conversation");
  return member;
}

export async function getConversations(
  userId: string,
  cursor?: string,
  limit = 20
): Promise<PaginatedResult<ConversationItem>> {
  const where: Prisma.ConversationWhereInput = { members: { some: { userId } } };
  if (cursor) where.lastMessageAt = { lt: requireValidCursor(cursor) };

  const rows = await db.conversation.findMany({
    where,
    select: conversationSelect,
    orderBy: { lastMessageAt: "desc" },
    take: limit + 1,
  });

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;

  const unreadCounts = await Promise.all(
    page.map(async (row) => {
      const me = row.members.find((m) => m.userId === userId);
      if (!me) return 0;
      return db.message.count({
        where: {
          conversationId: row.id,
          senderId: { not: userId },
          createdAt: { gt: me.lastReadAt },
        },
      });
    })
  );

  return {
    items: page.map((row, i) => toConversationItem(row, userId, unreadCounts[i] ?? 0)),
    hasMore,
    nextCursor: hasMore && page.length > 0 ? encodeCursor(page[page.length - 1]!.lastMessageAt) : null,
  };
}

export async function getOrCreateDirectConversation(userId: string, otherUserId: string) {
  if (userId === otherUserId) throw Forbidden("You cannot message yourself");

  const otherUser = await db.user.findUnique({
    where: { id: otherUserId },
    select: { id: true },
  });
  if (!otherUser) throw NotFound("User not found");

  const existing = await db.conversation.findFirst({
    where: {
      type: "DIRECT",
      AND: [
        { members: { every: { userId: { in: [userId, otherUserId] } } } },
        { members: { some: { userId } } },
        { members: { some: { userId: otherUserId } } },
      ],
    },
    select: { id: true },
  });
  if (existing) return existing.id;

  const created = await db.conversation.create({
    data: {
      type: "DIRECT",
      members: {
        create: [
          { userId, role: "MEMBER" },
          { userId: otherUserId, role: "MEMBER" },
        ],
      },
    },
    select: { id: true },
  });
  return created.id;
}

export async function getMessages(
  userId: string,
  conversationId: string,
  cursor?: string,
  limit = 30
): Promise<PaginatedResult<MessageItem>> {
  await requireMembership(userId, conversationId);

  const where: Prisma.MessageWhereInput = {
    conversationId,
    deletedAt: null,
  };
  if (cursor) where.createdAt = { lt: requireValidCursor(cursor) };

  const rows = await db.message.findMany({
    where,
    select: messageSelect,
    orderBy: { createdAt: "desc" },
    take: limit + 1,
  });

  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return {
    items: items.map(toMessageItem),
    hasMore,
    nextCursor: hasMore && items.length > 0 ? encodeCursor(items[items.length - 1]!.createdAt) : null,
  };
}

export async function sendMessage(
  userId: string,
  conversationId: string,
  content: string
): Promise<MessageItem> {
  await requireMembership(userId, conversationId);

  const message = await db.$transaction(async (tx) => {
    const created = await tx.message.create({
      data: {
        conversationId,
        senderId: userId,
        type: "TEXT",
        content,
      },
      select: messageSelect,
    });

    await tx.conversation.update({
      where: { id: conversationId },
      data: { lastMessageAt: new Date() },
    });

    await tx.conversationMember.update({
      where: { conversationId_userId: { conversationId, userId } },
      data: { lastReadAt: new Date() },
    });

    const otherMembers = await tx.conversationMember.findMany({
      where: { conversationId, userId: { not: userId }, muted: false },
      select: { userId: true },
    });
    if (otherMembers.length > 0) {
      await tx.notification.createMany({
        data: otherMembers.map((m) => ({
          userId: m.userId,
          actorId: userId,
          type: "MESSAGE" as const,
          conversationId,
        })),
      });
    }

    return created;
  });

  return toMessageItem(message);
}

export async function markConversationRead(userId: string, conversationId: string): Promise<void> {
  await requireMembership(userId, conversationId);
  await db.conversationMember.update({
    where: { conversationId_userId: { conversationId, userId } },
    data: { lastReadAt: new Date() },
  });
}

export async function getUnreadMessageCount(userId: string): Promise<number> {
  const memberships = await db.conversationMember.findMany({
    where: { userId },
    select: { conversationId: true, lastReadAt: true },
  });
  if (memberships.length === 0) return 0;

  const counts = await Promise.all(
    memberships.map((m) =>
      db.message.count({
        where: {
          conversationId: m.conversationId,
          senderId: { not: userId },
          deletedAt: null,
          createdAt: { gt: m.lastReadAt },
        },
      })
    )
  );
  return counts.reduce((sum, n) => sum + n, 0);
}
