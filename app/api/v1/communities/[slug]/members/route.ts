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
import { z } from "zod";
import {
  communitySlugParamsSchema,
  communityMembersQuerySchema,
  updateMemberRoleSchema,
} from "@/server/schemas";
import { getCommunityMembers, updateMemberRole, removeMember } from "@/features/communities/api";

const memberBodySchema = z.object({ userId: z.string().min(1) });

type RouteContext = { params: Promise<{ slug: string }> };

export const GET = withApi(async (request: Request, ctx: RouteContext) => {
  await assertRateLimit(request, "communities:read");
  const { slug } = parseParams(communitySlugParamsSchema, await ctx.params);
  const { limit, cursor } = parseQuery(communityMembersQuerySchema, new URL(request.url).searchParams);

  const result = await getCommunityMembers(slug, undefined, cursor, limit);
  return apiPaginated(result.items, {
    nextCursor: result.nextCursor,
    hasMore: result.hasMore,
    count: result.items.length,
  });
});

export const POST = withApi(async (request: Request, ctx: RouteContext) => {
  const { user } = await requireApiUser();
  const { slug } = parseParams(communitySlugParamsSchema, await ctx.params);
  await assertRateLimit(request, "communities:members", { userId: user.id, windowSeconds: 60, max: 30 });

  const body = await parseJson(updateMemberRoleSchema.extend({
    userId: z.string().min(1),
  }), request);
  await updateMemberRole(slug, user.id, body.userId, body.role);
  return apiResponse({ success: true }, undefined, { status: 201 });
});

export const DELETE = withApi(async (request: Request, ctx: RouteContext) => {
  const { user } = await requireApiUser();
  const { slug } = parseParams(communitySlugParamsSchema, await ctx.params);
  await assertRateLimit(request, "communities:members", { userId: user.id, windowSeconds: 60, max: 30 });

  const { userId } = await parseJson(memberBodySchema, request);
  await removeMember(slug, user.id, userId);
  return apiResponse({ success: true });
});
