import { notFound } from "next/navigation";
import { db } from "@/server/db/prisma";
import { getSession } from "@/server/auth/session";
import { getProfileByUsername, isFollowing, isBlocked, recordProfileView } from "@/features/profiles/api";
import { ProfileHeader } from "@/components/profile/profile-header";
import type { Metadata } from "next";

interface ProfilePageProps {
  params: Promise<{ username: string }>;
}

export async function generateMetadata({ params }: ProfilePageProps): Promise<Metadata> {
  const { username } = await params;
  const profile = await getProfileByUsername(username);
  if (!profile) return { title: "Profile not found" };

  return {
    title: `${profile.displayName} (@${profile.username})`,
    description: profile.bio ?? `@${profile.username} on Pulse`,
    openGraph: {
      title: `${profile.displayName} (@${profile.username})`,
      description: profile.bio ?? "",
      type: "profile",
      ...(profile.avatarUrl ? { images: [profile.avatarUrl] } : {}),
    },
  };
}

export default async function ProfilePage({ params }: ProfilePageProps) {
  const { username } = await params;

  const profile = await getProfileByUsername(username);
  if (!profile) notFound();

  const session = await getSession();
  const currentUserId = session?.user?.id;
  const isOwnProfile = currentUserId === profile.userId;

  // Check if blocked
  if (currentUserId && !isOwnProfile) {
    const blocked = await isBlocked(currentUserId, profile.userId);
    if (blocked) notFound();
  }

  const following = currentUserId
    ? await isFollowing(currentUserId, profile.userId)
    : false;

  // Record profile view (async, non-blocking)
  if (currentUserId && !isOwnProfile) {
    recordProfileView(profile.id, currentUserId).catch(console.error);
  }

  // Fetch user's posts for the profile
  const posts = await db.post.findMany({
    where: {
      authorId: profile.userId,
      deletedAt: null,
      isDraft: false,
      replyToId: null, // Only top-level posts
    },
    orderBy: { createdAt: "desc" },
    take: 20,
    include: {
      _count: {
        select: {
          likes: true,
          replies: true,
          reposts: true,
        },
      },
    },
  });

  return (
    <div className="min-h-screen bg-background">
      <ProfileHeader
        profile={profile}
        isOwnProfile={isOwnProfile}
        isFollowing={following}
      />

      {/* Posts List */}
      <div className="border-t border-border">
        {posts.length === 0 ? (
          <div className="py-16 text-center text-muted-foreground">
            <p className="text-lg font-semibold mb-1">No posts yet</p>
            <p className="text-sm">
              {isOwnProfile
                ? "Share your first post!"
                : `@${profile.username} hasn't posted yet.`}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {posts.map((post) => (
              <article key={post.id} className="px-4 py-3 hover:bg-muted/50 transition-colors">
                <div className="flex gap-3">
                  {/* Avatar */}
                  <div className="shrink-0 pt-0.5">
                    {profile.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- user media is hosted on arbitrary domains (OAuth providers, S3)
                      <img
                        src={profile.avatarUrl}
                        alt=""
                        className="h-10 w-10 rounded-full object-cover"
                      />
                    ) : (
                      <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center">
                        <span className="text-sm font-medium text-muted-foreground">
                          {profile.displayName[0]}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-sm text-foreground">
                        {profile.displayName}
                      </span>
                      {profile.isVerified && (
                        <svg className="h-4 w-4 text-primary fill-primary" viewBox="0 0 24 24">
                          <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      )}
                      <span className="text-sm text-muted-foreground">
                        @{profile.username}
                      </span>
                      <span className="text-muted-foreground">·</span>
                      <time className="text-sm text-muted-foreground">
                        {new Date(post.createdAt).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                        })}
                      </time>
                    </div>

                    <p className="mt-1 text-sm text-foreground whitespace-pre-wrap break-words">
                      {post.content}
                    </p>

                    {/* Actions */}
                    <div className="flex items-center gap-4 mt-2 text-muted-foreground">
                      <span className="flex items-center gap-1 text-xs">
                        💬 {post._count.replies}
                      </span>
                      <span className="flex items-center gap-1 text-xs">
                        🔄 {post._count.reposts}
                      </span>
                      <span className="flex items-center gap-1 text-xs">
                        ❤️ {post._count.likes}
                      </span>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
