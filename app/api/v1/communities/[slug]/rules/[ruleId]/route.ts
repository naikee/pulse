import {
  apiResponse,
  assertRateLimit,
  parseParams,
  requireApiUser,
  withApi,
} from "@/lib/api";
import { z } from "zod";
import { communitySlugParamsSchema } from "@/server/schemas";
import { deleteRule } from "@/features/communities/api";

const ruleIdSchema = communitySlugParamsSchema.extend({ ruleId: z.string().min(1) });

type RouteContext = { params: Promise<{ slug: string; ruleId: string }> };

export const DELETE = withApi(async (request: Request, ctx: RouteContext) => {
  const { user } = await requireApiUser();
  const { slug, ruleId } = parseParams(ruleIdSchema, await ctx.params);
  await assertRateLimit(request, "communities:rules", { userId: user.id, windowSeconds: 60, max: 10 });

  await deleteRule(slug, user.id, ruleId);
  return apiResponse({ success: true });
});
