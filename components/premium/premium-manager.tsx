"use client";

import { useState } from "react";
import { toast } from "sonner";
import { BadgeCheck, Crown, Loader2, Sparkles } from "lucide-react";

export interface PremiumSubscriptionState {
  subscription: {
    id: string;
    tier: "PREMIUM" | "PREMIUM_PLUS";
    status: string;
    cancelAtPeriodEnd: boolean;
    currentPeriodEnd: string | null;
    createdAt: string;
  } | null;
  isPremium: boolean;
  isVerified: boolean;
}

interface TierCard {
  tier: "PREMIUM" | "PREMIUM_PLUS";
  label: string;
  price: string;
  features: string[];
  highlight?: boolean;
}

const TIERS: TierCard[] = [
  {
    tier: "PREMIUM",
    label: "Premium",
    price: "$3.99/mo",
    features: ["Blue verified badge", "Posts up to 2,000 characters", "30-minute edit window", "Priority ranking"],
  },
  {
    tier: "PREMIUM_PLUS",
    label: "Premium+",
    price: "$7.99/mo",
    features: ["Everything in Premium", "Posts up to 5,000 characters", "60-minute edit window", "Early access to new features"],
    highlight: true,
  },
];

interface PremiumManagerProps {
  initial: PremiumSubscriptionState;
}

export function PremiumManager({ initial }: PremiumManagerProps) {
  const [state, setState] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);

  async function subscribe(tier: "PREMIUM" | "PREMIUM_PLUS") {
    if (busy) return;
    setBusy(`sub-${tier}`);
    try {
      const res = await fetch("/api/v1/premium/subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json?.error?.message ?? "Failed to activate subscription");
        return;
      }
      setState(json.data);
      toast.success(`${tier === "PREMIUM" ? "Premium" : "Premium+"} activated`);
    } finally {
      setBusy(null);
    }
  }

  async function cancel() {
    if (busy) return;
    setBusy("cancel");
    try {
      const res = await fetch("/api/v1/premium/subscription/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json?.error?.message ?? "Failed to cancel subscription");
        return;
      }
      setState(json.data);
      toast.success("Subscription canceled");
    } finally {
      setBusy(null);
    }
  }

  if (state.isPremium && state.subscription) {
    const tier = TIERS.find((t) => t.tier === state.subscription!.tier);
    return (
      <div className="space-y-6">
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-6">
          <div className="flex items-center gap-2">
            <Crown className="h-6 w-6 text-primary" aria-hidden="true" />
            <h2 className="text-lg font-semibold">You&apos;re on {tier?.label}</h2>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            {state.subscription.currentPeriodEnd
              ? `Renews on ${new Date(state.subscription.currentPeriodEnd).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}`
              : "Active subscription"}
            {" · "}
            {tier?.price}
          </p>
          {state.subscription.cancelAtPeriodEnd && (
            <p className="mt-2 text-xs font-medium text-amber-600 dark:text-amber-400">
              Cancellation scheduled — the subscription ends at the end of the period.
            </p>
          )}
        </div>

        <div className="rounded-xl border border-border p-4">
          <h3 className="text-sm font-semibold">Included</h3>
          <ul className="mt-3 space-y-2">
            {tier?.features.map((feature) => (
              <li key={feature} className="flex items-center gap-2 text-sm text-muted-foreground">
                <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
                {feature}
              </li>
            ))}
          </ul>
        </div>

        <button
          type="button"
          onClick={cancel}
          disabled={busy !== null || state.subscription.cancelAtPeriodEnd}
          className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-semibold text-destructive transition hover:bg-destructive/10 disabled:opacity-50"
        >
          {busy === "cancel" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Cancel subscription
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        Upgrade to unlock longer posts, an edit window, and the blue verified badge.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {TIERS.map((tier) => (
          <div
            key={tier.tier}
            className={`flex flex-col rounded-xl border p-5 ${tier.highlight ? "border-primary/40 bg-primary/5" : "border-border"}`}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">{tier.label}</h3>
              {tier.highlight && (
                <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                  Popular
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{tier.price}</p>
            <ul className="mt-4 flex-1 space-y-2">
              {tier.features.map((feature) => (
                <li key={feature} className="flex items-center gap-2 text-sm text-muted-foreground">
                  <BadgeCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                  {feature}
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => subscribe(tier.tier)}
              disabled={busy !== null}
              className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50"
            >
              {busy === `sub-${tier.tier}` && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Subscribe
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
