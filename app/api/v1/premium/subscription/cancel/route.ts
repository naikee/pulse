import {
  apiResponse,
  assertRateLimit,
  requireApiUser,
  withApi,
} from "@/lib/api";
import { cancelSubscription } from "@/features/premium/api";

export const POST = withApi(async (request: Request) => {
  const { user } = await requireApiUser();
  await assertRateLimit(request, "premium:cancel", { userId: user.id, windowSeconds: 300, max: 10 });

  const state = await cancelSubscription(user.id);
  return apiResponse(state);
});
