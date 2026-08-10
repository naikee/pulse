import { Mail, ShieldCheck } from "lucide-react";
import { requireSession } from "@/server/auth/session";
import { db } from "@/server/db/prisma";
import { listUserSessions } from "@/server/auth/sessions";
import { MfaSettings } from "@/components/auth/mfa-settings";
import { DevicesList, type DeviceInfo } from "@/components/auth/devices-list";

export const metadata = { title: "Security" };

export default async function SecurityPage() {
  const { session, user } = await requireSession();

  const mfa = await db.twoFactor.findUnique({
    where: { userId: user.id },
    select: { secret: true, verified: true },
  });
  const twoFactorEnabled = mfa?.verified === true;

  const sessions = await listUserSessions(user.id);
  const devices: DeviceInfo[] = sessions.map((s) => ({
    ...s,
    isCurrent: s.token === session.token,
  }));

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Security</h2>
          <p className="text-sm text-muted-foreground">
            Manage two-factor authentication and the devices signed in to your account.
          </p>
        </div>

        <div className="flex items-start gap-3 rounded-xl border border-border p-4">
          {user.emailVerified ? (
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          ) : (
            <Mail className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          )}
          <div>
            <p className="text-sm font-semibold">
              Email {user.emailVerified ? "verified" : "not verified"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {user.emailVerified
                ? "Your email address is confirmed."
                : "Verify your email to unlock all account features."}
            </p>
          </div>
        </div>

        <MfaSettings initialEnabled={twoFactorEnabled} />
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Devices & sessions</h2>
          <p className="text-sm text-muted-foreground">
            Devices where you&apos;re currently signed in. Revoke any you don&apos;t recognize.
          </p>
        </div>
        <DevicesList devices={devices} />
      </section>
    </div>
  );
}
