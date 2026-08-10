import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSession } from "@/server/auth/session";
import { getVerificationRequests } from "@/features/admin/api";
import { AdminVerificationList } from "@/components/admin/verification-list";

export const metadata: Metadata = { title: "Verifications" };

export default async function AdminVerificationsPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const role = (session.user as Record<string, unknown>).role as string | undefined;
  if (role !== "ADMIN" && role !== "MODERATOR") redirect("/home");

  const result = await getVerificationRequests("PENDING", undefined, 20);
  const initialVerifications = {
    data: result.items,
    meta: { nextCursor: result.nextCursor, hasMore: result.hasMore, count: result.items.length },
  };

  return (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight">Verifications</h1>
      <p className="mt-1 text-sm text-muted-foreground">Review verified badge requests</p>
      <div className="mt-6">
        <AdminVerificationList initialVerifications={initialVerifications} />
      </div>
    </div>
  );
}
