import Link from "next/link";
import { Heart, MessageCircle, Repeat2, AtSign, Bookmark as BookmarkIcon, UserPlus } from "lucide-react";
import type { NotificationItem as NotificationItemType } from "@/features/notifications/api";
import { describeNotification } from "@/features/notifications/text";
import { cn, formatRelativeTime } from "@/lib/utils";

const TYPE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  LIKE: Heart,
  REPLY: MessageCircle,
  REPOST: Repeat2,
  QUOTE: Repeat2,
  MENTION: AtSign,
  FOLLOW: UserPlus,
  BOOKMARK: BookmarkIcon,
};

interface NotificationItemProps {
  notification: NotificationItemType;
}

export function NotificationItem({ notification }: NotificationItemProps) {
  const { text, href } = describeNotification(notification);
  const Icon = TYPE_ICONS[notification.type];
  const unread = notification.readAt === null;

  return (
    <Link
      href={href}
      className={cn(
        "flex gap-3 px-4 py-3 transition-colors hover:bg-accent/40",
        unread && "bg-accent/20"
      )}
    >
      {notification.actor ? (
        notification.actor.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={notification.actor.avatarUrl}
            alt={`${notification.actor.displayName}'s avatar`}
            className="h-10 w-10 shrink-0 rounded-full object-cover"
          />
        ) : (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-bold text-primary">
            {(notification.actor.displayName ?? "U").slice(0, 1).toUpperCase()}
          </span>
        )
      ) : (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm text-muted-foreground">
          ?
        </span>
      )}

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          {Icon && <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />}
          <p className="text-sm leading-snug">
            {notification.actor && (
              <>
                <span className="font-semibold">{notification.actor.displayName}</span>{" "}
              </>
            )}
            {text}
          </p>
        </div>
        {notification.post?.content && (
          <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
            {notification.post.content}
          </p>
        )}
        <time
          className="mt-0.5 block text-xs text-muted-foreground"
          dateTime={notification.createdAt}
        >
          {formatRelativeTime(notification.createdAt)}
        </time>
      </div>

      {unread && (
        <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-primary" aria-label="Unread" />
      )}
    </Link>
  );
}
