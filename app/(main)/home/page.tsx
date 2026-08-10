import { redirect } from "next/navigation";
import { getSession } from "@/server/auth/session";
import { db } from "@/server/db/prisma";
import { getFeed } from "@/features/timeline/api";
import { FeedView } from "@/components/feed/feed-view";
import { Composer } from "@/components/post/composer";

export const metadata = { title: "Home" };

export default async function HomePage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const profile = await db.profile.findUnique({
    where: { userId: session.user.id },
    select: { username: true, displayName: true, avatarUrl: true },
  });

  const result = await getFeed("following", session.user.id, undefined, 20);

  const initialFeed = {
    data: result.items,
    meta: {
      nextCursor: result.nextCursor,
      hasMore: result.hasMore,
      count: result.items.length,
      tab: "following",
    },
  };

  return (
    <div>
      {profile && <Composer profile={profile} />}
      <FeedView initialFeed={initialFeed} defaultTab="following" />
    </div>
  );
}
