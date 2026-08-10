import { ListSkeleton } from "@/components/common/skeleton";

export default function MessagesLoading() {
  return (
    <div className="mx-auto max-w-xl border-x border-border">
      <div className="sticky top-0 z-10 border-b border-border bg-background/80 px-4 py-3 backdrop-blur">
        <h1 className="text-lg font-bold">Messages</h1>
      </div>
      <ListSkeleton count={8} />
    </div>
  );
}
