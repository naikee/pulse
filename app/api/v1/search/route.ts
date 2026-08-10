import {
  apiPaginated,
  assertRateLimit,
  parseQuery,
  withApi,
} from "@/lib/api";
import { searchQuerySchema } from "@/server/schemas";
import { searchUsers, searchPosts, searchHashtags, searchMedia } from "@/features/search/api";
import { getSession } from "@/server/auth/session";

export const GET = withApi(async (request: Request) => {
  const url = new URL(request.url);
  const { q, type, limit, cursor } = parseQuery(searchQuerySchema, url.searchParams);
  await assertRateLimit(request, "search:read", { windowSeconds: 60, max: 60 });

  const session = await getSession();
  const viewerId = session?.user.id;

  if (type === "users") {
    const result = await searchUsers(q, viewerId, cursor, limit);
    return apiPaginated(result.items, {
      nextCursor: result.nextCursor,
      hasMore: result.hasMore,
      count: result.items.length,
      type,
    });
  }

  if (type === "hashtags") {
    const items = await searchHashtags(q, limit);
    return apiPaginated(items, { nextCursor: null, hasMore: false, count: items.length, type });
  }

  const result = type === "media"
    ? await searchMedia(q, viewerId, cursor, limit)
    : await searchPosts(q, viewerId, cursor, limit);

  return apiPaginated(result.items, {
    nextCursor: result.nextCursor,
    hasMore: result.hasMore,
    count: result.items.length,
    type,
  });
});
