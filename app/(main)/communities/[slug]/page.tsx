import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSession } from "@/server/auth/session";
import { getCommunityBySlugFull, getCommunityPosts } from "@/features/communities/api";
import { CommunityDetailClient } from "@/components/communities/community-detail";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const session = await getSession();
  const community = await getCommunityBySlugFull(slug, session?.user.id).catch(() => null);
  return { title: community ? `${community.name} — Community` : "Community not found" };
}

export default async function CommunityDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const session = await getSession();
  if (!session) redirect("/login");

  const community = await getCommunityBySlugFull(slug, session.user.id).catch(() => null);
  if (!community) notFound();

  const posts = await getCommunityPosts(slug, session.user.id, undefined, 20);
  const initialPosts = {
    data: posts.items,
    meta: { nextCursor: posts.nextCursor, hasMore: posts.hasMore, count: posts.items.length },
  };

  return (
    <div className="mx-auto max-w-xl border-x border-border">
      <div className="sticky top-0 z-10 flex items-center gap-4 border-b border-border bg-background/80 px-4 py-3 backdrop-blur">
        <Link href="/communities" className="rounded-full p-2 transition hover:bg-muted">
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          <span className="sr-only">Back</span>
        </Link>
        <div>
          <h1 className="text-lg font-bold">{community.name}</h1>
          <p className="text-xs text-muted-foreground">{community.postCount} posts</p>
        </div>
      </div>

      <CommunityDetailClient community={community} initialPosts={initialPosts} />
    </div>
  );
}
