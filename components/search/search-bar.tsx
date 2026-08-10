"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, Loader2 } from "lucide-react";

const TYPES = [
  { value: "posts", label: "Posts" },
  { value: "users", label: "Users" },
  { value: "hashtags", label: "Hashtags" },
  { value: "media", label: "Media" },
] as const;

type SearchType = (typeof TYPES)[number]["value"];

export function SearchBar({ query, type }: { query: string; type: SearchType }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [value, setValue] = useState(query);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const q = value.trim();
    if (!q) return;
    const params = new URLSearchParams(searchParams.toString());
    params.set("q", q);
    if (params.get("type") !== type) params.set("type", type);
    router.push(`/search?${params.toString()}`);
  }

  function switchType(t: SearchType) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("type", t);
    if (!params.get("q")) params.set("q", query || "");
    router.push(`/search?${params.toString()}`);
  }

  return (
    <div>
      <form onSubmit={submit} className="flex items-center gap-2 px-4 py-3">
        <div className="flex flex-1 items-center gap-2 rounded-full border border-border bg-muted/50 px-3 py-2 focus-within:ring-2 focus-within:ring-primary">
          <Search className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Search Pulse"
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>
        <button
          type="submit"
          disabled={!value.trim()}
          className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          Search
        </button>
      </form>

      <div role="tablist" aria-label="Search type" className="flex border-b border-border">
        {TYPES.map((t) => {
          const active = t.value === type;
          return (
            <button
              key={t.value}
              role="tab"
              aria-selected={active}
              onClick={() => switchType(t.value)}
              className="relative flex-1 px-4 py-3 text-sm font-medium transition hover:bg-accent/50"
            >
              <span className={active ? "text-foreground" : "text-muted-foreground"}>{t.label}</span>
              {active && (
                <span className="absolute inset-x-0 bottom-0 mx-auto h-1 w-10 rounded-full bg-primary" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function SearchResultsSpinner() {
  return (
    <div className="flex justify-center py-8">
      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-hidden="true" />
    </div>
  );
}
