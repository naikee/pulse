import {
  apiResponse,
  assertRateLimit,
  parseJson,
  parseParams,
  requireApiUser,
  withApi,
} from "@/lib/api";
import { communitySlugParamsSchema, ruleInputSchema } from "@/server/schemas";
import { getCommunityRules, addRule } from "@/features/communities/api";
import { getSession } from "@/server/auth/session";

type RouteContext = { params: Promise<{ slug: string }> };

export const GET = withApi(async (request: Request, ctx: RouteContext) => {
  await assertRateLimit(request, "communities:read");
  const { slug } = parseParams(communitySlugParamsSchema, await ctx.params);

  const session = await getSession();
  const rules = await getCommunityRules(slug, session?.user.id);
  return apiResponse({ rules });
});

export const POST = withApi(async (request: Request, ctx: RouteContext) => {
  const { user } = await requireApiUser();
  const { slug } = parseParams(communitySlugParamsSchema, await ctx.params);
  await assertRateLimit(request, "communities:rules", { userId: user.id, windowSeconds: 60, max: 10 });

  const { text } = await parseJson(ruleInputSchema, request);
  const rule = await addRule(slug, user.id, text);
  return apiResponse({ rule }, undefined, { status: 201 });
});
