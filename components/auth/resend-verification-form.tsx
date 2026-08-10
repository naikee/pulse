"use client";

import { useActionState, useEffect, useState } from "react";
import { actionResendVerification, type ActionResult } from "@/actions/auth";
import { Field } from "@/components/auth/field";

const initialState: ActionResult = { ok: false, error: "" };

export function ResendVerificationForm() {
  const [state, formAction, pending] = useActionState(actionResendVerification, initialState);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (state.ok === true) setSent(true);
  }, [state]);

  if (sent) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Verification email sent. Check your inbox.
      </p>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <Field label="Email" name="email" type="email" placeholder="you@example.com" autoComplete="email" />

      {state.ok === false && state.error ? (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg border border-input bg-background px-4 py-2.5 text-sm font-semibold text-foreground transition hover:bg-accent disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Sending…" : "Resend verification email"}
      </button>
    </form>
  );
}
