import Link from "next/link";
import { Lock } from "lucide-react";
import type { ListSummary } from "@/types";
import { formatCount, formatRelativeTime } from "@/lib/utils";

interface ListCardProps {
  list: ListSummary;
}

export function ListCard({ list }: ListCardProps) {
  return (
    <Link
      href={`/lists/${list.id}`}
      className="block p-4 transition hover:bg-accent/50"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="truncate font-semibold text-foreground">{list.name}</h3>
            {list.isPrivate && (
              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Private
              </span>
            )}
          </div>
          {list.description && (
            <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">
              {list.description}
            </p>
          )}
        </div>
      </div>
      <div className="mt-2 flex items-center gap-4 text-xs text-muted-foreground">
        <span>{formatCount(list.memberCount)} members</span>
        <span>Updated {formatRelativeTime(list.updatedAt)}</span>
      </div>
    </Link>
  );
}
