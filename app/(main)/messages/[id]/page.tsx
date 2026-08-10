import { redirect, notFound } from "next/navigation";
import type { Metadata } from "next";
import { getSession } from "@/server/auth/session";
import { db } from "@/server/db/prisma";
import { getMessages } from "@/features/messages/api";
import { ConversationHeader } from "@/components/messages/conversation-header";
import { ConversationList } from "@/components/messages/conversation-list";
import { MessageThread } from "@/components/messages/message-thread";
import type { ConversationItem } from "@/features/messages/api";

type PageProps = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const conversation = await db.conversation.findUnique({
    where: { id },
    select: { title: true },
  });
  return { title: conversation?.title ?? "Messages" };
}

export default async function MessageThreadPage({ params }: PageProps) {
  const session = await getSession();
  if (!session) redirect("/login");

  const { id } = await params;

  const member = await db.conversationMember.findUnique({
    where: { conversationId_userId: { conversationId: id, userId: session.user.id } },
    select: { userId: true },
  });
  if (!member) notFound();

  const conversation = await db.conversation.findUnique({
    where: { id },
    select: {
      id: true,
      type: true,
      title: true,
      avatarUrl: true,
      members: {
        select: {
          userId: true,
          user: {
            select: {
              profile: {
                select: { username: true, displayName: true, avatarUrl: true, isVerified: true },
              },
            },
          },
        },
      },
    },
  });
  if (!conversation) notFound();

  const otherMember = conversation.members.find((m) => m.userId !== session.user.id)?.user.profile ?? null;

  const result = await getMessages(session.user.id, id, undefined, 30);
  const initialMessages = {
    data: result.items,
    meta: { nextCursor: result.nextCursor, hasMore: result.hasMore, count: result.items.length },
  };

  const displayName = otherMember?.displayName ?? conversation.title ?? "Conversation";

  const convResult = await db.conversation.findMany({
    where: { members: { some: { userId: session.user.id } } },
    select: {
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
                select: { username: true, displayName: true, avatarUrl: true, isVerified: true },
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
    },
    orderBy: { lastMessageAt: "desc" },
    take: 30,
  });

  const unreadCounts = await Promise.all(
    convResult.map(async (row) => {
      const me = row.members.find((m) => m.userId === session.user.id);
      if (!me) return 0;
      return db.message.count({
        where: {
          conversationId: row.id,
          senderId: { not: session.user.id },
          createdAt: { gt: me.lastReadAt },
        },
      });
    })
  );

  const sidebarConversations: ConversationItem[] = convResult.map((row, i) => ({
    id: row.id,
    type: row.type,
    title: row.title,
    avatarUrl: row.avatarUrl,
    lastMessageAt: row.lastMessageAt.toISOString(),
    unreadCount: unreadCounts[i] ?? 0,
    otherMember: row.members.find((m) => m.userId !== session.user.id)?.user.profile ?? null,
    lastMessage: row.messages[0]
      ? {
          id: row.messages[0].id,
          content: row.messages[0].content,
          type: row.messages[0].type,
          createdAt: row.messages[0].createdAt.toISOString(),
          senderId: row.messages[0].senderId,
        }
      : null,
  }));

  return (
    <div className="flex flex-col h-[calc(100dvh-112px)] md:h-dvh">
      <ConversationHeader
        displayName={displayName}
        avatarUrl={otherMember?.avatarUrl ?? conversation.avatarUrl}
        isVerified={otherMember?.isVerified}
      />
      <div className="flex min-h-0 flex-1">
        <div className="hidden w-80 border-r border-border md:block">
          <div className="sticky top-0 flex h-dvh flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto">
              <ConversationList
                initialConversations={{
                  data: sidebarConversations,
                  meta: { nextCursor: null, hasMore: false, count: sidebarConversations.length },
                }}
              />
            </div>
          </div>
        </div>
        <MessageThread
          conversationId={id}
          currentUserId={session.user.id}
          initialMessages={initialMessages}
        />
      </div>
    </div>
  );
}
