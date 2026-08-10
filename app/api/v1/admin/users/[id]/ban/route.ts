import {
  apiResponse,
  assertRateLimit,
  ipFromRequest,
  parseJson,
  parseParams,
  requireApiRole,
  withApi,
} from "@/lib/api";
import { adminIdParamsSchema, banUserSchema } from "@/server/schemas";
import { banUser, unbanUser } from "@/features/admin/api";

export const PUT = withApi(async (request: Request, context: { params: Promise<{ id: string }> }) => {
  const { user } = await requireApiRole("ADMIN");
  await assertRateLimit(request, "admin:users", { userId: user.id });

  const { id } = parseParams(adminIdParamsSchema, await context.params);
  const body = await parseJson(banUserSchema, request);
  const ip = ipFromRequest(request);

  await banUser(id, user.id, body.reason, body.durationDays, ip);
  return apiResponse({ ok: true });
});

export const DELETE = withApi(async (request: Request, context: { params: Promise<{ id: string }> }) => {
  const { user } = await requireApiRole("ADMIN");
  await assertRateLimit(request, "admin:users", { userId: user.id });

  const { id } = parseParams(adminIdParamsSchema, await context.params);
  const ip = ipFromRequest(request);

  await unbanUser(id, user.id, ip);
  return apiResponse({ ok: true });
});
