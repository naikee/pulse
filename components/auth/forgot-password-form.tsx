"use client";

import { useActionState } from "react";
import { actionForgotPassword, type ActionResult } from "@/actions/auth";
import { Field } from "@/components/auth/field";

const initialState: ActionResult = { ok: false, error: "" };

export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState(actionForgotPassword, initialState);

  if (state.ok === true) {
    return (
      <p role="status" className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-foreground">
        If an account exists for that email, we&apos;ve sent a reset link. Check your inbox.
      </p>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <Field label="Email" name="email" type="email" placeholder="you@example.com" autoComplete="email" required />

      {state.ok === false && state.error ? (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Sending…" : "Send reset link"}
      </button>
    </form>
  );
}
