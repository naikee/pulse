import {
  apiResponse,
  assertRateLimit,
  parseParams,
  requireApiUser,
  withApi,
} from "@/lib/api";
import { blockMuteParamsSchema } from "@/server/schemas";
import { blockUser, unblockUser } from "@/features/moderation/api";

type RouteContext = { params: Promise<{ username: string }> };

export const POST = withApi(async (request: Request, ctx: RouteContext) => {
  const { user } = await requireApiUser();
  const { username } = parseParams(blockMuteParamsSchema, await ctx.params);
  await assertRateLimit(request, "moderation:block", { userId: user.id, windowSeconds: 60, max: 30 });

  await blockUser(user.id, username);
  return apiResponse({ blocked: true });
});

export const DELETE = withApi(async (request: Request, ctx: RouteContext) => {
  const { user } = await requireApiUser();
  const { username } = parseParams(blockMuteParamsSchema, await ctx.params);
  await assertRateLimit(request, "moderation:block", { userId: user.id, windowSeconds: 60, max: 30 });

  await unblockUser(user.id, username);
  return apiResponse({ blocked: false });
});
