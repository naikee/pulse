import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSession } from "@/server/auth/session";
import { getBookmarkedPosts } from "@/features/engagement/api";
import { BookmarksView } from "@/components/bookmarks/bookmarks-view";

export const metadata: Metadata = { title: "Bookmarks" };

export default async function BookmarksPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const result = await getBookmarkedPosts(session.user.id, undefined, 20);
  const initialBookmarks = {
    data: result.items,
    meta: { nextCursor: result.nextCursor, hasMore: result.hasMore, count: result.items.length },
  };

  return (
    <div className="mx-auto max-w-xl border-x border-border">
      <div className="sticky top-0 z-10 border-b border-border bg-background/80 px-4 py-3 backdrop-blur">
        <h1 className="text-lg font-bold">Bookmarks</h1>
      </div>
      <BookmarksView initialBookmarks={initialBookmarks} />
    </div>
  );
}
