import {
  apiResponse,
  assertRateLimit,
  parseParams,
  requireApiUser,
  withApi,
} from "@/lib/api";
import { communitySlugParamsSchema } from "@/server/schemas";
import { joinCommunity } from "@/features/communities/api";

type RouteContext = { params: Promise<{ slug: string }> };

export const POST = withApi(async (request: Request, ctx: RouteContext) => {
  const { user } = await requireApiUser();
  const { slug } = parseParams(communitySlugParamsSchema, await ctx.params);
  await assertRateLimit(request, "communities:join", { userId: user.id, windowSeconds: 60, max: 30 });

  const result = await joinCommunity(slug, user.id);
  return apiResponse(result, undefined, { status: 201 });
});
