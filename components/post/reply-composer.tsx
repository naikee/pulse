"use client";

import { useState, useTransition } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { createReplyAction } from "@/actions/posts";
import { POST_MAX_LENGTH } from "@/server/schemas/post";
import { cn } from "@/lib/utils";

interface ReplyComposerProps {
  postId: string;
  profile: {
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
}

export function ReplyComposer({ postId, profile }: ReplyComposerProps) {
  const [content, setContent] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const queryClient = useQueryClient();

  const remaining = POST_MAX_LENGTH - content.length;
  const overLimit = remaining < 0;
  const canPost = content.trim().length > 0 && !overLimit && !pending;

  function handleReply() {
    if (!canPost) return;
    setError(null);
    startTransition(async () => {
      const result = await createReplyAction(postId, content);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setContent("");
      toast.success("Reply posted");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["replies", postId] }),
        queryClient.invalidateQueries({ queryKey: ["post", postId] }),
        queryClient.invalidateQueries({ queryKey: ["feed"] }),
      ]);
    });
  }

  return (
    <div className="flex gap-3 border-b border-border px-4 py-3">
      {profile.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={profile.avatarUrl}
          alt={`${profile.displayName}'s avatar`}
          className="h-9 w-9 shrink-0 rounded-full object-cover"
        />
      ) : (
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-bold text-primary">
          {(profile.displayName ?? "U").slice(0, 1).toUpperCase()}
        </span>
      )}

      <div className="flex-1">
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Post your reply"
          rows={content.length > 80 ? 3 : 1}
          maxLength={POST_MAX_LENGTH + 1}
          aria-label="Reply content"
          className="w-full resize-none bg-transparent py-2 text-[15px] outline-none placeholder:text-muted-foreground"
        />

        {error && <p className="text-sm text-destructive">{error}</p>}

        <div className="mt-2 flex justify-end">
          <button
            type="button"
            onClick={handleReply}
            disabled={!canPost}
            className={cn(
              "flex items-center gap-2 rounded-full bg-primary px-4 py-1.5 text-sm font-semibold text-primary-foreground transition",
              canPost ? "hover:opacity-90" : "cursor-not-allowed opacity-50"
            )}
          >
            {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Reply
          </button>
        </div>
      </div>
    </div>
  );
}
