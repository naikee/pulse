import { FeedSkeleton } from "@/components/common/skeleton";

export default function SearchLoading() {
  return (
    <div className="mx-auto max-w-xl border-x border-border">
      <div className="sticky top-0 z-10 border-b border-border bg-background/80 px-4 py-3 backdrop-blur">
        <div className="h-10 w-full animate-pulse rounded-full bg-muted" />
      </div>
      <FeedSkeleton count={5} />
    </div>
  );
}
