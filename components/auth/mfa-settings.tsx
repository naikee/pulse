"use client";

import { useState } from "react";
import QRCode from "qrcode";
import { ShieldCheck, Shield, KeyRound, Smartphone } from "lucide-react";
import {
  actionEnableMfa,
  actionActivateMfa,
  actionDisableMfa,
  actionRegenerateBackupCodes,
} from "@/actions/auth";

type Phase =
  | { name: "idle" }
  | { name: "password"; action: "enable" | "disable" | "regenerate" }
  | { name: "qr"; totpURI: string; backupCodes: string[] }
  | { name: "activate" }
  | { name: "codes"; backupCodes: string[] }
  | { name: "error"; message: string };

export function MfaSettings({ initialEnabled }: { initialEnabled: boolean }) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [phase, setPhase] = useState<Phase>({ name: "idle" });
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function start(action: "enable" | "disable" | "regenerate") {
    setPassword("");
    setPhase({ name: "password", action });
  }

  function renderError() {
    if (phase.name !== "error") return null;
    return (
      <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
        {phase.message}
      </p>
    );
  }

  async function submitPassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (phase.name !== "password") return;
    setBusy(true);
    try {
      if (phase.action === "enable") {
        const res = await actionEnableMfa(password);
        if (!res.ok) {
          setPhase({ name: "error", message: res.error });
          return;
        }
        const url = await QRCode.toDataURL(res.totpURI, { width: 240, margin: 1 });
        setQrDataUrl(url);
        setPhase({ name: "qr", totpURI: res.totpURI, backupCodes: res.backupCodes });
      } else if (phase.action === "disable") {
        const res = await actionDisableMfa(password);
        if (!res.ok) {
          setPhase({ name: "error", message: res.error });
          return;
        }
        setEnabled(false);
        setPhase({ name: "idle" });
      } else {
        const res = await actionRegenerateBackupCodes(password);
        if (!res.ok) {
          setPhase({ name: "error", message: res.error });
          return;
        }
        setPhase({ name: "codes", backupCodes: res.backupCodes ?? [] });
      }
    } finally {
      setBusy(false);
    }
  }

  async function submitActivate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await actionActivateMfa(code);
      if (!res.ok) {
        setPhase({ name: "error", message: res.error });
        return;
      }
      setEnabled(true);
      setQrDataUrl(null);
      setPhase({ name: "idle" });
    } finally {
      setBusy(false);
    }
  }

  if (phase.name === "qr" || phase.name === "activate") {
    return (
      <div className="space-y-5">
        {renderError()}
        <div className="rounded-xl border border-border p-4">
          <div className="flex items-start gap-3">
            <SmartphoneIcon />
            <div>
              <p className="text-sm font-semibold">Scan with your authenticator app</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Open your authenticator app (e.g. Google Authenticator) and scan this code.
              </p>
            </div>
          </div>
          {qrDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qrDataUrl} alt="QR code to set up your authenticator app" className="mx-auto mt-4 h-52 w-52" />
          ) : null}
          <div className="mt-4 break-all rounded-lg bg-muted p-3 font-mono text-xs text-muted-foreground">
            {phase.name === "qr" ? phase.totpURI : ""}
          </div>
        </div>

        {phase.name === "qr" ? (
          <div className="rounded-xl border border-border p-4">
            <p className="text-sm font-semibold">Backup codes</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Save these somewhere safe. You can use them to sign in if you lose your authenticator app.
            </p>
            <ul className="mt-3 grid grid-cols-2 gap-2 font-mono text-sm">
              {phase.backupCodes.map((c) => (
                <li key={c} className="rounded bg-muted px-2 py-1">{c}</li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => setPhase({ name: "activate" })}
              className="mt-4 w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              Continue
            </button>
          </div>
        ) : (
          <form onSubmit={submitActivate} className="space-y-3">
            <div>
              <label htmlFor="mfa-code" className="mb-1 block text-sm font-medium">
                Enter the 6-digit code
              </label>
              <input
                id="mfa-code"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))}
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="123456"
                className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-base tracking-[0.3em]"
              />
            </div>
            <button
              type="submit"
              disabled={busy || code.length !== 6}
              className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? "Verifying…" : "Activate two-factor authentication"}
            </button>
          </form>
        )}
      </div>
    );
  }

  if (phase.name === "codes") {
    return (
      <div className="space-y-4">
        <p className="text-sm font-semibold">New backup codes</p>
        <p className="text-sm text-muted-foreground">Old codes no longer work.</p>
        <ul className="grid grid-cols-2 gap-2 font-mono text-sm">
          {phase.backupCodes.map((c) => (
            <li key={c} className="rounded bg-muted px-2 py-1">{c}</li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => setPhase({ name: "idle" })}
          className="rounded-lg border border-input px-4 py-2 text-sm font-medium hover:bg-accent"
        >
          Done
        </button>
      </div>
    );
  }

  if (phase.name === "password") {
    return (
      <form onSubmit={submitPassword} className="space-y-3 rounded-xl border border-border p-4">
        {renderError()}
        <div>
          <label htmlFor="mfa-password" className="mb-1 block text-sm font-medium">
            Confirm your password
          </label>
          <input
            id="mfa-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm"
          />
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={busy || !password}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
          >
            {busy ? "Please wait…" : "Continue"}
          </button>
          <button
            type="button"
            onClick={() => setPhase({ name: "idle" })}
            className="rounded-lg border border-input px-4 py-2 text-sm font-medium hover:bg-accent"
          >
            Cancel
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="flex items-start gap-3 rounded-xl border border-border p-4">
      {enabled ? (
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
      ) : (
        <Shield className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">
          Two-factor authentication {enabled ? "is on" : "is off"}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {enabled
            ? "You'll be asked for a code from your authenticator app when signing in on a new device."
            : "Add an extra layer of security. You'll need a code from an authenticator app when signing in."}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {enabled ? (
            <>
              <button
                type="button"
                onClick={() => start("regenerate")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-input px-3 py-1.5 text-sm font-medium hover:bg-accent"
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                Regenerate backup codes
              </button>
              <button
                type="button"
                onClick={() => start("disable")}
                className="rounded-lg border border-destructive/40 px-3 py-1.5 text-sm font-medium text-destructive hover:bg-destructive/10"
              >
                Turn off
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => start("enable")}
              className="rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              Set up authenticator app
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function SmartphoneIcon() {
  return <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />;
}
