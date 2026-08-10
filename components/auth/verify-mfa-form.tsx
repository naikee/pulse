"use client";

import { useActionState, useState } from "react";
import { actionVerifyMfa, type ActionResult } from "@/actions/auth";
import { Field } from "@/components/auth/field";

const initialState: ActionResult = { ok: false, error: "" };

export function VerifyMfaForm({ callbackURL = "/" }: { callbackURL?: string }) {
  const [method, setMethod] = useState<"totp" | "backup">("totp");
  const [state, formAction, pending] = useActionState(actionVerifyMfa, initialState);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="method" value={method} />
      <input type="hidden" name="callbackURL" value={callbackURL} />

      <div role="group" aria-label="Verification method" className="flex gap-2">
        <button
          type="button"
          onClick={() => setMethod("totp")}
          aria-pressed={method === "totp"}
          className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium transition ${
            method === "totp"
              ? "border-primary bg-primary/10 text-primary"
              : "border-input text-muted-foreground hover:bg-accent"
          }`}
        >
          Authenticator app
        </button>
        <button
          type="button"
          onClick={() => setMethod("backup")}
          aria-pressed={method === "backup"}
          className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium transition ${
            method === "backup"
              ? "border-primary bg-primary/10 text-primary"
              : "border-input text-muted-foreground hover:bg-accent"
          }`}
        >
          Backup code
        </button>
      </div>

      <Field
        label={method === "totp" ? "6-digit code from your app" : "Backup code"}
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        placeholder={method === "totp" ? "123456" : "xxxx-xxxx-xxxx"}
        required
        autoFocus
      />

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
        {pending ? "Verifying…" : "Verify"}
      </button>
    </form>
  );
}
