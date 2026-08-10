import {
  apiResponse,
  assertRateLimit,
  ipFromRequest,
  parseJson,
  parseParams,
  requireApiRole,
  withApi,
} from "@/lib/api";
import { adminIdParamsSchema, updateUserRoleSchema } from "@/server/schemas";
import { updateUserRole } from "@/features/admin/api";

export const PUT = withApi(async (request: Request, context: { params: Promise<{ id: string }> }) => {
  const { user } = await requireApiRole("ADMIN");
  await assertRateLimit(request, "admin:users", { userId: user.id });

  const { id } = parseParams(adminIdParamsSchema, await context.params);
  const body = await parseJson(updateUserRoleSchema, request);
  const ip = ipFromRequest(request);

  await updateUserRole(id, user.id, body.role, ip);
  return apiResponse({ ok: true });
});
