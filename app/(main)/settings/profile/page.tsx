import { notFound, redirect } from "next/navigation";
import { getSession } from "@/server/auth/session";
import { db } from "@/server/db/prisma";
import { ProfileSettingsForm } from "@/components/profile/profile-settings-form";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Edit Profile",
};

export default async function ProfileSettingsPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const profile = await db.profile.findUnique({
    where: { userId: session.user.id },
  });

  if (!profile) notFound();

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold mb-6">Edit Profile</h1>
        <ProfileSettingsForm profile={profile} />
      </div>
    </div>
  );
}
