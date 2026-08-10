import {
  apiPaginated,
  assertRateLimit,
  parseQuery,
  requireApiUser,
  withApi,
} from "@/lib/api";
import { markNotificationsReadSchema, notificationsQuerySchema } from "@/server/schemas";
import { getNotifications, getUnreadCount, markNotificationsRead } from "@/features/notifications/api";

export const GET = withApi(async (request: Request) => {
  const { user } = await requireApiUser();
  await assertRateLimit(request, "notifications:read", { userId: user.id });

  const { limit, cursor } = parseQuery(notificationsQuerySchema, new URL(request.url).searchParams);
  const result = await getNotifications(user.id, cursor, limit);
  const unreadCount = await getUnreadCount(user.id);

  return apiPaginated(result.items, {
    nextCursor: result.nextCursor,
    hasMore: result.hasMore,
    count: result.items.length,
    unreadCount,
  });
});

export const PUT = withApi(async (request: Request) => {
  const { user } = await requireApiUser();
  await assertRateLimit(request, "notifications:read", { userId: user.id });

  let ids: string[] | undefined;
  const raw = await request.text();
  if (raw.trim()) {
    try {
      const parsed = markNotificationsReadSchema.safeParse(JSON.parse(raw));
      if (parsed.success) ids = parsed.data.ids;
    } catch {
      // malformed body → mark all as read
    }
  }

  await markNotificationsRead(user.id, ids);
  return new Response(null, { status: 204 });
});
