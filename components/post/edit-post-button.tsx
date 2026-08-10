"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Pencil, X } from "lucide-react";
import type { FeedPost } from "@/types";
import { useCurrentUser } from "@/components/common/current-user";

const MAX_BY_TIER = { PREMIUM: 2000, PREMIUM_PLUS: 5000 } as const;
const WINDOW_BY_TIER = { PREMIUM: 30, PREMIUM_PLUS: 60 } as const;

interface EditPostButtonProps {
  post: FeedPost;
  className?: string;
}

export function EditPostButton({ post, className }: EditPostButtonProps) {
  const { username } = useCurrentUser();
  const [open, setOpen] = useState(false);
  const [content, setContent] = useState(post.content ?? "");
  const [maxLength, setMaxLength] = useState(1000);
  const [canEdit, setCanEdit] = useState(true);
  const [reason, setReason] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const router = useRouter();
  const queryClient = useQueryClient();

  if (username !== post.author.username) return null;

  async function openDialog() {
    setContent(post.content ?? "");
    setCanEdit(true);
    setReason(null);
    setOpen(true);
    try {
      const res = await fetch("/api/v1/premium/subscription");
      const json = await res.json().catch(() => ({}));
      const tier = json?.data?.subscription?.tier as keyof typeof MAX_BY_TIER | undefined;
      const windowMinutes = tier ? WINDOW_BY_TIER[tier] : 0;
      setMaxLength(tier ? MAX_BY_TIER[tier] : 1000);
      if (windowMinutes <= 0) {
        setCanEdit(false);
        setReason("Editing posts is available with a Premium subscription.");
        return;
      }
      const deadline = new Date(new Date(post.createdAt).getTime() + windowMinutes * 60 * 1000);
      if (Date.now() > deadline.getTime()) {
        setCanEdit(false);
        setReason(`The ${windowMinutes}-minute edit window has closed.`);
      }
    } catch {
      // keep defaults (non-premium)
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed || submitting) return;
    if (trimmed.length > maxLength) {
      toast.error(`Post cannot exceed ${maxLength} characters`);
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/v1/posts/${post.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: trimmed }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json?.error?.message ?? "Failed to edit post");
        return;
      }
      toast.success("Post updated");
      setOpen(false);
      queryClient.invalidateQueries({ queryKey: ["feed"] });
      queryClient.invalidateQueries({ queryKey: ["post", post.id] });
      queryClient.invalidateQueries({ queryKey: ["replies"] });
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        className={className}
        title="Edit post"
        aria-label="Edit post"
      >
        <Pencil className="h-4 w-4" aria-hidden="true" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-border bg-background p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Edit post"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Edit post</h2>
              <button
                onClick={() => setOpen(false)}
                className="rounded-full p-1.5 transition hover:bg-accent"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!canEdit ? (
              <div className="mt-4 rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">
                {reason}
              </div>
            ) : (
              <form onSubmit={save} className="mt-4">
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  maxLength={maxLength}
                  rows={5}
                  autoFocus
                  className="w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary"
                />
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">
                    {content.length}/{maxLength}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      className="rounded-full border border-border px-4 py-1.5 text-sm font-semibold hover:bg-accent"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting || content.trim().length === 0}
                      className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-1.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
                    >
                      {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                      Save
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
