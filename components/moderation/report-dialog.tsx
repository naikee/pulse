"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Flag, Loader2, X } from "lucide-react";

const REASONS = [
  { value: "SPAM", label: "Spam" },
  { value: "HARASSMENT", label: "Harassment" },
  { value: "HATE_SPEECH", label: "Hate speech" },
  { value: "NUDITY", label: "Nudity" },
  { value: "VIOLENCE", label: "Violence" },
  { value: "ILLEGAL", label: "Illegal activity" },
  { value: "COPYRIGHT", label: "Copyright violation" },
  { value: "MISINFORMATION", label: "Misinformation" },
  { value: "SELF_HARM", label: "Self-harm" },
  { value: "OTHER", label: "Other" },
] as const;

type Reason = (typeof REASONS)[number]["value"];

interface ReportDialogProps {
  targetType: "POST" | "USER" | "PROFILE" | "COMMUNITY" | "MESSAGE";
  targetId: string;
  className?: string;
}

export function ReportDialog({ targetType, targetId, className }: ReportDialogProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<Reason | null>(null);
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!reason || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType,
          targetId,
          reason,
          details: details.trim() || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json?.error?.message ?? "Failed to submit report");
        return;
      }
      toast.success("Report submitted. Thank you.");
      setOpen(false);
      setReason(null);
      setDetails("");
    } catch {
      toast.error("Network error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className={className}
        title="Report"
        aria-label="Report"
      >
        <Flag className="h-4 w-4" aria-hidden="true" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border bg-background p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Report content"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Report</h2>
              <button
                onClick={() => setOpen(false)}
                className="rounded-full p-1.5 transition hover:bg-accent"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Why are you reporting this? Your report is anonymous.
            </p>

            <form onSubmit={submit} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-2">
                {REASONS.map((r) => {
                  const active = reason === r.value;
                  return (
                    <button
                      key={r.value}
                      type="button"
                      onClick={() => setReason(r.value)}
                      className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${
                        active
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border text-foreground hover:bg-accent"
                      }`}
                    >
                      {r.label}
                    </button>
                  );
                })}
              </div>

              <div>
                <label htmlFor="report-details" className="mb-1 block text-xs font-medium text-muted-foreground">
                  Additional details (optional)
                </label>
                <textarea
                  id="report-details"
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  maxLength={1000}
                  rows={3}
                  placeholder="Anything we should know?"
                  className="w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-full border border-border px-4 py-1.5 text-sm font-semibold hover:bg-accent"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!reason || submitting}
                  className="flex items-center gap-2 rounded-full bg-destructive px-4 py-1.5 text-sm font-semibold text-destructive-foreground disabled:opacity-50"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  Submit report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
