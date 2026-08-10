import type { NotificationItem } from "@/features/notifications/api";

type NotificationDescriptor = {
  /** Verb phrase (e.g. "liked your post") — the actor name is rendered separately by the UI. */
  text: string;
  href: string;
};

/**
 * Derive human-readable text and a target link from a notification item.
 * For types that always reference an actor (LIKE, REPLY, ...) the returned
 * `text` is the verb phrase only; for actorless system notifications it is
 * the full sentence.
 */
export function describeNotification(n: NotificationItem): NotificationDescriptor {
  switch (n.type) {
    case "LIKE":
      return {
        text: "liked your post",
        href: n.post ? `/post/${n.post.id}` : "/notifications",
      };
    case "REPLY":
      return {
        text: "replied to your post",
        href: n.reply ? `/post/${n.reply.id}` : "/notifications",
      };
    case "MENTION":
      return {
        text: "mentioned you",
        href: n.post ? `/post/${n.post.id}` : "/notifications",
      };
    case "REPOST":
      return {
        text: "reposted your post",
        href: n.post ? `/post/${n.post.id}` : "/notifications",
      };
    case "QUOTE":
      return {
        text: "quoted your post",
        href: n.reply ? `/post/${n.reply.id}` : "/notifications",
      };
    case "FOLLOW":
      return {
        text: "followed you",
        href: n.actor?.username ? `/profile/${n.actor.username}` : "/notifications",
      };
    case "BOOKMARK":
      return {
        text: "bookmarked your post",
        href: n.post ? `/post/${n.post.id}` : "/notifications",
      };
    case "MESSAGE":
      return {
        text: "sent you a message",
        href: "/messages",
      };
    case "VERIFICATION":
      return { text: "Your account was verified", href: "/settings/account" };
    case "COMMUNITY":
      return { text: "Update from your community", href: "/communities" };
    case "PREMIUM":
      return { text: "Update about your subscription", href: "/settings/account" };
    case "SYSTEM":
    default:
      return { text: "New notification", href: "/notifications" };
  }
}
