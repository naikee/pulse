import Link from "next/link";
import { Globe, Lock, EyeOff, Shield } from "lucide-react";
import type { CommunitySummary } from "@/types";
import { formatCount } from "@/lib/utils";

const VISIBILITY_ICON = {
  PUBLIC: Globe,
  PRIVATE: Lock,
  HIDDEN: EyeOff,
} as const;

const VISIBILITY_LABEL = {
  PUBLIC: "Public",
  PRIVATE: "Private",
  HIDDEN: "Hidden",
} as const;

interface CommunityCardProps {
  community: CommunitySummary;
}

export function CommunityCard({ community }: CommunityCardProps) {
  const VisibilityIcon = VISIBILITY_ICON[community.visibility];

  return (
    <Link
      href={`/communities/${community.slug}`}
      className="flex items-start gap-3 p-4 transition hover:bg-accent/50"
    >
      {community.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={community.avatarUrl}
          alt=""
          className="h-12 w-12 rounded-2xl object-cover"
        />
      ) : (
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted">
          <span className="text-lg font-bold text-muted-foreground">{community.name[0]}</span>
        </div>
      )}

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3 className="truncate font-semibold text-foreground">{community.name}</h3>
          <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
            <VisibilityIcon className="h-3 w-3" aria-hidden="true" />
            {VISIBILITY_LABEL[community.visibility]}
          </span>
        </div>
        {community.description && (
          <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{community.description}</p>
        )}
        <div className="mt-1.5 flex items-center gap-3 text-xs text-muted-foreground">
          <span>{formatCount(community.memberCount)} members</span>
          <span>{formatCount(community.postCount)} posts</span>
          {community.isOwner && (
            <span className="flex items-center gap-1 text-primary">
              <Shield className="h-3 w-3" aria-hidden="true" />
              You own this
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
