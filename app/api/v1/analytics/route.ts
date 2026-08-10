import {
  apiResponse,
  assertRateLimit,
  parseQuery,
  requireApiUser,
  withApi,
} from "@/lib/api";
import { analyticsQuerySchema } from "@/server/schemas";
import { getProfileAnalytics } from "@/features/analytics/api";

export const GET = withApi(async (request: Request) => {
  const { user } = await requireApiUser();
  await assertRateLimit(request, "analytics:read", { userId: user.id });

  const { days } = parseQuery(analyticsQuerySchema, new URL(request.url).searchParams);
  const analytics = await getProfileAnalytics(user.id, days);

  return apiResponse(analytics);
});
