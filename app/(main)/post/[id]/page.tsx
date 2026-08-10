import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSession } from "@/server/auth/session";
import { db } from "@/server/db/prisma";
import { getPost, getReplies } from "@/features/posts/api";
import { PostCard } from "@/components/post/post-card";
import { ReplyComposer } from "@/components/post/reply-composer";
import { ReplyList } from "@/components/post/reply-list";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const post = await getPost(id);
  return { title: post ? `Post by @${post.author.username}` : "Post" };
}

export default async function PostPage({ params }: PageProps) {
  const { id } = await params;
  const session = await getSession();
  if (!session) redirect("/login");

  const [post, repliesResult, profile] = await Promise.all([
    getPost(id, session.user.id),
    getReplies(id, undefined, 20, session.user.id),
    db.profile.findUnique({
      where: { userId: session.user.id },
      select: { username: true, displayName: true, avatarUrl: true },
    }),
  ]);

  if (!post) notFound();

  const initialReplies = {
    data: repliesResult.items,
    meta: {
      nextCursor: repliesResult.nextCursor,
      hasMore: repliesResult.hasMore,
      count: repliesResult.items.length,
      tab: "replies",
    },
  };

  return (
    <div className="mx-auto max-w-xl border-x border-border">
      <div className="sticky top-0 z-10 flex items-center gap-4 border-b border-border bg-background/80 px-4 py-3 backdrop-blur">
        <Link href="/home" className="rounded-full p-2 transition hover:bg-muted">
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          <span className="sr-only">Back</span>
        </Link>
        <h1 className="text-lg font-bold">Post</h1>
      </div>

      <PostCard post={post} />
      {profile && <ReplyComposer postId={post.id} profile={profile} />}
      <ReplyList postId={post.id} initialReplies={initialReplies} />
    </div>
  );
}
