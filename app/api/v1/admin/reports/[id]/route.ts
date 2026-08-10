import {
  apiResponse,
  assertRateLimit,
  ipFromRequest,
  parseJson,
  parseParams,
  requireApiRole,
  withApi,
} from "@/lib/api";
import { adminIdParamsSchema, resolveReportSchema } from "@/server/schemas";
import { resolveReport } from "@/features/admin/api";

export const PUT = withApi(async (request: Request, context: { params: Promise<{ id: string }> }) => {
  const { user } = await requireApiRole("ADMIN", "MODERATOR");
  await assertRateLimit(request, "admin:reports", { userId: user.id });

  const { id } = parseParams(adminIdParamsSchema, await context.params);
  const body = await parseJson(resolveReportSchema, request);
  const ip = ipFromRequest(request);

  await resolveReport(id, user.id, body.status, body.note, ip);
  return apiResponse({ ok: true });
});
