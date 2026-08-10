import {
  apiPaginated,
  assertRateLimit,
  parseQuery,
  requireApiUser,
  withApi,
} from "@/lib/api";
import { paginationQuerySchema } from "@/server/schemas";
import { getBlockedUsers } from "@/features/moderation/api";

export const GET = withApi(async (request: Request) => {
  const { user } = await requireApiUser();
  await assertRateLimit(request, "moderation:read", { userId: user.id, windowSeconds: 60, max: 30 });

  const { limit, cursor } = parseQuery(paginationQuerySchema, new URL(request.url).searchParams);
  const result = await getBlockedUsers(user.id, cursor, limit);
  return apiPaginated(result.items, {
    nextCursor: result.nextCursor,
    hasMore: result.hasMore,
    count: result.items.length,
  });
});
