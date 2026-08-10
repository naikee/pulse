import { ListSkeleton } from "@/components/common/skeleton";

export default function ExploreLoading() {
  return (
    <div className="mx-auto max-w-xl border-x border-border">
      <div className="sticky top-0 z-10 border-b border-border bg-background/80 px-4 py-3 backdrop-blur">
        <h1 className="text-lg font-bold">Explore</h1>
      </div>
      <div className="p-4">
        <div className="flex gap-2">
          {["For you", "Trending", "News", "Sports"].map((t) => (
            <div key={t} className="h-8 w-20 animate-pulse rounded-full bg-muted" />
          ))}
        </div>
      </div>
      <ListSkeleton count={8} />
    </div>
  );
}
