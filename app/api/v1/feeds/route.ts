import { apiPaginated, assertRateLimit, parseQuery, requireApiUser, withApi } from "@/lib/api";
import { feedQuerySchema } from "@/server/schemas";
import { getFeed } from "@/features/timeline/api";

export const GET = withApi(async (request: Request) => {
  const { user } = await requireApiUser();
  await assertRateLimit(request, "feeds:read", { userId: user.id });

  const { tab, limit, cursor } = parseQuery(feedQuerySchema, new URL(request.url).searchParams);
  const result = await getFeed(tab, user.id, cursor, limit);

  return apiPaginated(result.items, {
    nextCursor: result.nextCursor,
    hasMore: result.hasMore,
    count: result.items.length,
    tab,
  });
});
