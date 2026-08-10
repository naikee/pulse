import Link from "next/link";
import { formatRelativeTime } from "@/lib/utils";
import { cn } from "@/lib/utils";
import type { AdminUser } from "@/features/admin/api";

const ROLE_STYLES: Record<string, string> = {
  ADMIN: "bg-purple-500/10 text-purple-600 dark:text-purple-400",
  MODERATOR: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  USER: "bg-muted text-muted-foreground",
};

interface AdminUserItemProps {
  user: AdminUser;
  actions?: React.ReactNode;
}

export function AdminUserItem({ user, actions }: AdminUserItemProps) {
  const displayName = user.profile?.displayName ?? user.name ?? "Unknown";
  const username = user.profile?.username;

  return (
    <div className={cn("flex items-start justify-between gap-4 rounded-xl border border-border p-4", user.banned && "opacity-80")}>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          {user.profile?.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.profile.avatarUrl}
              alt={`${displayName}'s avatar`}
              className="h-8 w-8 shrink-0 rounded-full object-cover"
            />
          ) : (
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
              {displayName.slice(0, 1).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{displayName}</p>
            <p className="truncate text-xs text-muted-foreground">
              {username ? (
                <Link href={`/profile/${username}`} className="hover:underline">@{username}</Link>
              ) : (
                "no profile"
              )}
              {user.email ? ` · ${user.email}` : ""}
            </p>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 font-semibold", ROLE_STYLES[user.role] ?? "bg-muted text-muted-foreground")}>
            {user.role}
          </span>
          {user.banned && (
            <span className="inline-flex items-center rounded-full bg-red-500/10 px-2 py-0.5 font-semibold text-red-600 dark:text-red-400">
              Banned
            </span>
          )}
          {user.profile?.isVerified && (
            <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 font-semibold text-primary">
              Verified
            </span>
          )}
          <span>Joined {formatRelativeTime(user.createdAt)}</span>
        </div>

        {user.banned && user.banReason && (
          <p className="mt-2 rounded-lg bg-red-500/5 px-2.5 py-1.5 text-xs text-muted-foreground">
            Reason: {user.banReason}
            {user.banExpires && ` · until ${new Date(user.banExpires).toLocaleDateString()}`}
          </p>
        )}
      </div>

      {actions && <div className="shrink-0">{actions}</div>}
    </div>
  );
}
