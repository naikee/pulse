"use client";

import Link from "next/link";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { PulseLogo } from "@/components/auth/logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { SheetNav } from "./sheet-nav";
import type { ProfilePublic } from "@/types";

interface MobileHeaderProps {
  profile: Pick<ProfilePublic, "username" | "displayName" | "avatarUrl" | "isVerified">;
  unreadCount?: number;
  unreadMsgCount?: number;
}

export function MobileHeader({ profile, unreadCount = 0, unreadMsgCount = 0 }: MobileHeaderProps) {
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 md:hidden">
      <div className="flex h-12 items-center justify-between px-3">
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Open navigation menu">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 p-0">
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <SheetNav profile={profile} unreadCount={unreadCount} unreadMsgCount={unreadMsgCount} />
          </SheetContent>
        </Sheet>
        <Link href="/home" className="flex items-center gap-2">
          <PulseLogo className="h-6 w-6" />
          <span className="text-base font-extrabold tracking-tight">Pulse</span>
        </Link>
        <ThemeToggle />
      </div>
    </header>
  );
}
