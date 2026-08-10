"use client";

import { useState } from "react";
import { toast } from "sonner";
import { BadgeCheck, Clock3, Loader2, ShieldX } from "lucide-react";

export interface VerificationRequestState {
  status: "NONE" | "PENDING" | "APPROVED" | "REJECTED" | "REVOKED";
  isVerified: boolean;
  request: {
    id: string;
    status: string;
    category: string | null;
    evidenceUrl: string | null;
    bio: string | null;
    adminNote: string | null;
    submittedAt: string;
    reviewedAt: string | null;
  } | null;
}

const CATEGORIES = [
  { value: "creator", label: "Creator" },
  { value: "business", label: "Business / brand" },
  { value: "public_figure", label: "Public figure" },
  { value: "journalist", label: "Journalist / media" },
  { value: "developer", label: "Developer / builder" },
] as const;

interface VerificationFormProps {
  initial: VerificationRequestState;
}

export function VerificationForm({ initial }: VerificationFormProps) {
  const [state, setState] = useState(initial);
  const [category, setCategory] = useState<string>(CATEGORIES[0].value);
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [bio, setBio] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/verification-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          evidenceUrl: evidenceUrl.trim() || undefined,
          bio: bio.trim() || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json?.error?.message ?? "Failed to submit verification request");
        return;
      }
      setState(json.data);
      toast.success("Verification request submitted");
    } finally {
      setSubmitting(false);
    }
  }

  if (state.status === "APPROVED") {
    return (
      <div className="rounded-xl border border-green-500/30 bg-green-500/10 p-6 text-center">
        <BadgeCheck className="mx-auto h-12 w-12 text-green-500" aria-hidden="true" />
        <h2 className="mt-3 text-lg font-semibold">You&apos;re verified</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          The verified badge is displayed next to your name across Pulse.
        </p>
      </div>
    );
  }

  if (state.status === "PENDING") {
    return (
      <div className="rounded-xl border border-border p-6 text-center">
        <Clock3 className="mx-auto h-12 w-12 text-muted-foreground" aria-hidden="true" />
        <h2 className="mt-3 text-lg font-semibold">Request under review</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          We&apos;re reviewing your verification request. You&apos;ll see the result here.
        </p>
        {state.request?.category && (
          <p className="mt-4 inline-flex items-center rounded-full bg-accent px-3 py-1 text-xs font-medium text-muted-foreground">
            {state.request.category}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {(state.status === "REJECTED" || state.status === "REVOKED") && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
          <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
            <ShieldX className="h-5 w-5" aria-hidden="true" />
            <p className="text-sm font-semibold">
              {state.status === "REVOKED" ? "Verification revoked" : "Verification request declined"}
            </p>
          </div>
          {state.request?.adminNote && (
            <p className="mt-2 text-sm text-muted-foreground">{state.request.adminNote}</p>
          )}
          <p className="mt-2 text-xs text-muted-foreground">You may submit a new request.</p>
        </div>
      )}

      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="category" className="text-sm font-medium">
            Category
          </label>
          <select
            id="category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="evidence" className="text-sm font-medium">
            Evidence link
          </label>
          <input
            id="evidence"
            type="url"
            value={evidenceUrl}
            onChange={(e) => setEvidenceUrl(e.target.value)}
            placeholder="https://yoursite.com, a press article, or your main profile"
            className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <p className="mt-1 text-xs text-muted-foreground">
            A public link that helps us verify who you are. Optional but recommended.
          </p>
        </div>

        <div>
          <label htmlFor="verification-bio" className="text-sm font-medium">
            Why should you be verified?
          </label>
          <textarea
            id="verification-bio"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={400}
            rows={4}
            placeholder="Tell us a little about yourself and your audience…"
            className="mt-1 w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <p className="mt-1 text-right text-xs text-muted-foreground">{bio.length}/400</p>
        </div>

        <button
          type="submit"
          disabled={submitting || category.length === 0}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Submit verification request
        </button>
      </form>
    </div>
  );
}
