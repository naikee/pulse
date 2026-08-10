import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSession } from "@/server/auth/session";
import { getAdminAnalytics } from "@/features/analytics/api";
import { AnalyticsBarChart } from "@/components/analytics/analytics-bar-chart";
import { formatCount } from "@/lib/utils";

export const metadata: Metadata = { title: "Analytics — Admin" };

function TotalsCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-border p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
    </div>
  );
}

export default async function AdminAnalyticsPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const role = (session.user as Record<string, unknown>).role as string | undefined;
  if (role !== "ADMIN" && role !== "MODERATOR") redirect("/home");

  const analytics = await getAdminAnalytics(30);

  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-2xl font-extrabold tracking-tight">Analytics</h1>
        <p className="mt-1 text-sm text-muted-foreground">Platform activity over the last 30 days.</p>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <TotalsCard label="New users" value={formatCount(analytics.totals.users)} />
        <TotalsCard label="New posts" value={formatCount(analytics.totals.posts)} />
        <TotalsCard label="Impressions" value={formatCount(analytics.totals.impressions)} />
        <TotalsCard label="Likes" value={formatCount(analytics.totals.likes)} />
        <TotalsCard label="Reposts" value={formatCount(analytics.totals.reposts)} />
        <TotalsCard label="Replies" value={formatCount(analytics.totals.replies)} />
        <TotalsCard label="Messages" value={formatCount(analytics.totals.messages)} />
        <TotalsCard label="Reports" value={formatCount(analytics.totals.reports)} />
        <TotalsCard
          label="Active subs"
          value={formatCount(analytics.totals.activeSubscriptions)}
        />
        <TotalsCard
          label="Revenue"
          value={`$${((analytics.totals.premiumRevenueCents ?? 0) / 100).toFixed(2)}`}
        />
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Activity</h2>
        <div className="rounded-xl border border-border p-4">
          <AnalyticsBarChart
            data={analytics.series}
            keys={["dau", "newUsers", "newPosts", "likes"]}
            labels={{ dau: "DAU", newUsers: "New users", newPosts: "New posts", likes: "Likes" }}
          />
        </div>
      </section>
    </div>
  );
}
