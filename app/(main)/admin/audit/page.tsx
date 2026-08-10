import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSession } from "@/server/auth/session";
import { getAuditLog } from "@/features/admin/api";
import { AuditLogList } from "@/components/admin/audit-log-list";

export const metadata: Metadata = { title: "Audit Log" };

export default async function AdminAuditPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const role = (session.user as Record<string, unknown>).role as string | undefined;
  if (role !== "ADMIN") redirect("/admin");

  const result = await getAuditLog(undefined, 30);
  const initialEntries = {
    data: result.items,
    meta: { nextCursor: result.nextCursor, hasMore: result.hasMore, count: result.items.length },
  };

  return (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight">Audit Log</h1>
      <p className="mt-1 text-sm text-muted-foreground">Administrative actions</p>
      <div className="mt-6">
        <AuditLogList initialEntries={initialEntries} />
      </div>
    </div>
  );
}
