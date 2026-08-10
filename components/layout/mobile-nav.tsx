"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Home, Mail, Search, TrendingUp, User } from "lucide-react";

interface MobileNavProps {
  username: string;
  unreadCount: number;
  unreadMsgCount: number;
}

const items = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/search", label: "Search", icon: Search },
  { href: "/explore", label: "Explore", icon: TrendingUp },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/messages", label: "Messages", icon: Mail },
];

export function MobileNav({ username, unreadCount, unreadMsgCount }: MobileNavProps) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 md:hidden"
    >
      <ul className="flex h-14 items-center justify-around">
        {items.map((item) => {
          const active = pathname.startsWith(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 px-3 py-1.5 text-[10px] font-medium transition ${
                  active ? "text-primary" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <span className="relative">
                  <item.icon className="h-5 w-5" />
                  {item.href === "/notifications" && unreadCount > 0 && (
                    <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold leading-none text-primary-foreground">
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                  {item.href === "/messages" && unreadMsgCount > 0 && (
                    <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold leading-none text-primary-foreground">
                      {unreadMsgCount > 99 ? "99+" : unreadMsgCount}
                    </span>
                  )}
                </span>
                <span className="sr-only">{item.label}</span>
              </Link>
            </li>
          );
        })}
        <li>
          <Link
            href={`/profile/${username}`}
            aria-label="Profile"
            aria-current={pathname.startsWith("/profile") ? "page" : undefined}
            className={`flex flex-col items-center gap-0.5 px-3 py-1.5 text-[10px] font-medium transition ${
              pathname.startsWith("/profile")
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <User className="h-5 w-5" />
            <span className="sr-only">Profile</span>
          </Link>
        </li>
      </ul>
    </nav>
  );
}
