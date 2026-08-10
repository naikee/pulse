import {
  apiPaginated,
  apiResponse,
  assertRateLimit,
  parseJson,
  requireApiUser,
  withApi,
} from "@/lib/api";
import { createCommunitySchema } from "@/server/schemas";
import { getCommunities, createCommunity } from "@/features/communities/api";

export const GET = withApi(async (request: Request) => {
  const url = new URL(request.url);
  const limit = Math.min(Math.max(parseInt(url.searchParams.get("limit") ?? "20", 10) || 20, 1), 100);
  const cursor = url.searchParams.get("cursor") || undefined;
  await assertRateLimit(request, "communities:read");

  const result = await getCommunities(undefined, cursor, limit);
  return apiPaginated(result.items, {
    nextCursor: result.nextCursor,
    hasMore: result.hasMore,
    count: result.items.length,
  });
});

export const POST = withApi(async (request: Request) => {
  const { user } = await requireApiUser();
  await assertRateLimit(request, "communities:create", { userId: user.id, windowSeconds: 60, max: 10 });

  const input = await parseJson(createCommunitySchema, request);
  const community = await createCommunity({ ownerId: user.id, ...input });
  return apiResponse({ community }, undefined, { status: 201 });
});
