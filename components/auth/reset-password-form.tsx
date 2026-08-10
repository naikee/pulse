"use client";

import { useActionState } from "react";
import { actionResetPassword, type ActionResult } from "@/actions/auth";
import { Field } from "@/components/auth/field";

const initialState: ActionResult = { ok: false, error: "" };

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState(actionResetPassword, initialState);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <Field label="New password" name="newPassword" type="password" placeholder="At least 8 characters" autoComplete="new-password" required minLength={8} />
      <Field label="Confirm new password" name="confirmPassword" type="password" placeholder="Repeat your password" autoComplete="new-password" required minLength={8} />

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
        {pending ? "Resetting…" : "Reset password"}
      </button>
    </form>
  );
}
