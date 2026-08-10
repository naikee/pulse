"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2, ShieldOff, VolumeX, Volume2, UserRoundX } from "lucide-react";

interface UserModerationProps {
  username: string;
  isOwnProfile: boolean;
  className?: string;
}

export function UserModeration({ username, isOwnProfile, className }: UserModerationProps) {
  const [muted, setMuted] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [busy, setBusy] = useState<"mute" | "block" | null>(null);

  if (isOwnProfile) return null;

  async function toggleMute() {
    if (busy) return;
    setBusy("mute");
    try {
      const res = await fetch(`/api/v1/users/${username}/mute`, {
        method: muted ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        toast.error(body?.error?.message ?? "Failed to update mute");
        return;
      }
      setMuted(!muted);
      toast.success(muted ? "Unmuted" : "Muted");
    } catch {
      toast.error("Network error");
    } finally {
      setBusy(null);
    }
  }

  async function toggleBlock() {
    if (busy) return;
    if (!blocked && !window.confirm(`Block @${username}? You will stop seeing their posts and they won't see yours.`)) {
      return;
    }
    setBusy("block");
    try {
      const res = await fetch(`/api/v1/users/${username}/block`, {
        method: blocked ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        toast.error(body?.error?.message ?? "Failed to update block");
        return;
      }
      setBlocked(!blocked);
      toast.success(blocked ? "Unblocked" : "Blocked");
    } catch {
      toast.error("Network error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className={className}>
      <button
        onClick={toggleMute}
        disabled={busy !== null}
        className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-semibold transition hover:bg-accent disabled:opacity-50"
        title={muted ? "Unmute" : "Mute"}
      >
        {busy === "mute" ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : muted ? (
          <Volume2 className="h-3.5 w-3.5" />
        ) : (
          <VolumeX className="h-3.5 w-3.5" />
        )}
        {muted ? "Unmute" : "Mute"}
      </button>
      <button
        onClick={toggleBlock}
        disabled={busy !== null}
        className="flex items-center gap-1.5 rounded-full border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:hover:bg-red-950"
        title={blocked ? "Unblock" : "Block"}
      >
        {busy === "block" ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : blocked ? (
          <ShieldOff className="h-3.5 w-3.5" />
        ) : (
          <UserRoundX className="h-3.5 w-3.5" />
        )}
        {blocked ? "Unblock" : "Block"}
      </button>
    </div>
  );
}
