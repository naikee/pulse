import {
  apiResponse,
  assertRateLimit,
  parseJson,
  requireApiUser,
  withApi,
} from "@/lib/api";
import { premiumTierSchema } from "@/server/schemas";
import { getSubscriptionState, subscribe } from "@/features/premium/api";

export const GET = withApi(async (request: Request) => {
  const { user } = await requireApiUser();
  await assertRateLimit(request, "premium:read", { userId: user.id });

  const state = await getSubscriptionState(user.id);
  return apiResponse(state);
});

export const POST = withApi(async (request: Request) => {
  const { user } = await requireApiUser();
  await assertRateLimit(request, "premium:subscribe", { userId: user.id, windowSeconds: 300, max: 10 });

  const input = await parseJson(premiumTierSchema, request);
  const state = await subscribe(user.id, input.tier);
  return apiResponse(state);
});
