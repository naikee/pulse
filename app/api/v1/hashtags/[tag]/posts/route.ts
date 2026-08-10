import {
  apiPaginated,
  assertRateLimit,
  parseQuery,
  withApi,
} from "@/lib/api";
import { paginationQuerySchema } from "@/server/schemas";
import { getHashtagPosts } from "@/features/search/api";
import { getSession } from "@/server/auth/session";

type RouteContext = { params: Promise<{ tag: string }> };

export const GET = withApi(async (request: Request, ctx: RouteContext) => {
  const { tag } = await ctx.params;
  const { limit, cursor } = parseQuery(paginationQuerySchema, new URL(request.url).searchParams);
  await assertRateLimit(request, "search:read", { windowSeconds: 60, max: 60 });

  const session = await getSession();
  const result = await getHashtagPosts(tag, session?.user.id, cursor, limit);
  return apiPaginated(result.items, {
    nextCursor: result.nextCursor,
    hasMore: result.hasMore,
    count: result.items.length,
  });
});
