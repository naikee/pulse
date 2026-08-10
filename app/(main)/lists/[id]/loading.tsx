import { ArrowLeft } from "lucide-react";

export default function ListDetailLoading() {
  return (
    <div className="mx-auto max-w-xl border-x border-border">
      <div className="sticky top-0 z-10 flex items-center gap-4 border-b border-border bg-background/80 px-4 py-3 backdrop-blur">
        <div className="rounded-full p-2 hover:bg-muted">
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="h-5 w-16 animate-pulse rounded bg-muted" />
      </div>
      <div className="space-y-4 p-4">
        <div className="h-6 w-48 animate-pulse rounded bg-muted" />
        <div className="h-4 w-64 animate-pulse rounded bg-muted" />
        <div className="h-4 w-40 animate-pulse rounded bg-muted" />
      </div>
    </div>
  );
}
