import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSession } from "@/server/auth/session";
import { getReports } from "@/features/admin/api";
import { AdminReportList } from "@/components/admin/report-list";

export const metadata: Metadata = { title: "Reports" };

export default async function AdminReportsPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const role = (session.user as Record<string, unknown>).role as string | undefined;
  if (role !== "ADMIN" && role !== "MODERATOR") redirect("/home");

  const result = await getReports({}, undefined, 20);
  const initialReports = {
    data: result.items,
    meta: { nextCursor: result.nextCursor, hasMore: result.hasMore, count: result.items.length },
  };

  return (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight">Reports</h1>
      <p className="mt-1 text-sm text-muted-foreground">Moderate reported content</p>
      <div className="mt-6">
        <AdminReportList initialReports={initialReports} />
      </div>
    </div>
  );
}
