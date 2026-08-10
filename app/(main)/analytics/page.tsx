import { redirect } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { getSession } from "@/server/auth/session";
import { getProfileAnalytics } from "@/features/analytics/api";
import { AnalyticsBarChart } from "@/components/analytics/analytics-bar-chart";
import { formatCount } from "@/lib/utils";

export const metadata: Metadata = { title: "Analytics" };

function TotalsCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-border p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
    </div>
  );
}

export default async function AnalyticsPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const analytics = await getProfileAnalytics(session.user.id, 30);

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-8">
      <section>
        <h1 className="text-2xl font-bold tracking-tight">Your analytics</h1>
        <p className="mt-1 text-sm text-muted-foreground">Last 30 days across all your posts.</p>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <TotalsCard label="Views" value={formatCount(analytics.totals.views)} />
        <TotalsCard label="Impressions" value={formatCount(analytics.totals.impressions)} />
        <TotalsCard label="Likes" value={formatCount(analytics.totals.likes)} />
        <TotalsCard label="Reposts" value={formatCount(analytics.totals.reposts)} />
        <TotalsCard label="Replies" value={formatCount(analytics.totals.replies)} />
        <TotalsCard label="Engagement" value={`${analytics.totals.engagementRate}%`} />
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Activity</h2>
        <div className="rounded-xl border border-border p-4">
          <AnalyticsBarChart
            data={analytics.series}
            keys={["impressions", "likes", "reposts", "replies"]}
            labels={{ impressions: "Impressions", likes: "Likes", reposts: "Reposts", replies: "Replies" }}
          />
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Top posts</h2>
        {analytics.topPosts.length === 0 ? (
          <p className="text-sm text-muted-foreground">No posts yet.</p>
        ) : (
          <ul className="space-y-2">
            {analytics.topPosts.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/post/${p.id}`}
                  className="block rounded-xl border border-border p-4 transition hover:bg-accent/50"
                >
                  <p className="line-clamp-2 text-sm">{p.content ?? "(no text)"}</p>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span>{formatCount(p.views)} views</span>
                    <span>{formatCount(p.likes)} likes</span>
                    <span>{formatCount(p.reposts)} reposts</span>
                    <span>{formatCount(p.replies)} replies</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
