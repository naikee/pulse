import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/server/db/prisma";
import { getSession } from "@/server/auth/session";
import { getTrendingHashtags, getSuggestedUsers } from "@/features/search/api";
import { ExploreView } from "@/components/explore/explore-view";

export const metadata: Metadata = { title: "Explore" };

export default async function ExplorePage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const [hashtags, suggested] = await Promise.all([
    getTrendingHashtags(10),
    getSuggestedUsers(session.user.id),
  ]);

  const viewerProfile = await db.profile.findUnique({
    where: { userId: session.user.id },
    select: { username: true },
  });

  return (
    <div className="mx-auto max-w-xl border-x border-border">
      <div className="sticky top-0 z-10 border-b border-border bg-background/80 px-4 py-3 backdrop-blur">
        <h1 className="text-lg font-bold">Explore</h1>
      </div>
      <ExploreView
        initialHashtags={hashtags}
        initialSuggested={suggested}
        viewerUsername={viewerProfile?.username}
      />
    </div>
  );
}
