import {
  apiPaginated,
  assertRateLimit,
  parseQuery,
  requireApiRole,
  withApi,
} from "@/lib/api";
import { verificationsQuerySchema } from "@/server/schemas";
import { getVerificationRequests } from "@/features/admin/api";

export const GET = withApi(async (request: Request) => {
  const { user } = await requireApiRole("ADMIN", "MODERATOR");
  await assertRateLimit(request, "admin:verifications", { userId: user.id });

  const { limit, cursor, status } = parseQuery(
    verificationsQuerySchema,
    new URL(request.url).searchParams
  );
  const result = await getVerificationRequests(status, cursor, limit);

  return apiPaginated(result.items, {
    nextCursor: result.nextCursor,
    hasMore: result.hasMore,
    count: result.items.length,
  });
});
