"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { actionLogin, type ActionResult } from "@/actions/auth";
import { Field } from "@/components/auth/field";

const initialState: ActionResult = { ok: false, error: "" };

export function LoginForm({ callbackURL = "/" }: { callbackURL?: string }) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(actionLogin, initialState);

  useEffect(() => {
    if (state.ok && "twoFactorRequired" in state) {
      const qs = new URLSearchParams({ callbackURL });
      router.push(`/mfa?${qs.toString()}`);
    }
  }, [state, callbackURL, router]);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="callbackURL" value={callbackURL} />
      <Field
        label="Email"
        name="email"
        type="email"
        placeholder="you@example.com"
        autoComplete="email"
      />
      <Field
        label="Password"
        name="password"
        type="password"
        placeholder="••••••••"
        autoComplete="current-password"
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
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
