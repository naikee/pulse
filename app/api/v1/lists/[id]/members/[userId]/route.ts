import {
  apiResponse,
  assertRateLimit,
  parseParams,
  requireApiUser,
  withApi,
} from "@/lib/api";
import { listMemberParamsSchema } from "@/server/schemas";
import { removeListMember } from "@/features/lists/api";

type RouteContext = { params: Promise<{ id: string; userId: string }> };

export const DELETE = withApi(async (request: Request, ctx: RouteContext) => {
  const { user } = await requireApiUser();
  const { id, userId } = parseParams(listMemberParamsSchema, await ctx.params);
  await assertRateLimit(request, "lists:members", { userId: user.id, windowSeconds: 60, max: 120 });

  const result = await removeListMember(id, user.id, userId);
  return apiResponse(result);
});
