import {
  apiPaginated,
  assertRateLimit,
  parseQuery,
  requireApiRole,
  withApi,
} from "@/lib/api";
import { auditQuerySchema } from "@/server/schemas";
import { getAuditLog } from "@/features/admin/api";

export const GET = withApi(async (request: Request) => {
  const { user } = await requireApiRole("ADMIN");
  await assertRateLimit(request, "admin:audit", { userId: user.id });

  const { limit, cursor } = parseQuery(auditQuerySchema, new URL(request.url).searchParams);
  const result = await getAuditLog(cursor, limit);

  return apiPaginated(result.items, {
    nextCursor: result.nextCursor,
    hasMore: result.hasMore,
    count: result.items.length,
  });
});
