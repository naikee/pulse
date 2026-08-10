import { Users, UserX, FileText, ShieldAlert, BadgeCheck } from "lucide-react";
import type { AdminStats } from "@/features/admin/api";

const STAT_CARDS: Array<{
  key: keyof AdminStats;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  href: string;
  accent?: boolean;
}> = [
  { key: "users", label: "Total Users", icon: Users, href: "/admin/users" },
  { key: "bannedUsers", label: "Banned Users", icon: UserX, href: "/admin/users" },
  { key: "posts", label: "Posts", icon: FileText, href: "/admin/users" },
  { key: "pendingReports", label: "Pending Reports", icon: ShieldAlert, href: "/admin/reports", accent: true },
  { key: "pendingVerifications", label: "Pending Verifications", icon: BadgeCheck, href: "/admin/verifications", accent: true },
  { key: "messages", label: "Messages", icon: FileText, href: "/admin" },
];

export function AdminStatsGrid({ stats }: { stats: AdminStats }) {
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
      {STAT_CARDS.map((card) => (
        <a
          key={card.key}
          href={card.href}
          className="rounded-xl border border-border bg-card p-4 transition hover:border-primary/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-muted-foreground">{card.label}</span>
            <card.icon
              className={card.accent ? "h-4 w-4 text-primary" : "h-4 w-4 text-muted-foreground"}
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 text-3xl font-extrabold tabular-nums">{stats[card.key]}</p>
        </a>
      ))}
    </div>
  );
}
