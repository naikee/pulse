import Link from "next/link";
import type { FeedPost } from "@/types";
import { formatRelativeTime } from "@/lib/utils";
import { PostContent } from "./post-content";
import { PostMediaGrid } from "./post-media-grid";
import { PostActions } from "./post-actions";
import { EditPostButton } from "./edit-post-button";
import { SensitiveContent } from "@/components/moderation/sensitive-content";
import { ReportDialog } from "@/components/moderation/report-dialog";
import { cn } from "@/lib/utils";

interface PostCardProps {
  post: FeedPost;
  className?: string;
}

export function PostCard({ post, className }: PostCardProps) {
  const author = post.author;
  const profileHref = `/profile/${author.username}`;

  return (
    <article className={cn("flex gap-3 px-4 py-3 transition-colors hover:bg-accent/40", className)}>
      <Link href={profileHref} className="shrink-0">
        {author.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={author.avatarUrl}
            alt={`${author.displayName}'s avatar`}
            className="h-10 w-10 rounded-full object-cover"
          />
        ) : (
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/15 text-sm font-bold text-primary">
            {(author.displayName ?? "U").slice(0, 1).toUpperCase()}
          </span>
        )}
      </Link>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1 text-sm">
          <Link
            href={profileHref}
            className="flex items-center gap-1 font-semibold hover:underline"
          >
            <span className="truncate">{author.displayName}</span>
            {author.isVerified && (
              <span
                className="ml-0.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground"
                aria-label="Verified"
              >
                ✓
              </span>
            )}
          </Link>
          <span className="truncate text-muted-foreground">@{author.username}</span>
          <span className="text-muted-foreground">·</span>
          <time className="shrink-0 text-muted-foreground" dateTime={post.createdAt}>
            {formatRelativeTime(post.createdAt)}
          </time>
          {post.editedAt && (
            <span className="shrink-0 text-xs text-muted-foreground" title={`Edited ${formatRelativeTime(post.editedAt)}`}>
              · edited
            </span>
          )}
          <EditPostButton
            post={post}
            className="shrink-0 rounded-full p-1.5 text-muted-foreground transition hover:bg-accent hover:text-foreground"
          />
          <ReportDialog
            targetType="POST"
            targetId={post.id}
            className="ml-auto shrink-0 rounded-full p-1.5 text-muted-foreground transition hover:bg-accent hover:text-foreground"
          />
        </div>

        {post.sensitiveType ? (
          <SensitiveContent post={post} />
        ) : (
          <Link href={`/post/${post.id}`} className="mt-0.5 block">
            {post.content && (
              <PostContent content={post.content} className="text-[15px] leading-relaxed" />
            )}
            {post.media.length > 0 && (
              <PostMediaGrid media={post.media} className="mt-2" />
            )}
          </Link>
        )}

        <PostActions post={post} />
      </div>
    </article>
  );
}
