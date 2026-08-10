import {
  apiResponse,
  assertRateLimit,
  parseJson,
  parseParams,
  requireApiUser,
  withApi,
} from "@/lib/api";
import { z } from "zod";
import { communitySlugParamsSchema, pinPostSchema } from "@/server/schemas";
import { getPinnedPosts, pinPost, unpinPost } from "@/features/communities/api";
import { getSession } from "@/server/auth/session";

const unpinSchema = z.object({ pinId: z.string().min(1) });

type RouteContext = { params: Promise<{ slug: string }> };

export const GET = withApi(async (request: Request, ctx: RouteContext) => {
  await assertRateLimit(request, "communities:read");
  const { slug } = parseParams(communitySlugParamsSchema, await ctx.params);

  const session = await getSession();
  const pins = await getPinnedPosts(slug, session?.user.id);
  return apiResponse({ pins });
});

export const POST = withApi(async (request: Request, ctx: RouteContext) => {
  const { user } = await requireApiUser();
  const { slug } = parseParams(communitySlugParamsSchema, await ctx.params);
  await assertRateLimit(request, "communities:pin", { userId: user.id, windowSeconds: 60, max: 30 });

  const { postId } = await parseJson(pinPostSchema, request);
  const pin = await pinPost(slug, user.id, postId);
  return apiResponse({ pin }, undefined, { status: 201 });
});

export const DELETE = withApi(async (request: Request, ctx: RouteContext) => {
  const { user } = await requireApiUser();
  const { slug } = parseParams(communitySlugParamsSchema, await ctx.params);
  await assertRateLimit(request, "communities:pin", { userId: user.id, windowSeconds: 60, max: 30 });

  const { pinId } = await parseJson(unpinSchema, request);
  await unpinPost(slug, user.id, pinId);
  return apiResponse({ success: true });
});
