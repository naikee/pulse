import Link from "next/link";
import { ArrowLeft, Hash } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSession } from "@/server/auth/session";
import { getHashtagInfo, getHashtagPosts } from "@/features/search/api";
import { HashtagPosts } from "@/components/search/hashtag-posts";

interface PageProps {
  params: Promise<{ tag: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { tag } = await params;
  return { title: `#${tag}` };
}

export default async function HashtagPage({ params }: PageProps) {
  const { tag } = await params;
  const session = await getSession();
  if (!session) redirect("/login");

  const info = await getHashtagInfo(tag);
  if (!info) notFound();

  const posts = await getHashtagPosts(tag, session.user.id, undefined, 20);
  const initialData = {
    data: posts.items,
    meta: { nextCursor: posts.nextCursor, hasMore: posts.hasMore, count: posts.items.length },
  };

  return (
    <div className="mx-auto max-w-xl border-x border-border">
      <div className="sticky top-0 z-10 border-b border-border bg-background/80 px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-4">
          <Link href="/explore" className="rounded-full p-2 transition hover:bg-muted">
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            <span className="sr-only">Back</span>
          </Link>
          <div>
            <h1 className="flex items-center gap-1.5 text-lg font-bold">
              <Hash className="h-5 w-5" aria-hidden="true" />
              {tag}
            </h1>
            <p className="text-sm text-muted-foreground">{info.postCount} posts</p>
          </div>
        </div>
      </div>

      <HashtagPosts tag={tag} initialData={initialData} />
    </div>
  );
}
