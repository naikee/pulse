import {
  apiPaginated,
  apiResponse,
  assertRateLimit,
  parseJson,
  parseParams,
  parseQuery,
  requireApiUser,
  withApi,
} from "@/lib/api";
import {
  listIdParamsSchema,
  listMemberBodySchema,
  listMembersQuerySchema,
} from "@/server/schemas";
import { getListMembers, addListMember } from "@/features/lists/api";

type RouteContext = { params: Promise<{ id: string }> };

export const GET = withApi(async (request: Request, ctx: RouteContext) => {
  await assertRateLimit(request, "lists:read");
  const { id } = parseParams(listIdParamsSchema, await ctx.params);
  const { limit, cursor } = parseQuery(listMembersQuerySchema, new URL(request.url).searchParams);

  const result = await getListMembers(id, undefined, cursor, limit);
  return apiPaginated(result.items, {
    nextCursor: result.nextCursor,
    hasMore: result.hasMore,
    count: result.items.length,
  });
});

export const POST = withApi(async (request: Request, ctx: RouteContext) => {
  const { user } = await requireApiUser();
  const { id } = parseParams(listIdParamsSchema, await ctx.params);
  await assertRateLimit(request, "lists:members", { userId: user.id, windowSeconds: 60, max: 120 });

  const { userId } = await parseJson(listMemberBodySchema, request);
  const result = await addListMember(id, user.id, userId);

  return apiResponse(result, undefined, { status: 201 });
});
