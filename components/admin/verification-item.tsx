import Link from "next/link";
import { formatRelativeTime } from "@/lib/utils";
import { cn } from "@/lib/utils";
import type { VerificationItem } from "@/features/admin/api";

const STATUS_STYLES: Record<string, string> = {
  PENDING: "bg-yellow-500/10 text-yellow-600 dark:text-yellow-400",
  APPROVED: "bg-green-500/10 text-green-600 dark:text-green-400",
  REJECTED: "bg-red-500/10 text-red-600 dark:text-red-400",
  REVOKED: "bg-muted text-muted-foreground",
};

interface AdminVerificationItemProps {
  request: VerificationItem;
  actions?: React.ReactNode;
}

export function AdminVerificationItem({ request, actions }: AdminVerificationItemProps) {
  const displayName = request.user?.displayName ?? "Unknown";

  return (
    <div className="flex items-start justify-between gap-4 rounded-xl border border-border p-4">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold", STATUS_STYLES[request.status] ?? "bg-muted text-muted-foreground")}>
            {request.status}
          </span>
          {request.category && (
            <span className="inline-flex items-center rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-muted-foreground">
              {request.category}
            </span>
          )}
          <span className="text-xs text-muted-foreground">
            Submitted {formatRelativeTime(request.submittedAt)}
          </span>
        </div>

        <div className="mt-2 flex items-center gap-2">
          {request.user?.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={request.user.avatarUrl}
              alt={`${displayName}'s avatar`}
              className="h-8 w-8 rounded-full object-cover"
            />
          ) : (
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
              {displayName.slice(0, 1).toUpperCase()}
            </span>
          )}
          {request.user ? (
            <Link href={`/profile/${request.user.username}`} className="text-sm font-semibold hover:underline">
              {request.user.displayName}
            </Link>
          ) : (
            <span className="text-sm font-semibold">Unknown</span>
          )}
        </div>

        {request.bio && <p className="mt-2 text-sm text-muted-foreground">{request.bio}</p>}

        {request.evidenceUrl && (
          <a
            href={request.evidenceUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-block text-xs font-medium text-primary hover:underline"
          >
            View evidence
          </a>
        )}

        {request.adminNote && (
          <p className="mt-2 rounded-lg bg-accent/40 px-2.5 py-1.5 text-xs text-muted-foreground">
            Note: {request.adminNote}
          </p>
        )}
      </div>

      {actions && <div className="shrink-0">{actions}</div>}
    </div>
  );
}
