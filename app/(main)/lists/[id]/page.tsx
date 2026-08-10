import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSession } from "@/server/auth/session";
import { getList } from "@/features/lists/api";
import { ListDetailClient } from "@/components/lists/list-detail";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const session = await getSession();
  const list = await getList(id, session?.user.id);
  return { title: list ? `${list.name} — List` : "List not found" };
}

export default async function ListDetailPage({ params }: PageProps) {
  const { id } = await params;
  const session = await getSession();
  if (!session) redirect("/login");

  const list = await getList(id, session.user.id);
  if (!list) notFound();

  return (
    <div className="mx-auto max-w-xl border-x border-border">
      <div className="sticky top-0 z-10 flex items-center gap-4 border-b border-border bg-background/80 px-4 py-3 backdrop-blur">
        <Link href="/lists" className="rounded-full p-2 transition hover:bg-muted">
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          <span className="sr-only">Back</span>
        </Link>
        <h1 className="text-lg font-bold">List</h1>
      </div>

      <ListDetailClient list={list} />
    </div>
  );
}
