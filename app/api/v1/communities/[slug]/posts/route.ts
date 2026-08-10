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
import { communitySlugParamsSchema, communityMembersQuerySchema, communityPostBodySchema } from "@/server/schemas";
import { getCommunityPosts, createCommunityPost } from "@/features/communities/api";
import { getSession } from "@/server/auth/session";

type RouteContext = { params: Promise<{ slug: string }> };

export const GET = withApi(async (request: Request, ctx: RouteContext) => {
  await assertRateLimit(request, "communities:read");
  const { slug } = parseParams(communitySlugParamsSchema, await ctx.params);
  const { limit, cursor } = parseQuery(communityMembersQuerySchema, new URL(request.url).searchParams);

  const session = await getSession();
  const result = await getCommunityPosts(slug, session?.user.id, cursor, limit);
  return apiPaginated(result.items, {
    nextCursor: result.nextCursor,
    hasMore: result.hasMore,
    count: result.items.length,
  });
});

export const POST = withApi(async (request: Request, ctx: RouteContext) => {
  const { user } = await requireApiUser();
  const { slug } = parseParams(communitySlugParamsSchema, await ctx.params);
  await assertRateLimit(request, "communities:post", { userId: user.id, windowSeconds: 60, max: 30 });

  const { content } = await parseJson(communityPostBodySchema, request);
  const result = await createCommunityPost(slug, user.id, content);
  return apiResponse(result, undefined, { status: 201 });
});
