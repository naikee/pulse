import { cn, formatRelativeTime } from "@/lib/utils";
import type { MessageItem } from "@/features/messages/api";

interface MessageBubbleProps {
  message: MessageItem;
  mine: boolean;
}

export function MessageBubble({ message, mine }: MessageBubbleProps) {
  const isDeleted = message.deletedAt !== null;
  const body = isDeleted ? "This message was deleted" : message.content ?? "";

  return (
    <div className={cn("flex", mine ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[75%] rounded-2xl px-3.5 py-2",
          mine
            ? "rounded-br-md bg-primary text-primary-foreground"
            : "rounded-bl-md bg-muted text-foreground"
        )}
      >
        <p className={cn("text-sm whitespace-pre-wrap break-words", isDeleted && "italic opacity-60")}>
          {body}
        </p>
        <time
          className={cn(
            "mt-0.5 block text-[11px]",
            mine ? "text-primary-foreground/70" : "text-muted-foreground"
          )}
          dateTime={message.createdAt}
        >
          {formatRelativeTime(message.createdAt)}
        </time>
      </div>
    </div>
  );
}
