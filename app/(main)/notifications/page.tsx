import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSession } from "@/server/auth/session";
import { getNotifications } from "@/features/notifications/api";
import { NotificationList } from "@/components/notifications/notification-list";
import { MarkNotificationsRead } from "@/components/notifications/mark-notifications-read";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const result = await getNotifications(session.user.id, undefined, 30);

  const initialNotifications = {
    data: result.items,
    meta: {
      nextCursor: result.nextCursor,
      hasMore: result.hasMore,
      count: result.items.length,
    },
  };

  return (
    <div className="mx-auto max-w-xl border-x border-border">
      <div className="sticky top-0 z-10 border-b border-border bg-background/80 px-4 py-3 backdrop-blur">
        <h1 className="text-lg font-bold">Notifications</h1>
      </div>
      <MarkNotificationsRead />
      <NotificationList initialNotifications={initialNotifications} />
    </div>
  );
}
