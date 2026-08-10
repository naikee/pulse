import {
  apiResponse,
  assertRateLimit,
  parseJson,
  requireApiUser,
  withApi,
} from "@/lib/api";
import { reportBodySchema } from "@/server/schemas";
import { createReport } from "@/features/moderation/api";

export const POST = withApi(async (request: Request) => {
  const { user } = await requireApiUser();
  await assertRateLimit(request, "moderation:report", { userId: user.id, windowSeconds: 60, max: 10 });

  const input = await parseJson(reportBodySchema, request);
  await createReport(user.id, input);
  return apiResponse({ reported: true }, undefined, { status: 201 });
});
