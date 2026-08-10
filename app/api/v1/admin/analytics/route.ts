import {
  apiResponse,
  assertRateLimit,
  parseQuery,
  requireApiRole,
  withApi,
} from "@/lib/api";
import { analyticsQuerySchema } from "@/server/schemas";
import { getAdminAnalytics } from "@/features/analytics/api";

export const GET = withApi(async (request: Request) => {
  const { user } = await requireApiRole("ADMIN", "MODERATOR");
  await assertRateLimit(request, "analytics:admin:read", { userId: user.id });

  const { days } = parseQuery(analyticsQuerySchema, new URL(request.url).searchParams);
  const analytics = await getAdminAnalytics(days);

  return apiResponse(analytics);
});
