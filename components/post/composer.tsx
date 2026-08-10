"use client";

import { useState, useTransition } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ImageIcon, Loader2 } from "lucide-react";
import { createPostAction } from "@/actions/posts";
import { POST_MAX_LENGTH } from "@/server/schemas/post";
import { cn } from "@/lib/utils";

interface ComposerProps {
  profile: {
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
}

export function Composer({ profile }: ComposerProps) {
  const [content, setContent] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const queryClient = useQueryClient();

  const remaining = POST_MAX_LENGTH - content.length;
  const overLimit = remaining < 0;
  const canPost = content.trim().length > 0 && !overLimit && !pending;

  function handlePost() {
    if (!canPost) return;
    setError(null);
    startTransition(async () => {
      const result = await createPostAction({ content });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setContent("");
      toast.success("Post published");
      await queryClient.invalidateQueries({ queryKey: ["feed"] });
    });
  }

  return (
    <div className="flex gap-3 border-b border-border px-4 py-3">
      {profile.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={profile.avatarUrl}
          alt={`${profile.displayName}'s avatar`}
          className="h-10 w-10 shrink-0 rounded-full object-cover"
        />
      ) : (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-bold text-primary">
          {(profile.displayName ?? "U").slice(0, 1).toUpperCase()}
        </span>
      )}

      <div className="flex-1">
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="What's happening?"
          rows={content.length > 80 ? 3 : 1}
          maxLength={POST_MAX_LENGTH + 1}
          aria-label="Post content"
          className="w-full resize-none bg-transparent py-2 text-[15px] outline-none placeholder:text-muted-foreground"
        />

        {error && <p className="text-sm text-destructive">{error}</p>}

        <div className="mt-2 flex items-center justify-between">
          <button
            type="button"
            disabled
            title="Media upload coming soon"
            aria-label="Attach media (coming soon)"
            className="rounded-full p-2 text-primary opacity-40"
          >
            <ImageIcon className="h-5 w-5" aria-hidden="true" />
          </button>

          <div className="flex items-center gap-3">
            <span
              className={cn(
                "text-xs tabular-nums",
                overLimit ? "font-semibold text-destructive" : "text-muted-foreground"
              )}
              aria-live="polite"
            >
              {remaining}
            </span>
            <button
              type="button"
              onClick={handlePost}
              disabled={!canPost}
              className={cn(
                "flex items-center gap-2 rounded-full bg-primary px-5 py-1.5 text-sm font-semibold text-primary-foreground transition",
                canPost ? "hover:opacity-90" : "cursor-not-allowed opacity-50"
              )}
            >
              {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Post
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
