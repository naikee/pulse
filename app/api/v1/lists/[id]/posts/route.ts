import {
  apiPaginated,
  assertRateLimit,
  parseParams,
  parseQuery,
  withApi,
} from "@/lib/api";
import { listIdParamsSchema, listMembersQuerySchema } from "@/server/schemas";
import { getListPosts } from "@/features/lists/api";
import { getSession } from "@/server/auth/session";

type RouteContext = { params: Promise<{ id: string }> };

export const GET = withApi(async (request: Request, ctx: RouteContext) => {
  await assertRateLimit(request, "lists:read");
  const { id } = parseParams(listIdParamsSchema, await ctx.params);
  const { limit, cursor } = parseQuery(listMembersQuerySchema, new URL(request.url).searchParams);

  const session = await getSession();
  const result = await getListPosts(id, session?.user.id, cursor, limit);

  return apiPaginated(result.items, {
    nextCursor: result.nextCursor,
    hasMore: result.hasMore,
    count: result.items.length,
    listId: id,
  });
});
