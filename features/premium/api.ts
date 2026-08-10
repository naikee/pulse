import { db } from "@/server/db/prisma";
import { Conflict, NotFound } from "@/lib/api";
import type { PremiumTier } from "@prisma/client";

export interface PremiumState {
  subscription: {
    id: string;
    tier: PremiumTier;
    status: string;
    cancelAtPeriodEnd: boolean;
    currentPeriodEnd: Date | null;
    createdAt: Date;
  } | null;
  isPremium: boolean;
  isVerified: boolean;
}

export const PREMIUM_TIERS: Record<PremiumTier, { label: string; price: number; maxPostLength: number; editWindowMinutes: number }> = {
  PREMIUM: { label: "Premium", price: 399, maxPostLength: 2000, editWindowMinutes: 30 },
  PREMIUM_PLUS: { label: "Premium+", price: 799, maxPostLength: 5000, editWindowMinutes: 60 },
};

export const POST_MAX_LENGTH_STANDARD = 1000;
export const EDIT_WINDOW_MINUTES_STANDARD = 0;

export async function getSubscriptionState(userId: string): Promise<PremiumState> {
  const [subscription, profile] = await Promise.all([
    db.premiumSubscription.findUnique({
      where: { userId },
      select: {
        id: true,
        tier: true,
        status: true,
        cancelAtPeriodEnd: true,
        currentPeriodEnd: true,
        createdAt: true,
      },
    }),
    db.profile.findUnique({
      where: { userId },
      select: { isVerified: true },
    }),
  ]);

  const isPremium = subscription !== null && subscription.status === "ACTIVE";

  return {
    subscription,
    isPremium,
    isVerified: profile?.isVerified ?? false,
  };
}

/** Max post length for a user, based on active premium tier. */
export async function getMaxPostLength(userId: string): Promise<number> {
  const state = await getSubscriptionState(userId);
  if (!state.isPremium || !state.subscription) return POST_MAX_LENGTH_STANDARD;
  return PREMIUM_TIERS[state.subscription.tier].maxPostLength;
}

/** Edit window in minutes for a user; 0 = editing not allowed. */
export async function getEditWindowMinutes(userId: string): Promise<number> {
  const state = await getSubscriptionState(userId);
  if (!state.isPremium || !state.subscription) return EDIT_WINDOW_MINUTES_STANDARD;
  return PREMIUM_TIERS[state.subscription.tier].editWindowMinutes;
}

export async function subscribe(userId: string, tier: PremiumTier): Promise<PremiumState> {
  const existing = await db.premiumSubscription.findUnique({
    where: { userId },
    select: { id: true, status: true },
  });
  if (existing && existing.status === "ACTIVE") throw Conflict("You already have an active subscription");

  const now = new Date();
  const periodEnd = new Date(now);
  periodEnd.setDate(periodEnd.getDate() + 30);

  await db.$transaction(async (tx) => {
    await tx.premiumSubscription.upsert({
      where: { userId },
      create: {
        userId,
        tier,
        status: "ACTIVE",
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
      },
      update: {
        tier,
        status: "ACTIVE",
        cancelAtPeriodEnd: false,
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
      },
    });

    // Premium grants the blue badge while the subscription is active.
    await tx.profile.update({
      where: { userId },
      data: { isVerified: true },
    });
  });

  return getSubscriptionState(userId);
}

export async function cancelSubscription(userId: string): Promise<PremiumState> {
  const existing = await db.premiumSubscription.findUnique({
    where: { userId },
    select: { id: true, status: true },
  });
  if (!existing) throw NotFound("No subscription found");
  if (existing.status !== "ACTIVE") throw Conflict("You have no active subscription");

  await db.premiumSubscription.update({
    where: { userId },
    data: { status: "CANCELED", cancelAtPeriodEnd: true },
  });

  return getSubscriptionState(userId);
}
