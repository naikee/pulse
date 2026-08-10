import {
  apiResponse,
  assertRateLimit,
  parseQuery,
  withApi,
} from "@/lib/api";
import { trendsQuerySchema } from "@/server/schemas";
import { getTrendingHashtags, getSuggestedUsers } from "@/features/search/api";
import { getSession } from "@/server/auth/session";

export const GET = withApi(async (request: Request) => {
  const url = new URL(request.url);
  const { limit } = parseQuery(trendsQuerySchema, url.searchParams);
  await assertRateLimit(request, "trends:read", { windowSeconds: 60, max: 30 });

  const session = await getSession();
  const viewerId = session?.user.id;

  const [hashtags, suggestedUsers] = await Promise.all([
    getTrendingHashtags(limit),
    getSuggestedUsers(viewerId),
  ]);

  return apiResponse({ hashtags, suggestedUsers });
});
