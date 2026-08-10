import {
  apiResponse,
  assertRateLimit,
  parseJson,
  parseParams,
  requireApiUser,
  withApi,
} from "@/lib/api";
import { blockMuteParamsSchema, muteBodySchema } from "@/server/schemas";
import { muteUser, unmuteUser } from "@/features/moderation/api";

type RouteContext = { params: Promise<{ username: string }> };

export const POST = withApi(async (request: Request, ctx: RouteContext) => {
  const { user } = await requireApiUser();
  const { username } = parseParams(blockMuteParamsSchema, await ctx.params);
  await assertRateLimit(request, "moderation:mute", { userId: user.id, windowSeconds: 60, max: 30 });

  const { expiresInDays } = await parseJson(muteBodySchema, request);
  await muteUser(user.id, username, expiresInDays);
  return apiResponse({ muted: true });
});

export const DELETE = withApi(async (request: Request, ctx: RouteContext) => {
  const { user } = await requireApiUser();
  const { username } = parseParams(blockMuteParamsSchema, await ctx.params);
  await assertRateLimit(request, "moderation:mute", { userId: user.id, windowSeconds: 60, max: 30 });

  await unmuteUser(user.id, username);
  return apiResponse({ muted: false });
});
