"use client";

import { useState, useTransition } from "react";
import { Monitor, Smartphone, Laptop, Globe, Loader2, X } from "lucide-react";
import { actionRevokeSession, actionRevokeAllOther } from "@/actions/auth";
import { formatDistanceToNow } from "date-fns";

export interface DeviceInfo {
  id: string;
  token: string;
  userAgent: string;
  ipAddress: string | null;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

function deviceMeta(ua: string): { label: string; icon: typeof Monitor } {
  const isMobile = /mobile|android|iphone|ipad/i.test(ua);
  const isTablet = /ipad|tablet/i.test(ua);
  let os = "Unknown device";
  if (/iphone|ipad/i.test(ua)) os = "Apple mobile device";
  else if (/android/i.test(ua)) os = "Android";
  else if (/mac os x|macintosh/i.test(ua)) os = "macOS";
  else if (/windows/i.test(ua)) os = "Windows";
  else if (/linux/i.test(ua)) os = "Linux";
  return { label: os, icon: isTablet ? Laptop : isMobile ? Smartphone : Monitor };
}

export function DevicesList({ devices }: { devices: DeviceInfo[] }) {
  const [items, setItems] = useState(devices);
  const [pending, startTransition] = useTransition();
  const [revoking, setRevoking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function revoke(id: string) {
    setRevoking(id);
    setError(null);
    try {
      const res = await actionRevokeSession(id);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setItems((prev) => prev.filter((d) => d.id !== id));
    } finally {
      setRevoking(null);
    }
  }

  async function revokeOthers() {
    setError(null);
    startTransition(async () => {
      const res = await actionRevokeAllOther();
      if (!res.ok) setError(res.error);
      else setItems((prev) => prev.filter((d) => d.isCurrent));
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {items.length} active {items.length === 1 ? "session" : "sessions"}
        </p>
        {items.length > 1 ? (
          <button
            type="button"
            onClick={revokeOthers}
            disabled={pending}
            className="rounded-lg border border-input px-3 py-1.5 text-sm font-medium hover:bg-accent disabled:opacity-60"
          >
            Sign out all other devices
          </button>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <ul className="divide-y divide-border rounded-xl border border-border">
        {items.map((device) => {
          const meta = deviceMeta(device.userAgent);
          const Icon = meta.icon;
          return (
            <li key={device.id} className="flex items-center gap-3 p-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted">
                <Icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  {meta.label}
                  {device.isCurrent ? (
                    <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs font-medium text-primary">
                      This device
                    </span>
                  ) : null}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  Signed in {formatDistanceToNow(new Date(device.createdAt), { addSuffix: true })}
                  {device.ipAddress ? ` · ${device.ipAddress}` : ""}
                </p>
              </div>
              {!device.isCurrent ? (
                <button
                  type="button"
                  onClick={() => revoke(device.id)}
                  disabled={revoking === device.id}
                  aria-label={`Sign out ${meta.label}`}
                  className="rounded-lg p-2 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                >
                  {revoking === device.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <X className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              ) : (
                <Globe className="h-4 w-4 text-muted-foreground/40" aria-hidden="true" />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
