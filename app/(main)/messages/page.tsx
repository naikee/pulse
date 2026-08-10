import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSession } from "@/server/auth/session";
import { getConversations } from "@/features/messages/api";
import { ConversationList } from "@/components/messages/conversation-list";

export const metadata: Metadata = { title: "Messages" };

export default async function MessagesPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const result = await getConversations(session.user.id, undefined, 30);

  const initialConversations = {
    data: result.items,
    meta: {
      nextCursor: result.nextCursor,
      hasMore: result.hasMore,
      count: result.items.length,
    },
  };

  return (
    <div className="mx-auto max-w-3xl">
      <div className="sticky top-0 z-10 border-b border-border bg-background/80 px-4 py-3 backdrop-blur">
        <h1 className="text-lg font-bold">Messages</h1>
      </div>
      <div className="flex">
        <div className="w-full border-r border-border md:w-80">
          <ConversationList initialConversations={initialConversations} />
        </div>
        <div className="hidden flex-1 items-center justify-center text-muted-foreground md:flex">
          <div className="text-center">
            <p className="text-sm">Select a conversation to start chatting</p>
            <p className="mt-1 text-xs">Or start a new message from a user&apos;s profile</p>
          </div>
        </div>
      </div>
    </div>
  );
}
