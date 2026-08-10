import {
  apiPaginated,
  assertRateLimit,
  parseQuery,
  requireApiRole,
  withApi,
} from "@/lib/api";
import { usersQuerySchema } from "@/server/schemas";
import { getUsers } from "@/features/admin/api";

export const GET = withApi(async (request: Request) => {
  const { user } = await requireApiRole("ADMIN");
  await assertRateLimit(request, "admin:users", { userId: user.id });

  const { limit, cursor, q } = parseQuery(usersQuerySchema, new URL(request.url).searchParams);
  const result = await getUsers(q, cursor, limit);

  return apiPaginated(result.items, {
    nextCursor: result.nextCursor,
    hasMore: result.hasMore,
    count: result.items.length,
  });
});
