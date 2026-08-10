import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/server/auth/session";
import { AdminNav } from "@/components/admin/admin-nav";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");

  const role = (session.user as Record<string, unknown>).role as string | undefined;
  if (role !== "ADMIN" && role !== "MODERATOR") redirect("/home");

  return (
    <div className="mx-auto flex max-w-6xl">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-border px-3 py-6 md:flex">
        <Link href="/admin" className="mb-6 px-3 text-lg font-extrabold tracking-tight">
          Admin
        </Link>
        <AdminNav role={role} />
      </aside>
      <div className="min-w-0 flex-1 py-6">
        <div className="px-4 md:px-6">{children}</div>
      </div>
    </div>
  );
}
