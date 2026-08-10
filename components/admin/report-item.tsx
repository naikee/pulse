import Link from "next/link";
import { formatRelativeTime } from "@/lib/utils";
import { cn } from "@/lib/utils";
import type { ReportItem } from "@/features/admin/api";

const STATUS_STYLES: Record<string, string> = {
  PENDING: "bg-yellow-500/10 text-yellow-600 dark:text-yellow-400",
  REVIEWING: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  ACTIONED: "bg-green-500/10 text-green-600 dark:text-green-400",
  DISMISSED: "bg-muted text-muted-foreground",
};

interface ReportItemProps {
  report: ReportItem;
  actions?: React.ReactNode;
}

export function AdminReportItem({ report, actions }: ReportItemProps) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-xl border border-border p-4">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold",
              STATUS_STYLES[report.status] ?? "bg-muted text-muted-foreground"
            )}
          >
            {report.status}
          </span>
          <span className="inline-flex items-center rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-muted-foreground">
            {report.targetType}
          </span>
          <span className="text-xs text-muted-foreground">
            {formatRelativeTime(report.createdAt)}
          </span>
        </div>

        <p className="mt-2 text-sm">
          <span className="font-semibold">{report.reason}</span>
          {report.details && <span className="text-muted-foreground"> — {report.details}</span>}
        </p>

        {report.target && (
          <div className="mt-2">
            {report.target.href !== "#" ? (
              <Link
                href={report.target.href}
                className="inline-flex max-w-full items-center gap-1 truncate rounded-lg bg-accent/60 px-2.5 py-1.5 text-xs font-medium text-foreground transition hover:bg-accent"
              >
                <span className="truncate">{report.target.label}</span>
              </Link>
            ) : (
              <span className="inline-flex max-w-full items-center gap-1 truncate rounded-lg bg-accent/60 px-2.5 py-1.5 text-xs text-muted-foreground">
                <span className="truncate">{report.target.label}</span>
              </span>
            )}
          </div>
        )}

        <p className="mt-2 text-xs text-muted-foreground">
          Reported by{" "}
          {report.reporter ? (
            <Link href={`/profile/${report.reporter.username}`} className="font-medium hover:underline">
              @{report.reporter.username}
            </Link>
          ) : (
            "unknown"
          )}
        </p>

        {report.moderationNote && (
          <p className="mt-2 rounded-lg bg-accent/40 px-2.5 py-1.5 text-xs text-muted-foreground">
            Note: {report.moderationNote}
          </p>
        )}
      </div>

      {actions && <div className="shrink-0">{actions}</div>}
    </div>
  );
}
