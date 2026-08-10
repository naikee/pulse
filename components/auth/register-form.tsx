"use client";

import { useActionState } from "react";
import { actionSignUp, type ActionResult } from "@/actions/auth";
import { Field } from "@/components/auth/field";

const initialState: ActionResult = { ok: false, error: "" };

export function RegisterForm() {
  const [state, formAction, pending] = useActionState(actionSignUp, initialState);

  return (
    <form action={formAction} className="space-y-4">
      <Field label="Name" name="name" placeholder="Jane Doe" autoComplete="name" required />
      <Field label="Email" name="email" type="email" placeholder="you@example.com" autoComplete="email" required />
      <Field label="Password" name="password" type="password" placeholder="At least 8 characters" autoComplete="new-password" required minLength={8} />
      <Field label="Confirm password" name="confirmPassword" type="password" placeholder="Repeat your password" autoComplete="new-password" required minLength={8} />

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
        {pending ? "Creating account…" : "Create account"}
      </button>
    </form>
  );
}
