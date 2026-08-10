import {
  apiResponse,
  assertRateLimit,
  parseParams,
  requireApiUser,
  withApi,
} from "@/lib/api";
import { engagementPostIdParamsSchema } from "@/server/schemas";
import { toggleBookmark } from "@/features/engagement/api";

type RouteContext = { params: Promise<{ id: string }> };

export const POST = withApi(async (request: Request, ctx: RouteContext) => {
  const { user } = await requireApiUser();
  const { id } = parseParams(engagementPostIdParamsSchema, await ctx.params);
  await assertRateLimit(request, "engage:bookmark", { userId: user.id, windowSeconds: 60, max: 60 });

  const result = await toggleBookmark(user.id, id);
  return apiResponse({ active: result.active, bookmarkCount: result.count });
});

export const DELETE = withApi(async (request: Request, ctx: RouteContext) => {
  const { user } = await requireApiUser();
  const { id } = parseParams(engagementPostIdParamsSchema, await ctx.params);
  await assertRateLimit(request, "engage:bookmark", { userId: user.id, windowSeconds: 60, max: 60 });

  const result = await toggleBookmark(user.id, id);
  return apiResponse({ active: result.active, bookmarkCount: result.count });
});
