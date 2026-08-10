import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSession } from "@/server/auth/session";
import { getSubscriptionState } from "@/features/premium/api";
import { PremiumManager, type PremiumSubscriptionState } from "@/components/premium/premium-manager";

export const metadata: Metadata = { title: "Premium" };

export default async function PremiumSettingsPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const state = await getSubscriptionState(session.user.id);
  const initial: PremiumSubscriptionState = {
    subscription: state.subscription
      ? {
          id: state.subscription.id,
          tier: state.subscription.tier,
          status: state.subscription.status,
          cancelAtPeriodEnd: state.subscription.cancelAtPeriodEnd,
          currentPeriodEnd: state.subscription.currentPeriodEnd?.toISOString() ?? null,
          createdAt: state.subscription.createdAt.toISOString(),
        }
      : null,
    isPremium: state.isPremium,
    isVerified: state.isVerified,
  };

  return (
    <div className="max-w-2xl space-y-6">
      <section>
        <h2 className="text-lg font-semibold">Premium</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Unlock a longer posting limit, post editing, and the blue verified badge.
        </p>
      </section>
      <PremiumManager initial={initial} />
    </div>
  );
}
