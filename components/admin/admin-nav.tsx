"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Shield, ShieldCheck, Users as UsersIcon, ListChecks, BarChart3 } from "lucide-react";
import { cn } from "@/lib/utils";

interface AdminNavProps {
  role: string;
}

export function AdminNav({ role }: AdminNavProps) {
  const pathname = usePathname();

  const links = [
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
    { href: "/admin/reports", label: "Reports", icon: Shield },
    { href: "/admin/verifications", label: "Verifications", icon: ShieldCheck },
    { href: "/admin/users", label: "Users", icon: UsersIcon },
    { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  ];

  const adminOnly = [
    { href: "/admin/audit", label: "Audit Log", icon: ListChecks },
  ];

  const render = (href: string, label: string, Icon: React.ComponentType<{ className?: string }>) => {
    const active = pathname === href || (href !== "/admin" && pathname.startsWith(href));
    return (
      <Link
        key={href}
        href={href}
        className={cn(
          "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition hover:bg-accent",
          active ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground"
        )}
      >
        <Icon className="h-5 w-5" aria-hidden="true" />
        {label}
      </Link>
    );
  };

  return (
    <nav aria-label="Admin" className="flex flex-col gap-0.5">
      {links.map((l) => render(l.href, l.label, l.icon))}
      {role === "ADMIN" && adminOnly.map((l) => render(l.href, l.label, l.icon))}
    </nav>
  );
}
