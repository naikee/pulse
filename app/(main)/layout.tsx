import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Bookmark,
  Bell,
  Home,
  List,
  Mail,
  Search,
  TrendingUp,
  Users,
  BarChart3,
} from "lucide-react";
import { getSession } from "@/server/auth/session";
import { db } from "@/server/db/prisma";
import { getUnreadCount } from "@/features/notifications/api";
import { getUnreadMessageCount } from "@/features/messages/api";
import { PulseLogo } from "@/components/auth/logo";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { MobileHeader } from "@/components/layout/mobile-header";
import { MobileNav } from "@/components/layout/mobile-nav";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { NotificationBadge } from "@/components/notifications/notification-badge";
import { CurrentUserProvider } from "@/components/common/current-user";
import type { LucideIcon } from "lucide-react";

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");

  const profile = await db.profile.findUnique({
    where: { userId: session.user.id },
    select: {
      username: true,
      displayName: true,
      avatarUrl: true,
      isVerified: true,
      isProtected: true,
      followersCount: true,
      followingCount: true,
      postsCount: true,
      likesCount: true,
      createdAt: true,
      userId: true,
    },
  });

  if (!profile) redirect("/login");

  const [unreadCount, unreadMsgCount] = await Promise.all([
    getUnreadCount(session.user.id),
    getUnreadMessageCount(session.user.id),
  ]);

  const profileSlug = profile.username;
  const links: Array<{ href: string; label: string; icon: LucideIcon; badge?: number }> = [
    { href: "/home", label: "Home", icon: Home },
    { href: "/search", label: "Search", icon: Search },
    { href: "/explore", label: "Explore", icon: TrendingUp },
    { href: "/notifications", label: "Notifications", icon: Bell, badge: unreadCount },
    { href: "/messages", label: "Messages", icon: Mail, badge: unreadMsgCount },
    { href: "/bookmarks", label: "Bookmarks", icon: Bookmark },
    { href: "/lists", label: "Lists", icon: List },
    { href: "/communities", label: "Communities", icon: Users },
    { href: "/analytics", label: "Analytics", icon: BarChart3 },
  ];

  const profileLink = `/profile/${profileSlug}`;

  return (
    <div className="min-h-dvh bg-background">
      <MobileHeader
        profile={profile}
        unreadCount={unreadCount}
        unreadMsgCount={unreadMsgCount}
      />

      <div className="mx-auto flex max-w-6xl">
        <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-border px-4 py-6 md:flex">
          <div className="mb-8 flex items-center justify-between px-2">
            <Link href="/home" className="flex items-center gap-2">
              <PulseLogo className="h-7 w-7" />
              <span className="text-lg font-extrabold tracking-tight">Pulse</span>
            </Link>
            <ThemeToggle />
          </div>

          <nav aria-label="Main" className="flex flex-col gap-0.5">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-foreground transition hover:bg-accent"
              >
                <link.icon className="h-5 w-5" aria-hidden="true" />
                <span className="flex-1">{link.label}</span>
                {link.badge != null && link.badge > 0 && (
                  <NotificationBadge count={link.badge} />
                )}
              </Link>
            ))}
            <Link
              href={profileLink}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-foreground transition hover:bg-accent"
            >
              <span className="flex h-5 w-5 items-center justify-center">
                <span className="block h-[18px] w-[18px] rounded-full bg-foreground" />
              </span>
              Profile
            </Link>
          </nav>

          <div className="mt-auto rounded-xl border border-border p-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-bold text-primary">
                {(profile.displayName ?? "U").slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold leading-tight">{profile.displayName}</p>
                <p className="truncate text-xs text-muted-foreground">@{profile.username}</p>
              </div>
            </div>
            <SignOutButton className="mt-3 w-full" />
          </div>
        </aside>

        <main className="min-w-0 flex-1 pb-16 md:pb-0">
          <CurrentUserProvider username={profileSlug}>{children}</CurrentUserProvider>
        </main>
      </div>

      <MobileNav username={profileSlug} unreadCount={unreadCount} unreadMsgCount={unreadMsgCount} />
    </div>
  );
}
