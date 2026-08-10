import {
  apiPaginated,
  assertRateLimit,
  parseQuery,
  requireApiRole,
  withApi,
} from "@/lib/api";
import { reportsQuerySchema } from "@/server/schemas";
import { getReports } from "@/features/admin/api";

export const GET = withApi(async (request: Request) => {
  const { user } = await requireApiRole("ADMIN", "MODERATOR");
  await assertRateLimit(request, "admin:reports", { userId: user.id });

  const { limit, cursor, status, targetType } = parseQuery(
    reportsQuerySchema,
    new URL(request.url).searchParams
  );
  const result = await getReports({ status, targetType }, cursor, limit);

  return apiPaginated(result.items, {
    nextCursor: result.nextCursor,
    hasMore: result.hasMore,
    count: result.items.length,
  });
});
