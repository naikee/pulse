import {
  apiResponse,
  assertRateLimit,
  parseJson,
  parseParams,
  requireApiUser,
  withApi,
} from "@/lib/api";
import { communitySlugParamsSchema, updateCommunitySchema } from "@/server/schemas";
import { getCommunityBySlugFull, updateCommunity, deleteCommunity } from "@/features/communities/api";
import { getSession } from "@/server/auth/session";

type RouteContext = { params: Promise<{ slug: string }> };

export const GET = withApi(async (request: Request, ctx: RouteContext) => {
  await assertRateLimit(request, "communities:read");
  const { slug } = parseParams(communitySlugParamsSchema, await ctx.params);

  const session = await getSession();
  const community = await getCommunityBySlugFull(slug, session?.user.id);
  return apiResponse({ community });
});

export const PATCH = withApi(async (request: Request, ctx: RouteContext) => {
  const { user } = await requireApiUser();
  const { slug } = parseParams(communitySlugParamsSchema, await ctx.params);
  await assertRateLimit(request, "communities:update", { userId: user.id, windowSeconds: 60, max: 30 });

  const input = await parseJson(updateCommunitySchema, request);
  const community = await updateCommunity(slug, user.id, input);
  return apiResponse({ community });
});

export const DELETE = withApi(async (request: Request, ctx: RouteContext) => {
  const { user } = await requireApiUser();
  const { slug } = parseParams(communitySlugParamsSchema, await ctx.params);
  await assertRateLimit(request, "communities:delete", { userId: user.id, windowSeconds: 60, max: 10 });

  await deleteCommunity(slug, user.id);
  return apiResponse({ success: true });
});
