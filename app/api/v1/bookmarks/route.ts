import {
  apiPaginated,
  assertRateLimit,
  parseQuery,
  requireApiUser,
  withApi,
} from "@/lib/api";
import { bookmarksQuerySchema } from "@/server/schemas";
import { getBookmarkedPosts } from "@/features/engagement/api";

export const GET = withApi(async (request: Request) => {
  const { user } = await requireApiUser();
  await assertRateLimit(request, "bookmarks:read", { userId: user.id });

  const { limit, cursor } = parseQuery(bookmarksQuerySchema, new URL(request.url).searchParams);
  const result = await getBookmarkedPosts(user.id, cursor, limit);

  return apiPaginated(result.items, {
    nextCursor: result.nextCursor,
    hasMore: result.hasMore,
    count: result.items.length,
  });
});
