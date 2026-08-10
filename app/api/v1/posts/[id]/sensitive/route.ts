import {
  apiResponse,
  assertRateLimit,
  parseJson,
  parseParams,
  requireApiUser,
  withApi,
} from "@/lib/api";
import { z } from "zod";
import { sensitiveBodySchema } from "@/server/schemas";
import { setSensitive } from "@/features/moderation/api";

const postIdSchema = z.object({ id: z.string().min(1) });
type RouteContext = { params: Promise<{ id: string }> };

export const PUT = withApi(async (request: Request, ctx: RouteContext) => {
  const { user } = await requireApiUser();
  const { id } = parseParams(postIdSchema, await ctx.params);
  await assertRateLimit(request, "moderation:sensitive", { userId: user.id, windowSeconds: 60, max: 30 });

  const { sensitiveType } = await parseJson(sensitiveBodySchema, request);
  const result = await setSensitive(id, user.id, sensitiveType);
  return apiResponse(result);
});

export const DELETE = withApi(async (request: Request, ctx: RouteContext) => {
  const { user } = await requireApiUser();
  const { id } = parseParams(postIdSchema, await ctx.params);
  await assertRateLimit(request, "moderation:sensitive", { userId: user.id, windowSeconds: 60, max: 30 });

  const result = await setSensitive(id, user.id, null);
  return apiResponse(result);
});
