import {
  apiResponse,
  assertRateLimit,
  parseParams,
  requireApiUser,
  withApi,
} from "@/lib/api";
import { communitySlugParamsSchema } from "@/server/schemas";
import { leaveCommunity } from "@/features/communities/api";

type RouteContext = { params: Promise<{ slug: string }> };

export const DELETE = withApi(async (request: Request, ctx: RouteContext) => {
  const { user } = await requireApiUser();
  const { slug } = parseParams(communitySlugParamsSchema, await ctx.params);
  await assertRateLimit(request, "communities:leave", { userId: user.id, windowSeconds: 60, max: 30 });

  const result = await leaveCommunity(slug, user.id);
  return apiResponse(result);
});
