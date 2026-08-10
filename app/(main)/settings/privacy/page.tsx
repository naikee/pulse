import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSession } from "@/server/auth/session";
import { getBlockedUsers, getMutedUsers } from "@/features/moderation/api";
import { PrivacyLists } from "@/components/moderation/privacy-lists";

export const metadata: Metadata = { title: "Privacy — Settings" };

export default async function PrivacySettingsPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const [blocked, muted] = await Promise.all([
    getBlockedUsers(session.user.id, undefined, 20),
    getMutedUsers(session.user.id, undefined, 20),
  ]);

  return (
    <div>
      <PrivacyLists initialBlocked={blocked.items} initialMuted={muted.items} />
    </div>
  );
}
