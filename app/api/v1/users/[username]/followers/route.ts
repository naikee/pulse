import { apiPaginated, assertRateLimit, NotFound, parseParams, parseQuery, withApi } from "@/lib/api";
import { paginationQuerySchema, usernameParamsSchema } from "@/server/schemas";
import { db } from "@/server/db/prisma";
import { getFollowers } from "@/features/profiles/api";

export const GET = withApi(
  async (request: Request, { params }: { params: Promise<{ username: string }> }) => {
    await assertRateLimit(request, "followers:list");

    const { username } = parseParams(usernameParamsSchema, await params);
    const { limit, cursor } = parseQuery(paginationQuerySchema, new URL(request.url).searchParams);

    const profile = await db.profile.findUnique({
      where: { username: username.toLowerCase() },
      select: { userId: true },
    });
    if (!profile) throw NotFound("User not found");

    const result = await getFollowers(profile.userId, cursor, limit);
    return apiPaginated(result.items, {
      nextCursor: result.nextCursor,
      hasMore: result.hasMore,
      count: result.items.length,
    });
  }
);
