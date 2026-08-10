import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/server/db/prisma";
import { cleanupUsers, createTestUser } from "@/tests/factories/users";
import {
  cancelSubscription,
  getEditWindowMinutes,
  getMaxPostLength,
  getSubscriptionState,
  subscribe,
  POST_MAX_LENGTH_STANDARD,
  EDIT_WINDOW_MINUTES_STANDARD,
} from "@/features/premium/api";

const PREFIX = "itpm";

describe("premium subscriptions", () => {
  let user: Awaited<ReturnType<typeof createTestUser>>;

  beforeAll(async () => {
    await cleanupUsers(PREFIX);
    user = await createTestUser(PREFIX);
  });

  afterAll(async () => {
    await cleanupUsers(PREFIX);
  });

  it("starts with no subscription and standard limits", async () => {
    const state = await getSubscriptionState(user.id);
    expect(state.isPremium).toBe(false);
    expect(state.isVerified).toBe(false);
    expect(state.subscription).toBeNull();
    expect(await getMaxPostLength(user.id)).toBe(POST_MAX_LENGTH_STANDARD);
    expect(await getEditWindowMinutes(user.id)).toBe(EDIT_WINDOW_MINUTES_STANDARD);
  });

  it("activates premium and grants the verified badge", async () => {
    const state = await subscribe(user.id, "PREMIUM");
    expect(state.isPremium).toBe(true);
    expect(state.isVerified).toBe(true);
    expect(state.subscription?.status).toBe("ACTIVE");
    expect(state.subscription?.tier).toBe("PREMIUM");

    const profile = await db.profile.findUnique({ where: { userId: user.id }, select: { isVerified: true } });
    expect(profile?.isVerified).toBe(true);
  });

  it("upgrades limits for premium users", async () => {
    expect(await getMaxPostLength(user.id)).toBeGreaterThan(POST_MAX_LENGTH_STANDARD);
    expect(await getEditWindowMinutes(user.id)).toBeGreaterThan(0);
  });

  it("blocks a second subscription while active", async () => {
    await expect(subscribe(user.id, "PREMIUM_PLUS")).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("cancels the subscription", async () => {
    const state = await cancelSubscription(user.id);
    expect(state.isPremium).toBe(false);
    expect(state.subscription?.status).toBe("CANCELED");
  });

  it("allows resubscribing after cancel", async () => {
    const state = await subscribe(user.id, "PREMIUM_PLUS");
    expect(state.isPremium).toBe(true);
    expect(state.subscription?.tier).toBe("PREMIUM_PLUS");
  });
});
