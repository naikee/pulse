import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/server/db/prisma";
import { getSession } from "@/server/auth/session";
import { searchUsers, searchPosts, searchHashtags, searchMedia } from "@/features/search/api";
import { SearchBar } from "@/components/search/search-bar";
import { SearchResults } from "@/components/search/search-results";
import type { SearchType } from "@/server/schemas";

interface PageProps {
  searchParams: Promise<{ q?: string; type?: string }>;
}

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const { q } = await searchParams;
  return { title: q ? `Search: ${q}` : "Search" };
}

export default async function SearchPage({ searchParams }: PageProps) {
  const session = await getSession();
  if (!session) redirect("/login");

  const viewerProfile = await db.profile.findUnique({
    where: { userId: session.user.id },
    select: { username: true },
  });

  const { q, type: typeParam } = await searchParams;
  const query = (q ?? "").trim();
  const type: SearchType = typeParam === "users" || typeParam === "hashtags" || typeParam === "media" ? typeParam : "posts";

  let initialData: { data: unknown[]; meta: { nextCursor: string | null; hasMore: boolean; count: number; type: string } } | null = null;
  if (query) {
    if (type === "users") {
      const result = await searchUsers(query, session.user.id, undefined, 20);
      initialData = {
        data: result.items,
        meta: { nextCursor: result.nextCursor, hasMore: result.hasMore, count: result.items.length, type },
      };
    } else if (type === "hashtags") {
      const items = await searchHashtags(query, 20);
      initialData = {
        data: items,
        meta: { nextCursor: null, hasMore: false, count: items.length, type },
      };
    } else {
      const fn = type === "media" ? searchMedia : searchPosts;
      const result = await fn(query, session.user.id, undefined, 20);
      initialData = {
        data: result.items,
        meta: { nextCursor: result.nextCursor, hasMore: result.hasMore, count: result.items.length, type },
      };
    }
  }

  return (
    <div className="mx-auto max-w-xl border-x border-border">
      <div className="sticky top-0 z-10 border-b border-border bg-background/80 backdrop-blur">
        <h1 className="px-4 pt-3 text-lg font-bold">Search</h1>
        <SearchBar query={query} type={type} />
      </div>

      {!query ? (
        <div className="px-4 py-16 text-center text-sm text-muted-foreground">
          Search for people, posts, and hashtags.
        </div>
      ) : (
        <SearchResults
          query={query}
          type={type}
          initialData={initialData!}
          viewerUsername={viewerProfile?.username}
        />
      )}
    </div>
  );
}
