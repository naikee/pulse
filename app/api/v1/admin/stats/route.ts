import { apiResponse, assertRateLimit, requireApiRole, withApi } from "@/lib/api";
import { getAdminStats } from "@/features/admin/api";

export const GET = withApi(async (request: Request) => {
  const { user } = await requireApiRole("ADMIN", "MODERATOR");
  await assertRateLimit(request, "admin:stats", { userId: user.id });

  const stats = await getAdminStats();
  return apiResponse({ stats });
});
