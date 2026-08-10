import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSession } from "@/server/auth/session";
import { getAdminStats } from "@/features/admin/api";
import { AdminStatsGrid } from "@/components/admin/admin-stats-grid";

export const metadata: Metadata = { title: "Admin Dashboard" };

export default async function AdminDashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const role = (session.user as Record<string, unknown>).role as string | undefined;
  if (role !== "ADMIN" && role !== "MODERATOR") redirect("/home");

  const stats = await getAdminStats();

  return (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight">Dashboard</h1>
      <p className="mt-1 text-sm text-muted-foreground">Platform overview</p>
      <div className="mt-6">
        <AdminStatsGrid stats={stats} />
      </div>
    </div>
  );
}
