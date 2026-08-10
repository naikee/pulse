import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getFollowing } from "@/features/profiles/api";
import { db } from "@/server/db/prisma";
import { FollowList } from "@/components/profile/follow-list";
import type { Metadata } from "next";

interface PageProps {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ cursor?: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { username } = await params;
  return { title: `Following @${username}` };
}

export default async function FollowingPage({ params, searchParams }: PageProps) {
  const { username } = await params;
  const { cursor } = await searchParams;

  const profile = await db.profile.findUnique({
    where: { username: username.toLowerCase() },
    select: { userId: true, displayName: true },
  });

  if (!profile) notFound();

  const result = await getFollowing(profile.userId, cursor);

  return (
    <div className="min-h-screen bg-background">
      <div className="sticky top-0 z-10 border-b border-border bg-background/80 backdrop-blur">
        <div className="flex items-center gap-4 px-4 py-3">
          <Link
            href={`/profile/${username}`}
            className="rounded-full p-2 hover:bg-muted transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-lg font-bold">Following</h1>
            <p className="text-sm text-muted-foreground">@{username}</p>
          </div>
        </div>
      </div>

      <FollowList
        initialItems={result.items}
        nextCursor={result.nextCursor}
        type="following"
        profileUsername={username}
      />
    </div>
  );
}
