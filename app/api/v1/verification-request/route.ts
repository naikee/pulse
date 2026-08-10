import {
  apiResponse,
  assertRateLimit,
  parseJson,
  requireApiUser,
  withApi,
} from "@/lib/api";
import { verificationRequestSchema } from "@/server/schemas";
import { getVerificationState, requestVerification } from "@/features/verification/api";

export const GET = withApi(async (request: Request) => {
  const { user } = await requireApiUser();
  await assertRateLimit(request, "verification:read", { userId: user.id });

  const state = await getVerificationState(user.id);
  return apiResponse(state);
});

export const POST = withApi(async (request: Request) => {
  const { user } = await requireApiUser();
  await assertRateLimit(request, "verification:request", { userId: user.id, windowSeconds: 300, max: 5 });

  const input = await parseJson(verificationRequestSchema, request);
  const state = await requestVerification(user.id, input);
  return apiResponse(state, undefined, { status: 201 });
});
