import Link from "next/link";
import { cn, formatRelativeTime } from "@/lib/utils";
import type { ConversationItem } from "@/features/messages/api";

interface ConversationItemProps {
  conversation: ConversationItem;
  active?: boolean;
}

export function ConversationItem({ conversation, active = false }: ConversationItemProps) {
  const name = conversation.otherMember?.displayName ?? conversation.title ?? "Conversation";
  const preview = conversation.lastMessage?.content ?? "No messages yet";

  return (
    <Link
      href={`/messages/${conversation.id}`}
      className={cn(
        "flex gap-3 px-4 py-3 transition-colors hover:bg-accent/40",
        active && "bg-accent/50"
      )}
    >
      {conversation.otherMember?.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={conversation.otherMember.avatarUrl}
          alt={`${name}'s avatar`}
          className="h-11 w-11 shrink-0 rounded-full object-cover"
        />
      ) : (
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-bold text-primary">
          {name.slice(0, 1).toUpperCase()}
        </span>
      )}

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="truncate text-sm font-semibold">{name}</p>
          {conversation.lastMessage && (
            <time className="shrink-0 text-xs text-muted-foreground" dateTime={conversation.lastMessageAt}>
              {formatRelativeTime(conversation.lastMessageAt)}
            </time>
          )}
        </div>
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-sm text-muted-foreground">{preview}</p>
          {conversation.unreadCount > 0 && (
            <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold leading-none text-primary-foreground">
              {conversation.unreadCount > 99 ? "99+" : conversation.unreadCount}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
