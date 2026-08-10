"use client";

import Link from "next/link";
import { useMemo } from "react";
import { cn } from "@/lib/utils";

const TOKEN_RE = /(#[a-zA-Z0-9_]+|@[a-zA-Z0-9_]+|https?:\/\/[^\s]+)/g;

/**
 * Render post text with hashtags, mentions, and URLs turned into links.
 * Tolerant to arbitrary text — tokens that don't resolve are safe links.
 */
export function PostContent({ content, className }: { content: string; className?: string }) {
  const nodes = useMemo(() => {
    const parts = content.split(TOKEN_RE);
    return parts.map((part, i) => {
      if (part.startsWith("#")) {
        return (
          <Link
            key={i}
            href={`/explore?tag=${encodeURIComponent(part.slice(1))}`}
            className="text-primary hover:underline"
          >
            {part}
          </Link>
        );
      }
      if (part.startsWith("@")) {
        return (
          <Link
            key={i}
            href={`/profile/${encodeURIComponent(part.slice(1))}`}
            className="text-primary hover:underline"
          >
            {part}
          </Link>
        );
      }
      if (part.startsWith("http")) {
        return (
          <a
            key={i}
            href={part}
            target="_blank"
            rel="noreferrer noopener"
            className="text-primary hover:underline"
          >
            {part}
          </a>
        );
      }
      return part;
    });
  }, [content]);

  return (
    <p className={cn("whitespace-pre-wrap break-words", className)}>{nodes}</p>
  );
}
