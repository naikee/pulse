"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bookmark,
  Bell,
  Home,
  List,
  Mail,
  Search,
  Shield,
  TrendingUp,
  UserCircle,
  UserRound,
  Users,
} from "lucide-react";
import { PulseLogo } from "@/components/auth/logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { SignOutButton } from "./sign-out-button";
import type { ProfilePublic } from "@/types";

interface SheetNavProps {
  profile: Pick<ProfilePublic, "username" | "displayName" | "avatarUrl" | "isVerified">;
  unreadCount?: number;
  unreadMsgCount?: number;
}

const mainLinks = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/search", label: "Search", icon: Search },
  { href: "/explore", label: "Explore", icon: TrendingUp },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/messages", label: "Messages", icon: Mail },
  { href: "/bookmarks", label: "Bookmarks", icon: Bookmark },
  { href: "/lists", label: "Lists", icon: List },
  { href: "/communities", label: "Communities", icon: Users },
];

const settingsLinks = [
  { href: "/settings/profile", label: "Profile settings", icon: UserCircle },
  { href: "/settings/security", label: "Security", icon: Shield },
  { href: "/settings/account", label: "Account", icon: UserRound },
];

export function SheetNav({ profile, unreadCount = 0, unreadMsgCount = 0 }: SheetNavProps) {
  const pathname = usePathname();
  const active = (href: string) => pathname.startsWith(href);
  const NavItem = ({ href, label, icon: Icon }: { href: string; label: string; icon: React.ComponentType<{ className?: string }> }) => (
    <li>
      <Link
        href={href}
        aria-current={active(href) ? "page" : undefined}
        className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
          active(href) ? "bg-accent text-foreground" : "text-foreground hover:bg-accent"
        }`}
      >
        <Icon className="h-5 w-5" aria-hidden="true" />
        <span className="flex-1">{label}</span>
        {href === "/notifications" && unreadCount > 0 && (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold leading-none text-primary-foreground">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
        {href === "/messages" && unreadMsgCount > 0 && (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold leading-none text-primary-foreground">
            {unreadMsgCount > 99 ? "99+" : unreadMsgCount}
          </span>
        )}
      </Link>
    </li>
  );

  return (
    <div className="flex h-full flex-col py-4">
      <div className="mb-6 flex items-center justify-between px-4">
        <Link href="/home" className="flex items-center gap-2">
          <PulseLogo className="h-6 w-6" />
          <span className="text-base font-extrabold tracking-tight">Pulse</span>
        </Link>
        <ThemeToggle />
      </div>

      <nav aria-label="Main" className="flex-1 overflow-y-auto">
        <ul className="flex flex-col gap-0.5 px-2">
          {mainLinks.map((l) => <NavItem key={l.href} {...l} />)}
        </ul>

        <div className="my-4 border-t border-border" />

        <ul className="flex flex-col gap-0.5 px-2">
          <li className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Settings
          </li>
          {settingsLinks.map((l) => <NavItem key={l.href} {...l} />)}
        </ul>
      </nav>

      <div className="border-t border-border px-4 pt-4">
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
    </div>
  );
}
